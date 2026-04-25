# ─────────────────────────────────────────────────────────────────────────────
# Base: official PyTorch image with CUDA 12.1 + cuDNN 9 (matches NVIDIA L4)
# Size: ~8 GB — acceptable for Cloud Run (image is cached after first pull)
# ─────────────────────────────────────────────────────────────────────────────
FROM pytorch/pytorch:2.4.0-cuda12.1-cudnn9-devel

# System deps: ffmpeg for video export, git for any pip editable installs
RUN apt-get update && apt-get install -y --no-install-recommends \
        ffmpeg \
        libsm6 \
        libxext6 \
        git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies first (layer-cached unless requirements change)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# ─────────────────────────────────────────────────────────────────────────────
# Optional: Flash Attention 2 — uncomment for ~30% speed-up on Ampere+ GPUs.
# WARNING: This compilation step adds ~15 min to the build.
# ─────────────────────────────────────────────────────────────────────────────
# RUN pip install --no-cache-dir flash-attn --no-build-isolation

COPY main.py .

# ─────────────────────────────────────────────────────────────────────────────
# Environment
# ─────────────────────────────────────────────────────────────────────────────
# Cloud Run injects PORT; default to 8080
ENV PORT=8080
# HuggingFace model cache (ephemeral — persists within the same instance lifetime)
ENV HF_HOME=/tmp/hf_cache
ENV TORCH_HOME=/tmp/torch_cache
ENV PYTHONUNBUFFERED=1
# Silence tokenizer parallelism warning inside the container
ENV TOKENIZERS_PARALLELISM=false

EXPOSE 8080

# Single worker — GPU cannot safely serve concurrent generation jobs
CMD ["uvicorn", "main:app", \
     "--host", "0.0.0.0", \
     "--port", "8080", \
     "--workers", "1", \
     "--timeout-keep-alive", "600"]
