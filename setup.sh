#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════
# BicaraLink — Google Cloud Setup Script
# Run: chmod +x setup.sh && ./setup.sh
# Prerequisites: gcloud CLI authenticated, billing enabled on project
# ═══════════════════════════════════════════════════════════════════════════

set -euo pipefail

PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-bicaralink-prod}"
REGION="${GCP_REGION:-asia-southeast1}"
BUCKET_NAME="bicaralink-frames-${PROJECT_ID}"

echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║       BicaraLink — Google Cloud Setup                    ║"
echo "║       Project: ${PROJECT_ID}"
echo "║       Region:  ${REGION}"
echo "╚══════════════════════════════════════════════════════════╝"
echo ""

# ── Set active project ───────────────────────────────────────────────────────
echo "→ Setting active project: ${PROJECT_ID}"
gcloud config set project "${PROJECT_ID}"

# ── Enable required APIs ─────────────────────────────────────────────────────
echo ""
echo "→ Enabling Google Cloud APIs..."
gcloud services enable \
    run.googleapis.com \
    bigquery.googleapis.com \
    aiplatform.googleapis.com \
    texttospeech.googleapis.com \
    storage.googleapis.com \
    cloudbuild.googleapis.com \
    artifactregistry.googleapis.com \
    iam.googleapis.com \
    --project="${PROJECT_ID}"

echo "   ✓ APIs enabled"

# ── Create Artifact Registry repository ─────────────────────────────────────
echo ""
echo "→ Creating Artifact Registry repository..."
gcloud artifacts repositories create bicaralink \
    --repository-format=docker \
    --location="${REGION}" \
    --description="BicaraLink container images" \
    --project="${PROJECT_ID}" \
    --quiet 2>/dev/null || echo "   (repository already exists — skipping)"

echo "   ✓ Artifact Registry ready"

# ── BigQuery dataset and table ───────────────────────────────────────────────
echo ""
echo "→ Creating BigQuery dataset: bicaralink_impact..."
bq mk \
    --dataset \
    --location="${REGION}" \
    --description="BicaraLink translation impact metrics" \
    "${PROJECT_ID}:bicaralink_impact" 2>/dev/null || echo "   (dataset already exists — skipping)"

echo "→ Creating BigQuery table: translation_logs..."
bq mk \
    --table \
    --description="Privacy-first translation event log" \
    "${PROJECT_ID}:bicaralink_impact.translation_logs" \
    "session_id:STRING,timestamp:TIMESTAMP,word_count:INTEGER,confidence_score:FLOAT,gesture_type:STRING,duration_ms:INTEGER" \
    2>/dev/null || echo "   (table already exists — skipping)"

echo "   ✓ BigQuery ready"

# ── Cloud Storage bucket (temp frame buffers) ────────────────────────────────
echo ""
echo "→ Creating Cloud Storage bucket: gs://${BUCKET_NAME}..."
gcloud storage buckets create "gs://${BUCKET_NAME}" \
    --location="${REGION}" \
    --project="${PROJECT_ID}" \
    --uniform-bucket-level-access \
    2>/dev/null || echo "   (bucket already exists — skipping)"

echo "→ Setting 1-day auto-delete lifecycle policy..."
gcloud storage buckets update "gs://${BUCKET_NAME}" \
    --lifecycle-file=infrastructure/lifecycle.json

echo "   ✓ Cloud Storage bucket ready (auto-delete after 24h)"

# ── Service Account ───────────────────────────────────────────────────────────
echo ""
echo "→ Creating service account: bicaralink-sa..."
gcloud iam service-accounts create bicaralink-sa \
    --display-name="BicaraLink Cloud Run Service Account" \
    --project="${PROJECT_ID}" \
    2>/dev/null || echo "   (service account already exists — skipping)"

SA_EMAIL="bicaralink-sa@${PROJECT_ID}.iam.gserviceaccount.com"

for ROLE in \
    "roles/aiplatform.user" \
    "roles/bigquery.dataEditor" \
    "roles/bigquery.jobUser" \
    "roles/storage.objectAdmin" \
    "roles/cloudtexttospeech.user"; do
    gcloud projects add-iam-policy-binding "${PROJECT_ID}" \
        --member="serviceAccount:${SA_EMAIL}" \
        --role="${ROLE}" \
        --quiet 2>/dev/null
done

echo "   ✓ Service account configured with required IAM roles"

# ── Deploy to Cloud Run ───────────────────────────────────────────────────────
echo ""
echo "→ Submitting build to Cloud Build..."
gcloud builds submit \
    --config=infrastructure/cloudbuild.yaml \
    --project="${PROJECT_ID}" \
    .

echo ""
echo "→ Fetching deployed service URL..."
SERVICE_URL=$(gcloud run services describe bicaralink-flask-api \
    --region="${REGION}" \
    --project="${PROJECT_ID}" \
    --format="value(status.url)" 2>/dev/null || echo "not yet deployed")

echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "║   ✅ BicaraLink Setup Complete!                          ║"
echo "╠══════════════════════════════════════════════════════════╣"
echo "║   Flask API URL:  ${SERVICE_URL}"
echo "║   Health check:   ${SERVICE_URL}/health"
echo "║   BigQuery:       ${PROJECT_ID}:bicaralink_impact.translation_logs"
echo "║   Storage bucket: gs://${BUCKET_NAME}"
echo "╚══════════════════════════════════════════════════════════╝"
echo ""
echo "Next steps:"
echo "  1. Add FLASK_API_URL=${SERVICE_URL} to your Laravel .env"
echo "  2. Run: php artisan config:clear && php artisan serve"
echo "  3. Open your Laravel app and click 'Start Live'"
echo ""
