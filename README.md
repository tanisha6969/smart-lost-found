# Smart Lost and Found Management System

A full-stack campus Lost and Found platform built with **React (Vite + Tailwind CSS)**, **Vercel Serverless Functions**, and **Supabase (PostgreSQL + Storage)**.

---

## Five Implemented Modules

1. **User Management (`api/auth.js`)** — Registration, login, `bcryptjs` password hashing, JWT authentication, profile editing, and `user`/`admin` roles.
2. **Lost Item Management (`api/items.js`)** — Report lost belongings with category, date, location, description, and image upload; edit/delete own reports.
3. **Found Item Management (`api/items.js`)** — Report found items, browse all reports, and filter by keyword, category, location, date range, and status.
4. **Item Matching (`api/matches.js`, `api/_lib/matcher.js`)** — Deterministic weighted matching engine combining **item name similarity (35%)**, **exact category match (25%)**, **description keyword overlap (25%)**, and **location similarity (15%)**, displaying match percentages and a `Match Found` status.
5. **Admin & Claim Management (`api/claims.js`, `api/admin.js`)** — Ownership claim submission with proof, in-app notifications, admin approval/rejection/return workflow, user moderation, item moderation, and dashboard statistics.

> **Honest Matching Disclosure:** This Vercel Serverless + Supabase application uses a deterministic rule-based text and metadata matching algorithm (`Weighted-Metadata-Text-v1`). It does **not** use a trained neural network or CLIP vision model. Image similarity matching and ownership verification are always confirmed by an administrator.

---

## Architecture & Folder Structure

```text
smart-lost-found/
├── api/                        # Vercel Serverless Functions (6 domain handlers)
│   ├── _lib/                   # Shared Supabase, auth, mapper, matcher, HTTP helpers
│   ├── admin.js                # /api/admin/*
│   ├── auth.js                 # /api/auth/* & /api/users/*
│   ├── claims.js               # /api/claims/* & /api/notifications/*
│   ├── health.js               # /api/health & /api/stats/public
│   ├── items.js                # /api/items/lost* & /api/items/found*
│   └── matches.js              # /api/matches*
├── frontend/                   # React 18 + Vite + Tailwind CSS v4 SPA (17 pages)
├── supabase/
│   ├── schema.sql              # PostgreSQL tables, constraints, indexes, Storage bucket
│   └── seed.sql                # Optional demo users SQL
├── tests/
│   ├── test-cases.md           # 12 documented test cases & actual observed results
│   └── automated/
│       └── serverless-supabase.test.js
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   └── api-documentation.md
├── backend/                    # Legacy Express/MongoDB implementation (preserved for reference)
├── ai-service/                 # Legacy Python FastAPI CLIP service (preserved for reference)
├── .env.example
├── package.json
├── vercel.json
├── README.md
└── AI_USAGE_LOG.md
```

---

## Setup & Vercel Deployment Guide

### 1. Create Supabase Project & Schema
1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and execute [supabase/schema.sql](supabase/schema.sql) to create all 6 tables (`users`, `lost_items`, `found_items`, `match_results`, `claims`, `notifications`) and the `item-images` public storage bucket.
3. *(Optional)* Execute [supabase/seed.sql](supabase/seed.sql) to insert demo accounts (`admin@campus.edu` / `Admin@123`, `aarav@campus.edu` / `Student@123`, `priya@campus.edu` / `Student@123`).

### 2. Configure Environment Variables
Copy `.env.example` to `.env` for local runs, and add the same keys in **Vercel Project Settings -> Environment Variables**:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_STORAGE_BUCKET` (`item-images`)
- `JWT_SECRET` (strong random secret)
- `JWT_EXPIRES_IN` (`7d`)
- `MATCH_THRESHOLD` (`0.40`)

### 3. Build & Test Locally

```bash
# Install serverless API dependencies at repo root
npm install

# Run 12 automated API tests (uses injectable test store when Supabase env vars are unset)
npm test

# Build frontend for production (Vercel output: frontend/dist)
npm run build
```

### 4. Deploy to Vercel
1. Push this repository to GitHub.
2. Import the repository root (`smart-lost-found`) in **Vercel**.
   - **Important:** Keep **Root Directory** blank / `.` (repository root) in **Vercel Project Settings -> General**, **not** `frontend`. Otherwise Vercel will only serve static files and `POST /api/auth/login` will return `405 Method Not Allowed`.
3. [vercel.json](vercel.json) automatically builds `frontend/`, outputs `frontend/dist`, deploys `api/*.js` as Serverless Functions, and rewrites SPA routes to `/index.html`.
4. Add the environment variables from Step 2 (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `JWT_SECRET`) and redeploy.

---

## Remaining Steps Requiring Live Supabase Credentials
- Live persistence verification against a real Supabase PostgreSQL database and `item-images` Storage bucket cannot run until `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured in `.env` / Vercel.
