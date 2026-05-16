"""
tts_service.py — Google Cloud Text-to-Speech integration.
Voice: id-ID-Journey-D (WaveNet/Journey), audio: MP3, returns base64-encoded audio.
"""

import base64
import logging

from google.cloud import texttospeech

logger = logging.getLogger(__name__)

# Voice configuration
LANGUAGE_CODE = "id-ID"
VOICE_NAME = "id-ID-Journey-D"
AUDIO_ENCODING = texttospeech.AudioEncoding.MP3

_client = None


def _get_client() -> texttospeech.TextToSpeechClient:
    global _client
    if _client is None:
        _client = texttospeech.TextToSpeechClient()
        logger.info("[TTSService] Google Cloud TTS client initialised")
    return _client


def synthesize(text: str, speaking_rate: float = 1.0, pitch: float = 0.0) -> str:
    """
    Convert text to speech using Google Cloud TTS (Indonesian Journey voice).

    Args:
        text:          The text to synthesize (Indonesian language).
        speaking_rate: Speed of speech 0.25–4.0, default 1.0.
        pitch:         Pitch adjustment in semitones -20 to +20, default 0.

    Returns:
        Base64-encoded MP3 audio string.

    Raises:
        RuntimeError: If TTS synthesis fails.
    """
    if not text or not text.strip():
        raise ValueError("Text cannot be empty")

    # Limit to 5000 chars (GCP TTS limit)
    text = text[:5000]

    try:
        client = _get_client()

        synthesis_input = texttospeech.SynthesisInput(text=text)

        voice = texttospeech.VoiceSelectionParams(
            language_code=LANGUAGE_CODE,
            name=VOICE_NAME,
        )

        audio_config = texttospeech.AudioConfig(
            audio_encoding=AUDIO_ENCODING,
            speaking_rate=speaking_rate,
            pitch=pitch,
            effects_profile_id=["headphone-class-device"],
        )

        response = client.synthesize_speech(
            input=synthesis_input,
            voice=voice,
            audio_config=audio_config,
        )

        audio_b64 = base64.b64encode(response.audio_content).decode("utf-8")
        logger.info(
            f"[TTSService] Synthesized {len(text)} chars → {len(response.audio_content)} bytes audio"
        )
        return audio_b64

    except Exception as e:
        logger.error(f"[TTSService] Synthesis failed: {e}")

        # Fallback: try Wavenet voice if Journey fails
        try:
            fallback_voice = texttospeech.VoiceSelectionParams(
                language_code=LANGUAGE_CODE,
                name="id-ID-Wavenet-A",
            )
            response = client.synthesize_speech(
                input=synthesis_input,
                voice=fallback_voice,
                audio_config=audio_config,
            )
            logger.info("[TTSService] Used fallback Wavenet-A voice")
            return base64.b64encode(response.audio_content).decode("utf-8")
        except Exception as fe:
            logger.error(f"[TTSService] Fallback also failed: {fe}")
            raise RuntimeError(f"TTS synthesis failed: {str(e)}") from e
