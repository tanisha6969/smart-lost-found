# AI & Algorithm Usage Log

This document provides an honest record of both the matching logic implemented inside the application and how AI coding assistance was used during development.

---

## 1. Item Matching Algorithm Inside the Application

- **Active Algorithm (`api/_lib/matcher.js`):** `Weighted-Metadata-Text-v1`
- **Is a trained AI/ML model used on Vercel?** **No.** The Vercel Serverless deployment uses a deterministic, rule-based text and metadata similarity formula:
  - **Item Name Similarity (35%):** Token Jaccard overlap + character bigram Dice similarity + substring boost.
  - **Category Match (25%):** Exact match (`1.0` if identical category, `0.0` otherwise).
  - **Description Overlap (25%):** Stopword-filtered token Jaccard overlap.
  - **Location Similarity (15%):** Token + bigram similarity on lost/found locations.
- **Thresholds & Claims:** Pairs scoring `>= 0.40` (configurable via `MATCH_THRESHOLD`) are marked `Match Found`. The system never claims a match proves ownership; administrator verification is required.
- **Legacy Reference (`ai-service/`):** An earlier local-only Python FastAPI + OpenAI CLIP (`ViT-B-32-quickgelu`) prototype exists in `ai-service/` for reference and is not deployed on Vercel.

---

## 2. AI-Assisted Development Log

| Area | Assistance Provided | Verification & Limitations |
|---|---|---|
| Supabase Schema & Env Setup | Drafted PostgreSQL DDL (`supabase/schema.sql`), optional seed SQL (`supabase/seed.sql`), and `.env.example` | Reviewed SQL syntax and constraints; **not yet executed against a live Supabase project** (credentials pending) |
| Vercel Serverless APIs (`api/`) | Implemented 6 grouped serverless handlers (`health`, `auth`, `items`, `matches`, `claims`, `admin`) + `_lib/` helpers | Verified 12/12 automated test cases (`npm test`) using an injectable test store (`setTestStore`) |
| Frontend Integration (`frontend/`) | Updated `api.js` to Axios calling `/api/*` with client-side image compression and updated UI copy to remove inaccurate CLIP claims | Verified production build (`vite build` succeeded with 0 errors) |
| Documentation | Updated `README.md`, `docs/architecture.md`, `docs/database-schema.md`, `docs/api-documentation.md`, and `tests/test-cases.md` | Cross-checked against actual files, endpoints, and observed test output |
