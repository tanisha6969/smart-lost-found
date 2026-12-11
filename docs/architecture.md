# System Architecture — Smart Lost and Found Management System

## 1. Active Production Architecture (Vercel + Supabase)

1. **Frontend (React 18 + Vite + Tailwind CSS v4)**
   - Located in `frontend/` and compiled to `frontend/dist/`.
   - Uses `Axios` (`frontend/src/services/api.js`) with JWT Bearer token headers to call `/api/*`.
   - Compresses uploaded item images client-side before sending base64 payloads within Vercel's 4.5 MB Serverless Function limit.
2. **Backend REST API (Vercel Serverless Functions — `api/`)**
   - Grouped into **6 domain functions** (within Vercel Hobby's 12-function deployment limit):
     - `api/health.js` — Health check and public item counts (`/api/health`, `/api/stats/public`)
     - `api/auth.js` — Registration, login, JWT session & profile management (`/api/auth/*`, `/api/users/*`)
     - `api/items.js` — Lost & Found item CRUD, search/filters, and Supabase Storage upload (`/api/items/*`)
     - `api/matches.js` — Deterministic weighted matching comparisons & match history (`/api/matches*`)
     - `api/claims.js` — Ownership claim submissions, admin status updates, and notifications (`/api/claims*`, `/api/notifications*`)
     - `api/admin.js` — Admin dashboard statistics, user moderation, item moderation, and claims queue (`/api/admin/*`)
   - Routing configured in `vercel.json` so `/api/*` hits the serverless functions and non-API SPA routes rewrite to `/index.html`.
3. **Database & File Storage (Supabase)**
   - PostgreSQL tables (`users`, `lost_items`, `found_items`, `match_results`, `claims`, `notifications`) defined in `supabase/schema.sql`.
   - Public storage bucket `item-images` stores uploaded item photos.
   - An injectable store interface (`api/_lib/supabase.js`) allows running automated tests without live Supabase credentials, while production requests require `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
4. **Item Matching Engine (`api/_lib/matcher.js`)**
   - Uses a deterministic **Weighted Multi-Attribute Matching Algorithm (`Weighted-Metadata-Text-v1`)**:
     - `0.35 * itemNameSimilarity` (token Jaccard + character bigram Dice + substring boost)
     - `0.25 * exactCategoryMatch`
     - `0.25 * descriptionKeywordOverlap` (stopword-filtered Jaccard)
     - `0.15 * locationSimilarity`
   - **Honest Scope:** This serverless deployment does **not** run a trained neural network or CLIP vision model. It computes transparent rule-based text & metadata similarity and requires administrator verification before approving claims.

---

## 2. High-Level Architecture Diagram

```mermaid
flowchart LR
    U["User / Admin Browser (React + Vite + Tailwind)"] -->|HTTPS REST JSON + JWT| V["Vercel Serverless Functions (api/*.js)"]
    V -->|"@supabase/supabase-js"| PG[("Supabase PostgreSQL")]
    V -->|"Image Upload / Public URL"| ST["Supabase Storage (item-images)"]
    V -->|"Weighted-Metadata-Text-v1"| M["api/_lib/matcher.js"]
```

---

## 3. Legacy Reference Directories

- `backend/` and `ai-service/` contain an earlier local Express/MongoDB + Python FastAPI CLIP prototype kept untouched for academic reference. They are not used by the Vercel + Supabase deployment.
