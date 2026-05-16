"""
app.py — BicaraLink Flask microservice.

Endpoints:
  POST /api/interpret   — Video frame → Gemini 2.5 Pro → sign language JSON
  POST /api/tts         — Text → Google Cloud TTS → base64 MP3
  GET  /health          — Cloud Run health check
"""

import logging
import os
import time
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS

load_dotenv()

# ── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("bicaralink")

# ── App init ──────────────────────────────────────────────────────────────────
app = Flask(__name__)
app.config["JSON_AS_ASCII"] = False  # Support Indonesian characters

ALLOWED_ORIGINS = os.environ.get(
    "ALLOWED_ORIGINS",
    "http://localhost,http://localhost:8000,http://127.0.0.1:8000",
).split(",")

CORS(
    app,
    resources={
        r"/api/*": {
            "origins": ALLOWED_ORIGINS,
            "methods": ["GET", "POST", "OPTIONS"],
            "allow_headers": ["Content-Type", "Authorization", "X-Requested-With"],
            "max_age": 3600,
        }
    },
)

# ── Lazy imports (avoid cold-start latency for unused services) ──────────────
_gemini = None
_tts = None
_bq = None


def get_gemini():
    global _gemini
    if _gemini is None:
        from gemini_service import interpret_frame

        _gemini = interpret_frame
    return _gemini


def get_tts():
    global _tts
    if _tts is None:
        from tts_service import synthesize

        _tts = synthesize
    return _tts


def get_bq():
    global _bq
    if _bq is None:
        from bigquery_service import log_translation

        _bq = log_translation
    return _bq


# ── Helpers ───────────────────────────────────────────────────────────────────
def require_json(f):
    """Decorator: ensure request has JSON body."""

    @wraps(f)
    def decorated(*args, **kwargs):
        if not request.is_json:
            return jsonify({"error": "Content-Type must be application/json"}), 415
        return f(*args, **kwargs)

    return decorated


def error_response(message: str, status: int = 400) -> tuple:
    logger.warning(f"[{status}] {message}")
    return jsonify({"error": message, "status": status}), status


# ── Routes ─────────────────────────────────────────────────────────────────────


@app.get("/health")
def health():
    """Cloud Run health check."""
    return (
        jsonify(
            {
                "status": "ok",
                "service": "bicaralink-flask",
                "version": "1.0.0",
            }
        ),
        200,
    )


@app.post("/api/interpret")
@require_json
def interpret():
    """
    Accept a base64 JPEG frame, send to Gemini 2.5 Pro, return sign language interpretation.

    Request body:
        frame_b64   str   Required. Base64-encoded JPEG image.
        session_id  str   Required. UUID of the current session.
        timestamp   str   Optional. ISO 8601 timestamp.

    Response:
        detected_sign            str|null
        confidence               float
        full_sentence_if_complete str|null
        hand_landmarks           list[str]
        latency_ms               int
    """
    data = request.get_json()

    frame_b64 = data.get("frame_b64")
    session_id = data.get("session_id")
    # timestamp  = data.get("timestamp", "")

    if not frame_b64:
        return error_response("frame_b64 is required")
    if not session_id:
        return error_response("session_id is required")
    if len(frame_b64) > 5_000_000:  # ~3.75 MB decoded — reject huge frames
        return error_response("frame_b64 too large (max ~3.75MB decoded)")

    t0 = time.monotonic()

    try:
        interpret_fn = get_gemini()
        result = interpret_fn(frame_b64)
    except Exception as e:
        logger.error(f"[interpret] Gemini error: {e}")
        return (
            jsonify(
                {
                    "detected_sign": None,
                    "confidence": 0.0,
                    "full_sentence_if_complete": None,
                    "hand_landmarks": [],
                    "error": str(e),
                    "latency_ms": 0,
                }
            ),
            200,
        )  # Return 200 so frontend doesn't break; error field signals failure

    latency_ms = int((time.monotonic() - t0) * 1000)
    result["latency_ms"] = latency_ms

    # Log to BigQuery (non-blocking — fire and forget via best effort)
    if result.get("detected_sign"):
        try:
            log_fn = get_bq()
            word_count = len(
                (
                    result.get("full_sentence_if_complete") or result["detected_sign"]
                ).split()
            )
            log_fn(
                session_id=session_id,
                gesture_type=result["detected_sign"],
                confidence_score=result["confidence"],
                word_count=word_count,
                duration_ms=latency_ms,
            )
        except Exception as e:
            logger.warning(f"[interpret] BQ log skipped: {e}")

    logger.info(
        f"[interpret] session={session_id[:8]} sign={result.get('detected_sign')} "
        f"conf={result.get('confidence', 0):.2f} latency={latency_ms}ms"
    )
    return jsonify(result), 200


@app.post("/api/tts")
@require_json
def tts():
    """
    Convert text to speech using Google Cloud TTS (id-ID Journey-D voice).

    Request body:
        text          str    Required. Text to synthesize (Indonesian).
        lang          str    Optional. Language code, default "id-ID".
        speaking_rate float  Optional. 0.25–4.0, default 1.0.
        pitch         float  Optional. Semitones -20 to +20, default 0.

    Response:
        audio_b64  str   Base64-encoded MP3 audio.
        chars      int   Number of characters synthesized.
    """
    data = request.get_json()

    text = data.get("text", "").strip()
    speaking_rate = float(data.get("speaking_rate", 1.0))
    pitch = float(data.get("pitch", 0.0))

    if not text:
        return error_response("text is required and cannot be empty")
    if len(text) > 5000:
        return error_response("text exceeds 5000 character limit")
    if not (0.25 <= speaking_rate <= 4.0):
        return error_response("speaking_rate must be between 0.25 and 4.0")
    if not (-20 <= pitch <= 20):
        return error_response("pitch must be between -20 and 20")

    try:
        synthesize_fn = get_tts()
        audio_b64 = synthesize_fn(text, speaking_rate=speaking_rate, pitch=pitch)
        logger.info(f"[tts] Synthesized {len(text)} chars")
        return jsonify({"audio_b64": audio_b64, "chars": len(text)}), 200
    except Exception as e:
        logger.error(f"[tts] Synthesis error: {e}")
        return jsonify({"error": str(e)}), 500


# ── Error handlers ─────────────────────────────────────────────────────────────
@app.errorhandler(404)
def not_found(e):
    return jsonify({"error": "Endpoint not found", "status": 404}), 404


@app.errorhandler(405)
def method_not_allowed(e):
    return jsonify({"error": "Method not allowed", "status": 405}), 405


@app.errorhandler(500)
def internal_error(e):
    logger.error(f"Internal server error: {e}")
    return jsonify({"error": "Internal server error", "status": 500}), 500


# ── Dev server ─────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    logger.info(f"Starting BicaraLink Flask API on port {port} (debug={debug})")
    app.run(host="0.0.0.0", port=port, debug=debug)
