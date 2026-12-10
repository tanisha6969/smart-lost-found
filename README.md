# Smart Lost and Found Management System

A full-stack web application with real **AI-based image similarity matching** built using **React, Node.js, Express, MongoDB, Python FastAPI, OpenCV, and OpenAI CLIP (`ViT-B-32-quickgelu`)**.

---

## Project Objective

Traditional campus lost-and-found desks rely on manual logbooks or scattered chat groups. This platform centralizes lost and found reporting, automatically compares uploaded item photos using **CLIP visual embeddings + cosine similarity + metadata relevance**, and enforces an **admin-verified claim workflow** before any item is marked as returned.

> **Important AI Disclaimer:** Visual similarity scores only suggest *potential* matches. They never prove ownership—all claims require verifiable proof and administrator approval.

---

## Key Features

- **User & Admin Authentication**: JWT-based stateless authentication, `bcryptjs` password hashing, role-based access control (`user` and `admin`), and profile management.
- **Lost & Found Item Management**: Multipart image uploads via Multer (JPG, PNG, WEBP up to 5 MB), category/location/date search and filtering, and owner/admin edit and delete permissions.
- **Real AI Image Matching (`ai-service/`)**:
  - OpenCV (`cv2`) image validation, dimension checks, downscaling, and BGR-to-RGB conversion.
  - Pre-trained CLIP (`ViT-B-32-quickgelu`, `openai`) 512-dimensional L2-normalized image embeddings.
  - Cosine similarity combined with metadata relevance (`0.70 * imageSimilarity + 0.30 * metadataScore`).
  - Configurable match threshold (`AI_MATCH_THRESHOLD`, default `0.55`) and explicit `503` handling if the AI service is offline.
- **Claims, Notifications & Admin Dashboard**:
  - Ownership claim submissions with proof text and contact details.
  - Admin review queue (`approved`, `rejected`, `returned`) with remarks and automatic item status updates.
  - In-app notifications for claims and AI matches.
  - Admin analytics dashboard with live counts and category distribution charts.

---

## System Architecture

```mermaid
flowchart LR
    Client["React SPA (Vite + Tailwind :5173)"] -->|REST JSON + FormData + JWT| Server["Node.js / Express API (:5000)"]
    Server -->|Mongoose ODM| Mongo[("MongoDB")]
    Server -->|Disk Storage /uploads| Uploads["Item Images"]
    Server -->|HTTP JSON| AI["Python FastAPI AI Service (:8000)"]
    AI --> CV["OpenCV Preprocessing"]
    CV --> CLIP["CLIP ViT-B/32 Embeddings + Cosine Similarity"]
```

For full documentation, see:
- [docs/architecture.md](docs/architecture.md)
- [docs/database-schema.md](docs/database-schema.md)
- [docs/api-documentation.md](docs/api-documentation.md)
- [docs/postman_collection.json](docs/postman_collection.json)
- [tests/test-cases.md](tests/test-cases.md)

---

## Folder Structure

```text
smart-lost-found/
├── frontend/                 # React 18 + Vite + Tailwind CSS + Axios + React Router
├── backend/                  # Node.js + Express + Mongoose + Multer + JWT + bcrypt
├── ai-service/               # Python FastAPI + OpenCV + PyTorch + OpenCLIP
├── tests/                    # Test plan + automated Node & Python test suites
├── docs/                     # Architecture, DB schema, API docs, Postman collection
├── README.md
├── AI_USAGE_LOG.md
└── .gitignore
```

---

## Installation & Setup Guide

### Prerequisites

- **Node.js** 18+ (tested on Node v24.18.0)
- **Python** 3.9+
- **MongoDB** (Local `mongod` / MongoDB Atlas, or set `USE_IN_MEMORY_DB=true` for zero-setup demo mode)

### 1. Start the Python AI Service (`:8000`)

```bash
cd ai-service
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# Install CPU PyTorch and AI dependencies:
pip install torch --index-url https://download.pytorch.org/whl/cpu
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8000
```

> First startup downloads the pre-trained CLIP `ViT-B-32` weights (~340 MB) from HuggingFace Hub and caches them locally.

### 2. Configure & Start the Backend (`:5000`)

```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env with your MONGODB_URI (or set USE_IN_MEMORY_DB=true for demo) and JWT_SECRET
npm run seed   # Optional: populate sample users, items, and notifications
npm run dev
```

Demo seed credentials (when `npm run seed` is executed):
- **Admin:** `admin@campus.edu` / `Admin@123`
- **Student 1:** `aarav@campus.edu` / `Student@123`
- **Student 2:** `priya@campus.edu` / `Student@123`

### 3. Start the React Frontend (`:5173`)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Running Automated Tests

1. **Frontend-Only `localStorage` & Matching Tests:**
   ```bash
   node --test tests/automated/frontend-localstore.test.mjs
   ```
2. **Python AI Service Unit Tests (OpenCV + CLIP + FastAPI):**
   ```bash
   cd ai-service
   .\venv\Scripts\python.exe ..\tests\automated\test_ai_service.py
   ```
3. **Backend REST API Integration Tests (12 Test Cases):**
   ```bash
   cd backend
   npm test
   ```
4. **Frontend Production Build Verification:**
   ```bash
   cd frontend
   npm run build
   ```

---

## Deploying Frontend-Only Demo on Vercel

The `frontend/` app is configured to run completely standalone in the browser using `localStorage` (no MongoDB Atlas or Render backend required):

1. Push this repository to GitHub.
2. Import the repository in **Vercel** (either select the root `smart-lost-found/` with [vercel.json](vercel.json) or set **Root Directory** to `frontend` with [frontend/vercel.json](frontend/vercel.json)).
3. Deploy — all React Router paths rewrite to `/index.html`, sample lost/found items are pre-seeded automatically, and newly submitted reports/claims/users persist in `localStorage`.

---

## Screenshots

Add screenshots of the running application here before final academic submission:
- `docs/screenshots/landing-page.png` — Landing page & statistics
- `docs/screenshots/ai-matching.png` — CLIP visual similarity results
- `docs/screenshots/admin-dashboard.png` — Admin overview & claim management

---

## Future Scope

- Multi-angle image upload support per item report
- Vector database indexing (FAISS / Qdrant / MongoDB Atlas Vector Search) for 10,000+ items
- Email/SMS alerts via SMTP or Twilio for high-confidence matches
- QR-code campus drop-box integration for physical verification counters

## Conclusion

The Smart Lost and Found Management System demonstrates how modern full-stack web engineering and pre-trained vision transformers (CLIP) can work together in a practical, accountable, and transparent asset-recovery workflow.
