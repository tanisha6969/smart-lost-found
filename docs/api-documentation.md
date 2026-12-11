# REST API Documentation (Vercel Serverless Functions)

Base URL: `/api` (or `https://<your-app>.vercel.app/api`)

All endpoints return JSON with `{ success: true|false, message?: string, data?: object }`. Protected endpoints require `Authorization: Bearer <jwt_token>`. When Supabase environment variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) are absent, database endpoints return `503 Service Unavailable`.

## Health & Public Stats (`api/health.js`)
- `GET /api/health` — Returns service status and whether Supabase env variables are configured (`200`).
- `GET /api/stats/public` — Returns `{ totalLostItems, totalFoundItems, returnedItems }` (`200`).

## Module 1: User Management (`api/auth.js`)
- `POST /api/auth/register` — Register user (`fullName`, `email`, `password`). Hashes password with `bcryptjs`, returns `201` with JWT `token` and `user`.
- `POST /api/auth/login` — Authenticate (`email`, `password`). Returns `200` with JWT `token` and `user`, or `401`/`403`.
- `GET /api/auth/me` — Return authenticated user (`200`, requires Bearer JWT).
- `GET /api/users/profile` — Return authenticated user profile (`200`).
- `PUT /api/users/profile` — Update `fullName`, `phone`, `department` (`200`).

## Modules 2 & 3: Lost & Found Item Management (`api/items.js`)
- `POST /api/items/lost` / `POST /api/items/found` — Create report (`itemName`, `category`, `description`, `lostDate`/`foundDate`, `lostLocation`/`foundLocation`, `imageData` base64 data URL or `imageUrl`). Uploads image to Supabase Storage and runs matching (`201`).
- `GET /api/items/lost` / `GET /api/items/found` — Search & filter (`search`, `category`, `location`, `status`, `dateFrom`, `dateTo`, `mine=true`) (`200`).
- `GET /api/items/lost/:id` / `GET /api/items/found/:id` — Fetch single report (`200` or `404`).
- `PUT /api/items/lost/:id` / `PUT /api/items/found/:id` — Update report (owner or admin, `200`).
- `DELETE /api/items/lost/:id` / `DELETE /api/items/found/:id` — Delete report (owner or admin, `200`).

## Module 4: Item Matching (`api/matches.js`)
- `POST /api/matches/compare` — Body `{ itemId, itemType, threshold? }`. Scores opposite-type items using `Weighted-Metadata-Text-v1`, upserts matches >= threshold into `match_results`, and returns ranked results with `matchStatus: "Match Found"` (`200`).
- `GET /api/matches` — List recorded matches relevant to the signed-in user (or all for admin) (`200`).
- `GET /api/matches/:id?itemType=lost|found` — List recorded matches for a specific item (`200`).

## Module 5: Claims, Notifications & Admin (`api/claims.js` & `api/admin.js`)
- `POST /api/claims` — Submit ownership claim (`itemId`, `itemType`, `proofOfOwnership`, `contactInfo`). Prevents self-claims (`400`) and duplicate active claims (`409`); creates reporter notification (`201`).
- `GET /api/claims/my` — List current user's claims (`200`).
- `PUT /api/claims/:id/status` — Admin only (`approved`, `rejected`, `returned`, `adminRemarks`). Updates claim and item status and notifies claimant (`200`).
- `GET /api/notifications` — List user's notifications (`200`).
- `PUT /api/notifications/:id/read` — Mark notification read (`200`).
- `GET /api/admin/dashboard` — Admin totals & category breakdown (`200`).
- `GET /api/admin/users` — List all users (`200`).
- `PUT /api/admin/users/:id` — Admin update user `isActive` or `role` (`200`).
- `GET /api/admin/items` — List all lost & found items (`200`).
- `GET /api/admin/claims` — List all claims (`200`).
