terraform {
  required_version = ">= 1.6"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.30"
    }
  }

  # Uncomment to use a GCS backend for shared state (recommended for teams)
  # backend "gcs" {
  #   bucket = "reetik-project-tfstate"
  #   prefix = "wan22/state"
  # }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
