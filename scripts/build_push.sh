#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# build_push.sh
# Build the backend Docker image and push it to Artifact Registry.
# Then update the Cloud Run deployment via Terraform.
#
# Usage:
#   chmod +x scripts/build_push.sh
#   ./scripts/build_push.sh [--deploy]
#
# Prerequisites:
#   - gcloud CLI authenticated:  gcloud auth login && gcloud auth configure-docker us-central1-docker.pkg.dev
#   - Terraform initialised:     cd terraform && terraform init
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

PROJECT_ID="reetik-project"
REGION="us-central1"
REPO="wan22"
IMAGE_NAME="backend"
REGISTRY="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/${IMAGE_NAME}"
TAG=$(date +%Y%m%d-%H%M%S)
DEPLOY=false

for arg in "$@"; do
  [[ "$arg" == "--deploy" ]] && DEPLOY=true
done

echo "──────────────────────────────────────────"
echo "  Building Wan2.2 backend image"
echo "  Tag: ${TAG}"
echo "──────────────────────────────────────────"

cd "$(dirname "$0")/../backend"

docker build \
  --platform linux/amd64 \
  -t "${REGISTRY}:${TAG}" \
  -t "${REGISTRY}:latest" \
  .

echo "✓ Build complete"

echo "Pushing ${REGISTRY}:${TAG} …"
docker push "${REGISTRY}:${TAG}"
docker push "${REGISTRY}:latest"
echo "✓ Push complete"

if [[ "$DEPLOY" == "true" ]]; then
  echo "Deploying via Terraform …"
  cd "$(dirname "$0")/../terraform"
  terraform apply -auto-approve -var="image_tag=${TAG}"
  echo "✓ Deployment complete"
  echo ""
  terraform output cloud_run_url
else
  echo ""
  echo "Image pushed. To deploy, run:"
  echo "  cd terraform && terraform apply -var=\"image_tag=${TAG}\""
  echo ""
  echo "Or rerun this script with --deploy:"
  echo "  ./scripts/build_push.sh --deploy"
fi
