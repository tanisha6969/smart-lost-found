# AI Usage Log

This document records both the **embedded AI model** inside the application and **AI-assisted development** used during this project.

## 1. Embedded Application AI (`ai-service/`)

| Component | Details |
|---|---|
| **Model** | OpenAI CLIP (`ViT-B-32-quickgelu`, `openai` pretrained weights via `open-clip-torch`) |
| **Image Preprocessing** | OpenCV (`cv2.imdecode`, resolution validation >= 16x16, `cv2.INTER_AREA` downscaling, BGR to RGB) |
| **Feature Extraction** | 512-dimensional L2-normalized image embeddings |
| **Similarity Metric** | Exact cosine similarity between unit vectors (`dot(a, b) / (||a|| * ||b||)`) |
| **Combined Ranking Formula** | `0.70 * imageSimilarity + 0.30 * metadataScore` (`0.50` category + `0.25` location + `0.25` text Jaccard overlap) |
| **Failure / Fallback Policy** | Never fabricates random scores; returns HTTP `503` if the FastAPI AI service is offline |

## 2. AI-Assisted Software Development Log

| Phase | Activity | Human Verification Performed |
|---|---|---|
| Phase 1 | Architecture & folder layout design | Verified directory structure and security boundaries |
| Phase 2 | React + Tailwind UI scaffolding (17 pages) | Verified Vite production build (`vite build`) |
| Phase 3–5 | Express REST API, Mongoose models, Multer upload validation | Verified with `npm run seed` and 12 automated Supertest cases |
| Phase 6–7 | Python FastAPI CLIP & OpenCV service + backend wiring | Verified with Python `unittest` (`test_ai_service.py`) and live `uvicorn` integration test (`REQUIRE_LIVE_AI=1`) |
| Phase 8–10 | Claims, notifications, admin console, documentation | Verified role checks (401/403), claim lifecycle, and Git commit history |
