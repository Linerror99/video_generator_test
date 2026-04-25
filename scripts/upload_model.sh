#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# upload_model.sh
# Download Wan2.2-TI2V-5B from HuggingFace and upload to GCS.
# Once uploaded, you can enable the GCS FUSE volume mount in terraform/main.tf
# to skip the HuggingFace download on every cold start (~10 min → ~2 min).
#
# Usage:
#   chmod +x scripts/upload_model.sh
#   ./scripts/upload_model.sh
#
# Prerequisites:
#   - pip install huggingface-hub
#   - gcloud CLI authenticated with storage.objects.create permission
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

PROJECT_ID="reetik-project"
MODEL_HF_ID="Wan-AI/Wan2.2-TI2V-5B-Diffusers"
MODEL_DIR_NAME="Wan2.2-TI2V-5B-Diffusers"
GCS_BUCKET="gs://${PROJECT_ID}-wan22-models"
LOCAL_DIR="/tmp/wan22_model_download/${MODEL_DIR_NAME}"

echo "──────────────────────────────────────────────────────────"
echo "  Wan2.2 Model → GCS Upload"
echo "  Source : huggingface.co/${MODEL_HF_ID}"
echo "  Target : ${GCS_BUCKET}/${MODEL_DIR_NAME}/"
echo "  ~10 GB download + upload — this will take a while."
echo "──────────────────────────────────────────────────────────"
echo ""

# Step 1 — Download from HuggingFace (flat directory format, not HF cache)
echo "[1/2] Downloading model from HuggingFace …"
mkdir -p "$LOCAL_DIR"
huggingface-cli download "$MODEL_HF_ID" --local-dir "$LOCAL_DIR"
echo "✓ Download complete → $LOCAL_DIR"

# Step 2 — Upload to GCS preserving directory structure
echo "[2/2] Uploading to GCS (parallel, -m) …"
gsutil -m cp -r "${LOCAL_DIR}" "${GCS_BUCKET}/"
echo "✓ Upload complete → ${GCS_BUCKET}/${MODEL_DIR_NAME}/"

echo ""
echo "Done! Next steps:"
echo "  1. In terraform/main.tf, uncomment the GCS volume_mounts and volumes blocks."
echo "  2. Set MODEL_ID env var to '/models/${MODEL_DIR_NAME}' (local path)."
echo "  3. Re-run: cd terraform && terraform apply"
