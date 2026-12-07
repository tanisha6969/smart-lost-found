# Test Plan & Test Cases

| ID | Test Case | Endpoint / Flow | Expected Result | Status |
|---|---|---|---|---|
| TC-01 | User Registration | `POST /api/auth/register` | `201 Created`, bcrypt password stored, JWT returned | Automated |
| TC-02 | Valid Login | `POST /api/auth/login` | `200 OK`, JWT + user returned (`role: user`) | Automated |
| TC-03 | Invalid Login | `POST /api/auth/login` (wrong password) | `401 Unauthorized`, clear error message | Automated |
| TC-04 | Lost Item Submission | `POST /api/items/lost` (multipart + PNG) | `201 Created`, saved in MongoDB + `/uploads` | Automated |
| TC-05 | Found Item Submission | `POST /api/items/found` (multipart + PNG) | `201 Created`, saved in MongoDB + `/uploads` | Automated |
| TC-06 | Image Upload Validation | `POST /api/items/lost` (`.txt` file or missing image) | `400 Bad Request`, invalid file rejected | Automated |
| TC-07 | Search and Filter | `GET /api/items/found?search=...&category=...&location=...` | Returns matching items only | Automated |
| TC-08 | AI Image Matching | `POST /api/matches/compare` (live FastAPI CLIP + offline 503 check) | Real CLIP cosine similarity + metadata score returned; `503` when AI offline | Automated |
| TC-09 | Claim Submission | `POST /api/claims` | `201 Created`, claim status `pending`, notification sent | Automated |
| TC-10 | Admin Claim Approval & Return | `PUT /api/claims/:id/status` (`approved` -> `returned`) | `200 OK`, item status updated, claimant notified | Automated |
| TC-11 | Unauthorized Route Access | Unauthenticated `/api/auth/me` & non-admin `/api/admin/dashboard` | `401` and `403` respectively | Automated |
| TC-12 | Invalid Input Handling | Bad email, short password, invalid category, short claim proof | `400 Bad Request` with validation errors | Automated |
