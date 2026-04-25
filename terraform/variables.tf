variable "project_id" {
  description = "GCP project ID"
  type        = string
  default     = "reetik-project"
}

variable "region" {
  description = "GCP region. us-central1 supports NVIDIA L4 on Cloud Run."
  type        = string
  default     = "us-central1"
}

variable "image_tag" {
  description = "Docker image tag to deploy (set automatically by build_push.sh)"
  type        = string
  default     = "latest"
}

variable "model_id" {
  description = "HuggingFace model ID for Wan2.2"
  type        = string
  default     = "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
}

variable "min_instances" {
  description = "Minimum Cloud Run instances (1 = always warm, 0 = cheaper but cold starts)"
  type        = number
  default     = 1
}
