# ─────────────────────────────────────────────────────────────────────────────
# Enable required APIs
# ─────────────────────────────────────────────────────────────────────────────
resource "google_project_service" "apis" {
  for_each = toset([
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "storage.googleapis.com",
    "iam.googleapis.com",
    "cloudresourcemanager.googleapis.com",
  ])
  project            = var.project_id
  service            = each.value
  disable_on_destroy = false
}

# ─────────────────────────────────────────────────────────────────────────────
# Artifact Registry — stores Docker images
# ─────────────────────────────────────────────────────────────────────────────
resource "google_artifact_registry_repository" "repo" {
  project       = var.project_id
  location      = var.region
  repository_id = "wan22"
  format        = "DOCKER"
  description   = "Wan2.2 video generator images"

  depends_on = [google_project_service.apis]
}

# ─────────────────────────────────────────────────────────────────────────────
# GCS bucket — stores generated videos
# ─────────────────────────────────────────────────────────────────────────────
resource "google_storage_bucket" "videos" {
  project                     = var.project_id
  name                        = "${var.project_id}-wan22-videos"
  location                    = "US"
  uniform_bucket_level_access = true
  force_destroy               = true

  lifecycle_rule {
    condition { age = 7 }  # Auto-delete test videos after 7 days
    action    { type = "Delete" }
  }

  cors {
    origin          = ["*"]
    method          = ["GET", "HEAD"]
    response_header = ["Content-Type"]
    max_age_seconds = 3600
  }
}

# ─────────────────────────────────────────────────────────────────────────────
# GCS bucket — optional: stores model weights for faster cold starts
# Upload model once with scripts/upload_model.sh, then uncomment the
# volume mount block in the Cloud Run service below.
# ─────────────────────────────────────────────────────────────────────────────
resource "google_storage_bucket" "models" {
  project                     = var.project_id
  name                        = "${var.project_id}-wan22-models"
  location                    = "US"
  uniform_bucket_level_access = true
  force_destroy               = false
}

# ─────────────────────────────────────────────────────────────────────────────
# Service Account for Cloud Run
# ─────────────────────────────────────────────────────────────────────────────
resource "google_service_account" "cloud_run_sa" {
  project      = var.project_id
  account_id   = "wan22-runner"
  display_name = "Wan2.2 Cloud Run Service Account"
}

# Read/write generated videos
resource "google_storage_bucket_iam_member" "sa_videos_rw" {
  bucket = google_storage_bucket.videos.name
  role   = "roles/storage.objectAdmin"
  member = "serviceAccount:${google_service_account.cloud_run_sa.email}"
}

# Read-only access to model bucket
resource "google_storage_bucket_iam_member" "sa_models_ro" {
  bucket = google_storage_bucket.models.name
  role   = "roles/storage.objectViewer"
  member = "serviceAccount:${google_service_account.cloud_run_sa.email}"
}

# ─────────────────────────────────────────────────────────────────────────────
# Cloud Run v1 Service — required for GPU (BETA launch stage)
# ─────────────────────────────────────────────────────────────────────────────
locals {
  image = "${var.region}-docker.pkg.dev/${var.project_id}/wan22/backend:${var.image_tag}"
}

resource "google_cloud_run_service" "wan22" {
  project  = var.project_id
  name     = "wan22-generator"
  location = var.region

  # GPU on Cloud Run requires BETA launch stage
  metadata {
    annotations = {
      "run.googleapis.com/launch-stage" = "BETA"
    }
  }

  template {
    metadata {
      annotations = {
        # Keep 1 instance warm — avoids ~10 min cold start. Set to "1" or "0".
        "autoscaling.knative.dev/minScale"              = tostring(var.min_instances)
        "autoscaling.knative.dev/maxScale"              = "1"
        # Keep CPU allocated between requests (model stays in GPU memory)
        "run.googleapis.com/cpu-throttling"             = "false"
        # Max request timeout: 60 min (generation ~9 min on L4)
        "run.googleapis.com/timeout"                    = "3600"
        # GPU accelerator type
        "run.googleapis.com/accelerator"                = "nvidia-l4"
        # Disable zonal redundancy (standard quota — no special quota needed)
        "run.googleapis.com/gpu-zonal-redundancy-disabled" = "true"
      }
    }

    spec {
      service_account_name        = google_service_account.cloud_run_sa.email
      container_concurrency       = 1
      timeout_seconds             = 3600

      containers {
        image = local.image

        resources {
          limits = {
            cpu              = "8"
            memory           = "32Gi"
            "nvidia.com/gpu" = "1"
          }
        }

        # ── Environment ──────────────────────────────────────────────────────
        env {
          name  = "GCS_BUCKET_NAME"
          value = google_storage_bucket.videos.name
        }
        env {
          name  = "MODEL_ID"
          value = var.model_id
        }
        env {
          name  = "HF_HOME"
          value = "/tmp/hf_cache"
        }

        # ── Startup probe: up to 12 min for model download + load ─────────────
        startup_probe {
          http_get {
            path = "/health"
          }
          initial_delay_seconds = 30
          period_seconds        = 30
          timeout_seconds       = 10
          failure_threshold     = 24
        }

        liveness_probe {
          http_get {
            path = "/health"
          }
          period_seconds    = 60
          failure_threshold = 3
        }
      }
    }
  }

  traffic {
    percent         = 100
    latest_revision = true
  }

  depends_on = [
    google_project_service.apis,
    google_artifact_registry_repository.repo,
  ]
}

# ─────────────────────────────────────────────────────────────────────────────
# Allow unauthenticated HTTP access (public testing endpoint)
# ─────────────────────────────────────────────────────────────────────────────
resource "google_cloud_run_service_iam_member" "public_invoker" {
  project  = var.project_id
  location = google_cloud_run_service.wan22.location
  service  = google_cloud_run_service.wan22.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
