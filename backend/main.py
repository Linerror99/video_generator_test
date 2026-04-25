import asyncio
import io
import logging
import os
import tempfile
import time
import uuid
from contextlib import asynccontextmanager
from typing import Optional

import torch
from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from google.cloud import storage

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s – %(message)s",
)
logger = logging.getLogger(__name__)

# ─────────────────────────────────────────
#  Config (env vars injected by Cloud Run)
# ─────────────────────────────────────────
GCS_BUCKET_NAME: str = os.environ.get("GCS_BUCKET_NAME", "")
MODEL_ID: str = os.environ.get(
    "MODEL_ID", "Wan-AI/Wan2.2-TI2V-5B-Diffusers"
)
HF_CACHE_DIR: str = os.environ.get("HF_HOME", "/tmp/hf_cache")
DEVICE: str = "cuda" if torch.cuda.is_available() else "cpu"

# ─────────────────────────────────────────
#  In-memory state (single-instance only)
# ─────────────────────────────────────────
_t2v_pipe = None   # WanPipeline          (Text-to-Video)
_i2v_pipe = None   # WanImageToVideoPipeline (Image+Text-to-Video)
_jobs: dict[str, dict] = {}


# ─────────────────────────────────────────
#  Model loading (runs once at startup)
# ─────────────────────────────────────────
def _load_pipelines() -> None:
    global _t2v_pipe, _i2v_pipe
    from diffusers import WanImageToVideoPipeline, WanPipeline

    logger.info("Loading T2V pipeline from %s …", MODEL_ID)
    _t2v_pipe = WanPipeline.from_pretrained(
        MODEL_ID,
        torch_dtype=torch.bfloat16,
        cache_dir=HF_CACHE_DIR,
    )
    # Keep weights on CPU; move layers to GPU on demand → fits in 24 GB VRAM
    _t2v_pipe.enable_model_cpu_offload()

    # Re-use the same model components for I2V to save ~10 GB RAM
    logger.info("Building I2V pipeline (shared weights) …")
    try:
        _i2v_pipe = WanImageToVideoPipeline(
            vae=_t2v_pipe.vae,
            text_encoder=_t2v_pipe.text_encoder,
            tokenizer=_t2v_pipe.tokenizer,
            transformer=_t2v_pipe.transformer,
            scheduler=_t2v_pipe.scheduler,
        )
        _i2v_pipe.enable_model_cpu_offload()
    except Exception as exc:
        # Fallback: load separately (uses more RAM but always works)
        logger.warning("Shared-weight I2V init failed (%s). Loading independently.", exc)
        _i2v_pipe = WanImageToVideoPipeline.from_pretrained(
            MODEL_ID,
            torch_dtype=torch.bfloat16,
            cache_dir=HF_CACHE_DIR,
        )
        _i2v_pipe.enable_model_cpu_offload()

    logger.info("All pipelines ready on %s.", DEVICE)


@asynccontextmanager
async def lifespan(app: FastAPI):
    loop = asyncio.get_event_loop()
    await loop.run_in_executor(None, _load_pipelines)
    yield


