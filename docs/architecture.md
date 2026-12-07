# System Architecture — Smart Lost and Found Management System

## 1. Overview

The **Smart Lost and Found Management System** is a three-tier full-stack web application integrated with a dedicated Python AI microservice for visual similarity matching.

1. **Frontend (React SPA — Port 5173)**
   - Built with React 18, Vite, React Router v6, Tailwind CSS, Axios, and Lucide icons.
   - Communicates exclusively with the Node.js/Express REST API via Axios with automatic JWT Bearer token attachment and 401 handling.
2. **Backend API & Orchestrator (Node.js + Express — Port 5000)**
   - Handles authentication (JWT + bcrypt), role-based access control (`user` and `admin`), input validation, Multer image upload validation/storage, MongoDB persistence via Mongoose, in-app notifications, and orchestration with the Python AI service.
3. **Database (MongoDB + Mongoose)**
   - Stores `Users`, `LostItems`, `FoundItems`, `Claims`, and `Notifications` (plus persistent `Matches` records/embedded scores or dedicated `MatchResults` references for auditability).
   - Supports standard `MONGODB_URI` (local `mongod` or MongoDB Atlas) with an optional `USE_IN_MEMORY_DB=true` mode powered by `mongodb-memory-server` for zero-setup local demonstrations and automated integration testing.
4. **AI Matching Microservice (Python + FastAPI — Port 8000)**
   - Validates and preprocesses images with **OpenCV** (`cv2`) and **Pillow**.
   - Extracts normalized 512-dimensional L2-unit visual embeddings using a pre-trained **CLIP (`ViT-B/32`)** vision encoder.
   - Computes real **cosine similarity** between lost and found item embeddings and blends visual similarity with metadata relevance (category match, location proximity/overlap, text/description overlap).
   - Exposes `/health`, `/embed`, and `/match` endpoints. Never fabricates scores; if unavailable, the backend returns a structured `503` / documented fallback notice.

---

## 2. High-Level Architecture Diagram

```mermaid
flowchart LR
    U["User / Admin Browser (React + Vite + Tailwind)"] -->|REST JSON + Multipart FormData + JWT| API["Node.js / Express Backend (:5000)"]
    API -->|Mongoose ODM| DB[("MongoDB Database")]
    API -->|Local Disk /uploads| FS["Uploaded Item Images"]
    API -->|HTTP JSON / Base64 or File Path| AI["Python FastAPI AI Service (:8000)"]
    AI -->|OpenCV Preprocessing| CV["OpenCV + Pillow"]
    CV -->|Tensor Input| CLIP["Pre-trained CLIP ViT-B/32"]
    CLIP -->|Cosine Similarity + Metadata Score| AI
```

---

## 3. Folder Structure

```text
smart-lost-found/
├── frontend/
│   ├── public/
│   └── src/
│       ├── assets/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       ├── layouts/
│       ├── pages/
│       ├── services/
│       ├── App.jsx
│       ├── index.css
│       └── main.jsx
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── uploads/
│   └── server.js
├── ai-service/
│   ├── app.py
│   ├── matching.py
│   ├── requirements.txt
│   └── README.md
├── tests/
│   ├── test-cases.md
│   └── automated/
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   └── api-documentation.md
├── README.md
├── AI_USAGE_LOG.md
└── .gitignore
```

---

## 4. Security & Integrity Principles

- Passwords hashed with `bcryptjs` (salt rounds = 10).
- Stateless JWT authentication (`Authorization: Bearer <token>`) with role enforcement (`requireAuth`, `requireAdmin`).
- Image uploads restricted by MIME type (`image/jpeg`, `image/png`, `image/webp`) and file size (max 5 MB), stored with collision-free filenames.
- Secrets (`JWT_SECRET`, `MONGODB_URI`, `AI_SERVICE_URL`) loaded from environment variables; `.env` is excluded via `.gitignore`.
- **AI Transparency**: Similarity scores reflect real CLIP cosine similarity + deterministic metadata scoring; the system explicitly states that AI suggests *potential* matches and does not prove ownership.
