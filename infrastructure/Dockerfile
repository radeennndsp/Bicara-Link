# ─────────────────────────────────────────────────────────────
# BicaraLink Flask API — Dockerfile
# Optimized for Google Cloud Run (port 8080, minimal image)
# ─────────────────────────────────────────────────────────────
FROM python:3.11-slim AS base

# Security: run as non-root
RUN groupadd --gid 1001 appuser && \
    useradd --uid 1001 --gid appuser --shell /bin/bash --create-home appuser

WORKDIR /app

# Install system deps (for google-cloud libs)
RUN apt-get update && apt-get install -y --no-install-recommends \
        ca-certificates \
        curl \
    && rm -rf /var/lib/apt/lists/*

# ─── Dependencies layer (cached unless requirements.txt changes) ─────────────
COPY flask-api/requirements.txt .
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt

# ─── Application code ────────────────────────────────────────────────────────
COPY flask-api/ .

# Set ownership
RUN chown -R appuser:appuser /app

USER appuser

# ─── Runtime config ──────────────────────────────────────────────────────────
ENV PORT=8080
ENV PYTHONUNBUFFERED=1
ENV PYTHONDONTWRITEBYTECODE=1

EXPOSE 8080

# Gunicorn: 2 workers, 4 threads each for Cloud Run concurrency
CMD ["gunicorn", \
     "--bind", "0.0.0.0:8080", \
     "--workers", "2", \
     "--threads", "4", \
     "--timeout", "120", \
     "--keep-alive", "5", \
     "--log-level", "info", \
     "--access-logfile", "-", \
     "--error-logfile", "-", \
     "app:app"]
