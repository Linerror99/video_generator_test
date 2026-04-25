# Wan2.2 Video Generator — Test Project

Projet de test de qualité vidéo du modèle open-source **Wan2.2** (Wan-AI).  
Architecture : backend FastAPI + modèle Wan2.2 sur GPU cloud → frontend React local.

---

## Stack

| Composant | Technologie |
|---|---|
| Modèle | [Wan2.2-TI2V-5B-Diffusers](https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B-Diffusers) — T2V + I2V, 720P@24fps |
| Backend | FastAPI + `diffusers`, conteneurisé (Docker) |
| Infrastructure | Terraform — Cloud Run GPU (NVIDIA L4), GCS, Artifact Registry, IAM |
| Frontend | React + Vite + Tailwind CSS + Framer Motion |
| Stockage vidéos | Google Cloud Storage (auto-delete 7 jours) |

---

## Structure

```
video_generator_test/
├── backend/
│   ├── main.py              # API FastAPI : /generate, /status, /video, /jobs, /health
│   ├── requirements.txt
│   └── Dockerfile           # Base pytorch/pytorch:2.4.0-cuda12.1-cudnn9
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── api.js
│   │   └── components/
│   │       ├── Header.jsx
│   │       ├── GeneratorPanel.jsx   # Mode T2V/I2V, prompt, settings avancés
│   │       ├── VideoResult.jsx      # Progress stepper + player + download
│   │       └── Gallery.jsx          # Historique avec preview hover
│   └── .env.example
├── terraform/
│   ├── providers.tf
│   ├── variables.tf
│   ├── main.tf              # Cloud Run GPU, GCS, Artifact Registry, IAM
│   └── outputs.tf
└── scripts/
    ├── build_push.sh        # Build + push image → Artifact Registry + deploy TF
    └── upload_model.sh      # Télécharge TI2V-5B → upload GCS (cold start rapide)
```

---

## Flux d'exécution

```
React (local:3000)
    │ POST /generate
    ▼
Cloud Run (FastAPI + Wan2.2 GPU)
    │ génération ~9 min sur L4
    ▼
GCS (upload .mp4)
    │ stream via /video/{job_id}
    ▼
React (player)
```

---

## État actuel — ⏸ En pause

### Ce qui est fait ✓
- Backend FastAPI complet (génération asynchrone, polling, streaming GCS)
- Dockerfile optimisé (pytorch CUDA 12.1 + ffmpeg)
- Terraform complet : Cloud Run v1 GPU, GCS (vidéos + modèles), Artifact Registry, IAM, service account
- Frontend React : générateur T2V/I2V, progress stepper, player vidéo, galerie historique
- Scripts : `build_push.sh` (build + push + deploy), `upload_model.sh` (model → GCS pour cold start rapide)

### Problème rencontré ✗

**Quota GPU Cloud Run insuffisant.**

GCP bloque la création du service Cloud Run GPU avec l'erreur :

```
Error 400: You do not have quota for using GPUs
(with or without zonal redundancy).
To request quota: g.co/cloudrun/gpu-quota
```

Par défaut, Cloud Run GPU a un quota de **0** sur tout nouveau projet GCP, même avec un compte facturé. Il faut en faire la demande manuellement.

---

## Solutions pour reprendre

### Option 1 — Demander le quota Cloud Run GPU (recommandé)
1. Aller sur [g.co/cloudrun/gpu-quota](https://g.co/cloudrun/gpu-quota)
2. Demander le quota `NVIDIA_L4_GPU_ALLOCATION` en `us-central1` → valeur `1`
3. Justification : *"Testing open-source video generation model Wan2.2"*
4. Délai : quelques minutes à 2 jours ouvrés
5. Une fois accordé : `cd terraform && terraform apply`

### Option 2 — RunPod / Vast.ai (test immédiat, ~0.50$/h)
Même image Docker, GPU L4 disponible sans quota :
```bash
docker run --gpus all -p 8080:8080 \
  -e GCS_BUCKET_NAME=reetik-project-wan22-videos \
  -e MODEL_ID=Wan-AI/Wan2.2-TI2V-5B-Diffusers \
  us-central1-docker.pkg.dev/reetik-project/wan22/backend:latest
```
Puis pointer le frontend sur l'URL RunPod dans `frontend/.env.local`.

### Option 3 — Google Colab Pro (~10$/mois)
Test de qualité vidéo uniquement (pas de frontend), sans infrastructure.

---

## Prérequis pour reprendre

- [ ] `gcloud auth login` + `gcloud auth configure-docker us-central1-docker.pkg.dev`
- [ ] Quota Cloud Run GPU accordé (option 1) **ou** compte RunPod (option 2)
- [ ] `terraform init` dans `/terraform`
- [ ] Remplir `frontend/.env.local` avec l'URL du backend après déploiement

## Commandes de déploiement

```bash
# 1. Infra GCP (buckets, registry, Cloud Run)
cd terraform && terraform apply

# 2. Build + push image Docker + déployer
chmod +x scripts/build_push.sh
./scripts/build_push.sh --deploy

# 3. (Optionnel) Pré-charger le modèle dans GCS pour cold start rapide
chmod +x scripts/upload_model.sh
./scripts/upload_model.sh

# 4. Frontend local
cd frontend && npm install && npm run dev
# Éditer frontend/.env.local → VITE_API_URL=<cloud_run_url>
```