# ─────────────────────────────────────────
#  App
# ─────────────────────────────────────────
app = FastAPI(
    title="Wan2.2 Video Generator",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict to your domain in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

gcs: Optional[storage.Client] = storage.Client() if GCS_BUCKET_NAME else None


# ─────────────────────────────────────────
#  Helpers
# ─────────────────────────────────────────
def _upload_to_gcs(local_path: str, blob_name: str) -> None:
    bucket = gcs.bucket(GCS_BUCKET_NAME)
    blob = bucket.blob(blob_name)
    blob.upload_from_filename(local_path, content_type="video/mp4")
    logger.info("Uploaded %s to gs://%s/%s", local_path, GCS_BUCKET_NAME, blob_name)


def _stream_gcs(blob_name: str):
    bucket = gcs.bucket(GCS_BUCKET_NAME)
    blob = bucket.blob(blob_name)
    with blob.open("rb") as f:
        while True:
            chunk = f.read(1 * 1024 * 1024)  # 1 MB
            if not chunk:
                break
            yield chunk


def _stream_local(path: str):
    with open(path, "rb") as f:
        while True:
            chunk = f.read(1 * 1024 * 1024)
            if not chunk:
                break
            yield chunk


# ─────────────────────────────────────────
#  Generation worker (runs in thread pool)
# ─────────────────────────────────────────
def _run_generation(
    job_id: str,
    prompt: str,
    mode: str,
    steps: int,
    guidance: float,
    negative_prompt: str,
    image_bytes: Optional[bytes],
) -> None:
    try:
        _jobs[job_id]["status"] = "generating"
        t0 = time.time()

        # TI2V-5B native resolution: 1280×704 or 704×1280
        width, height = 1280, 704
        # 81 frames = ~3.4 s at 24 fps (minimum meaningful clip)
        num_frames = 81

        if mode == "i2v" and image_bytes:
            from PIL import Image

            img = (
                Image.open(io.BytesIO(image_bytes))
                .convert("RGB")
                .resize((width, height))
            )
            output = _i2v_pipe(
                image=img,
                prompt=prompt,
                negative_prompt=negative_prompt or None,
                height=height,
                width=width,
                num_frames=num_frames,
                num_inference_steps=steps,
                guidance_scale=guidance,
            )
        else:
            output = _t2v_pipe(
                prompt=prompt,
                negative_prompt=negative_prompt or None,
                height=height,
                width=width,
                num_frames=num_frames,
                num_inference_steps=steps,
                guidance_scale=guidance,
            )

        from diffusers.utils import export_to_video

        with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as tmp:
            tmp_path = tmp.name

        export_to_video(output.frames[0], tmp_path, fps=24)
        elapsed = round(time.time() - t0, 1)
        logger.info("Job %s: generated in %.1f s", job_id, elapsed)

        if gcs and GCS_BUCKET_NAME:
            blob_name = f"videos/{job_id}.mp4"
            _upload_to_gcs(tmp_path, blob_name)
            os.unlink(tmp_path)
            _jobs[job_id].update(
                {"status": "completed", "gcs_path": blob_name, "elapsed_s": elapsed}
            )
        else:
            # Local fallback (useful for local dev without GCS)
            out_dir = "/tmp/wan_videos"
            os.makedirs(out_dir, exist_ok=True)
            final = f"{out_dir}/{job_id}.mp4"
            os.rename(tmp_path, final)
            _jobs[job_id].update(
                {"status": "completed", "local_path": final, "elapsed_s": elapsed}
            )

    except Exception as exc:
        logger.exception("Job %s failed", job_id)
        _jobs[job_id].update({"status": "failed", "error": str(exc)})


# ─────────────────────────────────────────
#  Routes
# ─────────────────────────────────────────
@app.get("/health")
def health():
    return {
        "status": "ready" if _t2v_pipe is not None else "loading",
        "device": DEVICE,
        "cuda": torch.cuda.is_available(),
        "gpu": torch.cuda.get_device_name(0) if torch.cuda.is_available() else None,
    }


@app.post("/generate", status_code=202)
async def generate(
    background_tasks: BackgroundTasks,
    prompt: str = Form(...),
    mode: str = Form("t2v"),
    steps: int = Form(50),
    guidance: float = Form(5.0),
    negative_prompt: str = Form(""),
    image: Optional[UploadFile] = File(None),
):
    if _t2v_pipe is None:
        raise HTTPException(503, "Model is still loading — please retry in a moment.")

    job_id = str(uuid.uuid4())
    _jobs[job_id] = {
        "status": "pending",
        "created_at": time.time(),
        "prompt": prompt,
        "mode": mode,
        "steps": steps,
        "guidance": guidance,
    }

    img_bytes = await image.read() if image else None

    background_tasks.add_task(
        _run_generation,
        job_id,
        prompt,
        mode,
        steps,
        guidance,
        negative_prompt,
        img_bytes,
    )

    return {"job_id": job_id, "status": "pending"}


@app.get("/status/{job_id}")
def get_status(job_id: str):
    job = _jobs.get(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    # Strip internal storage paths from response
    public = {k: v for k, v in job.items() if k not in ("gcs_path", "local_path")}
    public["job_id"] = job_id
    public["video_url"] = f"/video/{job_id}" if job.get("status") == "completed" else None
    return public


@app.get("/video/{job_id}")
def stream_video(job_id: str):
    job = _jobs.get(job_id)
    if not job:
        raise HTTPException(404, "Job not found")
    if job["status"] != "completed":
        raise HTTPException(404, f"Video not ready (status: {job['status']})")

    headers = {
        "Content-Disposition": f'inline; filename="{job_id}.mp4"',
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-cache",
    }

    if "gcs_path" in job and gcs:
        return StreamingResponse(_stream_gcs(job["gcs_path"]), media_type="video/mp4", headers=headers)
    if "local_path" in job:
        return StreamingResponse(_stream_local(job["local_path"]), media_type="video/mp4", headers=headers)

    raise HTTPException(500, "Video storage location unknown")


@app.get("/jobs")
def list_jobs():
    result = []
    for jid, job in sorted(_jobs.items(), key=lambda x: x[1].get("created_at", 0), reverse=True):
        public = {k: v for k, v in job.items() if k not in ("gcs_path", "local_path")}
        public["job_id"] = jid
        public["video_url"] = f"/video/{jid}" if job.get("status") == "completed" else None
        result.append(public)
    return {"jobs": result}
