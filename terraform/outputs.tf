output "cloud_run_url" {
  description = "Public HTTPS URL of the Wan2.2 API — paste this into frontend/.env.local"
  value       = google_cloud_run_service.wan22.status[0].url
}

output "artifact_registry" {
  description = "Artifact Registry path to use with Docker push"
  value       = "${var.region}-docker.pkg.dev/${var.project_id}/wan22"
}

output "videos_bucket" {
  description = "GCS bucket storing generated videos"
  value       = "gs://${google_storage_bucket.videos.name}"
}

output "models_bucket" {
  description = "GCS bucket for optional model weights (used with upload_model.sh)"
  value       = "gs://${google_storage_bucket.models.name}"
}
