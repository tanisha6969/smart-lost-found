# Test Plan & Observed Automated Test Results

Automated test suite: [tests/automated/serverless-supabase.test.js](automated/serverless-supabase.test.js)  
Run command: `npm test` (from repository root `smart-lost-found/`)

> **Test Environment Note:** Because no live Supabase project credentials (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) are configured yet, `TC-02` through `TC-12` execute against the real Vercel Serverless handler modules (`api/*.js`) wired to an **injectable in-memory test store** (`setTestStore`), while `TC-01` explicitly verifies that missing Supabase credentials produce HTTP `503`. Live Supabase PostgreSQL & Storage integration still requires running `supabase/schema.sql` and testing with real project credentials.

| ID | Test Case | Endpoint / Handler | Actual Observed Result |
|---|---|---|---|
| TC-01 | Missing Supabase Configuration Guard | `GET /api/stats/public` (`api/health.js`) | **Passed** — Returns `503` with `"Supabase is not configured..."` |
| TC-02 | Health & Public Statistics | `GET /api/health`, `GET /api/stats/public` | **Passed** — Returns `200` and item counts |
| TC-03 | User Registration & Duplicate Check | `POST /api/auth/register` (`api/auth.js`) | **Passed** — Registers users (`201`), hashes password with bcrypt, rejects duplicate email (`409`) |
| TC-04 | Login Validation & Profile Update | `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/users/profile` | **Passed** — Rejects wrong password (`401`), authenticates admin (`200`), updates profile (`200`) |
| TC-05 | Lost Item Creation & My Reports | `POST /api/items/lost`, `GET /api/items/lost?mine=true` (`api/items.js`) | **Passed** — Uploads PNG image to storage abstraction, creates report (`201`), lists user reports |
| TC-06 | Found Item Creation & Search Filters | `POST /api/items/found`, `GET /api/items/found` (`api/items.js`) | **Passed** — Creates found report (`201`) and filters by `search`, `category`, `location` |
| TC-07 | Image Upload Validation | `POST /api/items/lost` (`api/items.js`) | **Passed** — Rejects `text/plain` data URI (`400`) and missing image (`400`) |
| TC-08 | Weighted Matching Engine | `POST /api/matches/compare`, `GET /api/matches` (`api/matches.js`) | **Passed** — Returns `Match Found`, deterministic `combinedScore >= 0.4`, and `Weighted-Metadata-Text-v1` |
| TC-09 | Claim Submission & Duplicate/Self Guards | `POST /api/claims`, `GET /api/notifications` (`api/claims.js`) | **Passed** — Blocks self-claim (`400`), creates claim (`201`), blocks duplicate (`409`), notifies reporter |
| TC-10 | Admin Claim Approval, Return & Read Notification | `PUT /api/claims/:id/status`, `PUT /api/notifications/:id/read` | **Passed** — Approves (`200`), marks returned (`200`), updates item status to `returned`, marks notification read |
| TC-11 | Auth & Admin Role Guards | `GET /api/auth/me`, `GET /api/admin/dashboard`, `PUT /api/claims/:id/status` | **Passed** — Returns `401` unauthenticated and `403` for non-admin user |
| TC-12 | Input Validation, Ownership Guard & Admin Dashboard | `GET /api/items/lost/:id`, `PUT /api/items/lost/:id`, `GET /api/admin/*` | **Passed** — Rejects bad UUID (`400`), blocks non-owner edit (`403`), returns accurate admin totals (`200`) |

**Observed Summary (`npm test`):** `12` tests run, `12` passed, `0` failed (`1464.24ms`).
