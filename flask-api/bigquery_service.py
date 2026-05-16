"""
bigquery_service.py — Google Cloud BigQuery integration for BicaraLink impact logging.
Dataset: bicaralink_impact
Table: translation_logs
Privacy: NO raw video or biometric data stored.
"""

import logging
import os
from datetime import datetime, timezone
from typing import Optional

from google.cloud import bigquery

logger = logging.getLogger(__name__)

PROJECT_ID = os.environ.get("GCP_PROJECT_ID", "bicaralink-prod")
DATASET_ID = "bicaralink_impact"
TABLE_ID = "translation_logs"
TABLE_REF = f"{PROJECT_ID}.{DATASET_ID}.{TABLE_ID}"

_client: Optional[bigquery.Client] = None


def _get_client() -> bigquery.Client:
    global _client
    if _client is None:
        _client = bigquery.Client(project=PROJECT_ID)
        logger.info(f"[BigQueryService] Client initialised for project: {PROJECT_ID}")
    return _client


def log_translation(
    session_id: str,
    gesture_type: str,
    confidence_score: float,
    word_count: int,
    duration_ms: int,
) -> bool:
    """
    Insert a translation event into BigQuery.

    Args:
        session_id:       UUID of the current user session.
        gesture_type:     The detected sign/gesture label.
        confidence_score: Gemini confidence score (0.0–1.0).
        word_count:       Number of words in the detected sign.
        duration_ms:      Time taken from frame capture to result (ms).

    Returns:
        True on success, False on failure (non-blocking).
    """
    try:
        client = _get_client()

        row = {
            "session_id": session_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "word_count": max(0, int(word_count)),
            "confidence_score": max(0.0, min(1.0, float(confidence_score))),
            "gesture_type": str(gesture_type)[:200],  # Cap at 200 chars
            "duration_ms": max(0, int(duration_ms)),
        }

        errors = client.insert_rows_json(TABLE_REF, [row])

        if errors:
            logger.error(f"[BigQueryService] Insert errors: {errors}")
            return False

        logger.debug(
            f"[BigQueryService] Logged: {gesture_type} ({confidence_score:.2f}) for session {session_id[:8]}..."
        )
        return True

    except Exception as e:
        logger.error(f"[BigQueryService] log_translation failed: {e}")
        return False  # Non-blocking — don't fail the user-facing request


def get_metrics() -> dict:
    """
    Query aggregate impact metrics from BigQuery.
    Returns a dict with total_words, sessions_today, avg_confidence, top_gestures.
    """
    try:
        client = _get_client()

        query = f"""
            SELECT
                COALESCE(SUM(word_count), 0)                       AS total_words,
                COALESCE(COUNT(DISTINCT session_id), 0)            AS total_sessions,
                COALESCE(
                    COUNTIF(DATE(timestamp) = CURRENT_DATE()),
                    0
                )                                                   AS sessions_today,
                COALESCE(AVG(confidence_score), 0.0)               AS avg_confidence
            FROM `{TABLE_REF}`
        """

        top_query = f"""
            SELECT gesture_type, COUNT(*) AS cnt
            FROM `{TABLE_REF}`
            GROUP BY gesture_type
            ORDER BY cnt DESC
            LIMIT 5
        """

        results = list(client.query(query).result())
        top_rows = list(client.query(top_query).result())

        row = results[0] if results else None
        return {
            "total_words": int(row.total_words) if row else 0,
            "total_sessions": int(row.total_sessions) if row else 0,
            "sessions_today": int(row.sessions_today) if row else 0,
            "avg_confidence": float(row.avg_confidence) if row else 0.0,
            "top_gestures": [
                {"gesture": r.gesture_type, "count": int(r.cnt)} for r in top_rows
            ],
        }

    except Exception as e:
        logger.error(f"[BigQueryService] get_metrics failed: {e}")
        raise
