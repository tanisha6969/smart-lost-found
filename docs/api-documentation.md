# REST API Documentation

Base URL: `http://localhost:5000/api`

All responses follow a consistent JSON envelope:
```json
{
  "success": true,
  "message": "...",
  "data": { }
}
```
Protected endpoints require header: `Authorization: Bearer <jwt_token>`.

## 1. Authentication

- `POST /api/auth/register` — Register a normal user (`fullName`, `email`, `password`). Returns `201` with `token` and `user`.
- `POST /api/auth/login` — Authenticate (`email`, `password`). Returns `200` with `token` and `user`.
- `GET /api/auth/me` — Return the authenticated user (`requireAuth`).

## 2. User Profile

- `GET /api/users/profile` — Get current user profile (`requireAuth`).
- `PUT /api/users/profile` — Update `fullName`, `phone`, `department` (`requireAuth`).

## 3. Lost Items

- `POST /api/items/lost` — Multipart form (`itemName`, `category`, `description`, `lostDate`, `lostLocation`, `image`). Returns `201`.
- `GET /api/items/lost` — Search/filter (`search`, `category`, `location`, `status`, `dateFrom`, `dateTo`, `mine=true`).
- `GET /api/items/lost/:id` — Get single lost item details.
- `PUT /api/items/lost/:id` — Update report (owner or admin).
- `DELETE /api/items/lost/:id` — Delete report and image file (owner or admin).

## 4. Found Items

- `POST /api/items/found` — Multipart form (`itemName`, `category`, `description`, `foundDate`, `foundLocation`, `image`). Returns `201`.
- `GET /api/items/found` — Search/filter (`search`, `category`, `location`, `status`, `dateFrom`, `dateTo`, `mine=true`).
- `GET /api/items/found/:id` — Get single found item details.
- `PUT /api/items/found/:id` — Update report (owner or admin).
- `DELETE /api/items/found/:id` — Delete report and image file (owner or admin).

## 5. AI Image Matching

- `POST /api/matches/compare` — Body: `{ itemId, itemType: "lost" | "found", threshold?: 0.55 }`. Invokes Python FastAPI CLIP service; returns `503` if AI service is offline.
- `GET /api/matches` — List recorded AI match results relevant to the user (or all for admin).
- `GET /api/matches/:id?itemType=lost|found` — List recorded AI matches for a specific item.

## 6. Claims

- `POST /api/claims` — Submit claim (`itemId`, `itemType`, `proofOfOwnership`, `contactInfo`). Returns `201`.
- `GET /api/claims/my` — List current user's submitted claims.
- `PUT /api/claims/:id/status` — Admin only (`status`: `approved` | `rejected` | `returned`, `adminRemarks`).

## 7. Admin

- `GET /api/admin/dashboard` — Totals (users, lost, found, pending claims, returned, flagged, AI matches) + category breakdown.
- `GET /api/admin/users` — List all users.
- `PUT /api/admin/users/:id` — Toggle `isActive` or `role`.
- `GET /api/admin/items` — List all lost and found items combined.
- `GET /api/admin/claims` — List all claims for review.

## 8. Notifications

- `GET /api/notifications` — List current user notifications.
- `PUT /api/notifications/:id/read` — Mark notification as read.
