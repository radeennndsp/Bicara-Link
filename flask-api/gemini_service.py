"""
gemini_service.py — Vertex AI / Gemini 2.5 Pro integration for BISINDO/SIBI sign language interpretation.
"""

import base64
import json
import logging
import os
import re

import vertexai
from vertexai.generative_models import (
    GenerativeModel,
    Part,
    SafetySetting,
    HarmCategory,
    HarmBlockThreshold,
)

logger = logging.getLogger(__name__)

PROJECT_ID = os.environ.get("GCP_PROJECT_ID", "bicaralink-prod")
REGION = os.environ.get("GCP_REGION", "asia-southeast1")
MODEL_NAME = "gemini-2.5-pro"

SYSTEM_PROMPT = """You are a BISINDO/SIBI (Indonesian Sign Language) expert interpreter with deep knowledge of both BISINDO (Bahasa Isyarat Indonesia) and SIBI (Sistem Isyarat Bahasa Indonesia).

Your task is to analyze hand gestures and facial expressions in the provided image frame from a live camera feed.

IMPORTANT INSTRUCTIONS:
1. Focus on hand shape, position, orientation, and movement context
2. Consider facial expressions as part of the sign language grammar
3. Detect partial signs even if the gesture is mid-motion
4. Be conservative with confidence scores — only assign >0.9 if you are very certain

Respond ONLY with a valid JSON object in this exact format:
{
  "detected_sign": "<Indonesian word or phrase the sign represents, or null if unclear>",
  "confidence": <float between 0.0 and 1.0>,
  "full_sentence_if_complete": "<complete Indonesian sentence if a sentence boundary is detected, otherwise null>",
  "hand_landmarks": ["<description of key hand positions observed>"]
}

Do NOT include any text outside the JSON. Do NOT use markdown code blocks."""

_model = None


def _get_model() -> GenerativeModel:
    global _model
    if _model is None:
        vertexai.init(project=PROJECT_ID, location=REGION)
        _model = GenerativeModel(
            model_name=MODEL_NAME,
            system_instruction=SYSTEM_PROMPT,
            safety_settings=[
                SafetySetting(
                    category=HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
                    threshold=HarmBlockThreshold.BLOCK_ONLY_HIGH,
                ),
            ],
        )
        logger.info(f"[GeminiService] Initialized model: {MODEL_NAME} in {REGION}")
    return _model


def interpret_frame(frame_b64: str) -> dict:
    """
    Send a single camera frame (JPEG base64) to Gemini 2.5 Pro and parse the response.

    Returns:
        dict with keys: detected_sign, confidence, full_sentence_if_complete, hand_landmarks
    """
    try:
        model = _get_model()

        image_part = Part.from_data(
            data=base64.b64decode(frame_b64),
            mime_type="image/jpeg",
        )

        response = model.generate_content(
            [
                image_part,
                "Analyze this sign language frame and respond with JSON only.",
            ],
            generation_config={
                "temperature": 0.1,
                "top_p": 0.8,
                "max_output_tokens": 512,
                "response_mime_type": "application/json",
            },
        )

        raw_text = response.text.strip()

        # Strip markdown fences if model wraps in ```json ... ```
        if raw_text.startswith("```"):
            raw_text = re.sub(r"```(?:json)?\s*", "", raw_text).strip().rstrip("`")

        result = json.loads(raw_text)

        # Validate and normalise schema
        return {
            "detected_sign": result.get("detected_sign"),
            "confidence": float(result.get("confidence", 0.0)),
            "full_sentence_if_complete": result.get("full_sentence_if_complete"),
            "hand_landmarks": result.get("hand_landmarks", []),
        }

    except json.JSONDecodeError as e:
        logger.error(f"[GeminiService] JSON parse error: {e} | raw: {raw_text[:200]}")
        return _empty_result(f"JSON parse error: {str(e)}")
    except Exception as e:
        logger.error(f"[GeminiService] Gemini API error: {e}")
        return _empty_result(str(e))


def _empty_result(error: str = None) -> dict:
    return {
        "detected_sign": None,
        "confidence": 0.0,
        "full_sentence_if_complete": None,
        "hand_landmarks": [],
        "error": error,
    }
