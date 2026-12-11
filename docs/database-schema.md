# Database Schema Documentation (Supabase PostgreSQL)

Schema SQL is located in [supabase/schema.sql](../supabase/schema.sql) and optional demo seed SQL in [supabase/seed.sql](../supabase/seed.sql).

## 1. `public.users`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` | Unique user ID |
| `full_name` | `text` | Not null, 2–100 chars | Full name |
| `email` | `text` | Not null, unique | Normalized lowercase email |
| `password_hash` | `text` | Not null | `bcryptjs` password hash |
| `role` | `text` | `'user'` \| `'admin'` | Role-based access control |
| `phone` | `text` | Default `''` | Optional phone number |
| `department` | `text` | Default `''` | Optional department |
| `is_active` | `boolean` | Default `true` | Active/suspended flag |
| `created_at`, `updated_at` | `timestamptz` | Default `now()` | Audit timestamps |

## 2. `public.lost_items` & `public.found_items`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK | Item report ID |
| `item_name` | `text` | Not null, max 120 chars | Item title |
| `category` | `text` | Check constraint (9 categories) | Item category |
| `description` | `text` | Not null, max 2000 chars | Visual & identifying details |
| `lost_date` / `found_date` | `date` | Not null | Date item was lost or found |
| `lost_location` / `found_location` | `text` | Not null, max 200 chars | Location text |
| `image_url` | `text` | Not null | Supabase Storage public URL |
| `status` | `text` | `'open'`, `'matched'`, `'claimed'`, `'returned'`, `'flagged'`, `'closed'` | Lifecycle status |
| `reported_by` | `uuid` | FK -> `public.users(id)` | Reporting user |

## 3. `public.match_results`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK | Match record ID |
| `lost_item_id` | `uuid` | FK -> `public.lost_items(id)` | Lost item |
| `found_item_id` | `uuid` | FK -> `public.found_items(id)` | Found item |
| `name_score` | `numeric(5,4)` | `0..1` | Name similarity |
| `category_score` | `numeric(5,4)` | `0..1` | Exact category match (`1` or `0`) |
| `description_score` | `numeric(5,4)` | `0..1` | Description keyword Jaccard overlap |
| `location_score` | `numeric(5,4)` | `0..1` | Location similarity |
| `combined_score` | `numeric(5,4)` | `0..1` | Weighted total score |
| `match_status` | `text` | Default `'Match Found'` | Match label |
| `algorithm_version` | `text` | `'Weighted-Metadata-Text-v1'` | Matching logic version |

Unique constraint: `(lost_item_id, found_item_id)`.

## 4. `public.claims`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK | Claim ID |
| `item_type` | `text` | `'lost'` \| `'found'` | Target collection |
| `lost_item_id` / `found_item_id` | `uuid` | Nullable FKs | Linked item |
| `claimant_id` | `uuid` | FK -> `public.users(id)` | User claiming ownership |
| `proof_of_ownership` | `text` | 10–2000 chars | Verifiable ownership details |
| `contact_info` | `text` | Default `''` | Optional contact info |
| `status` | `text` | `'pending'`, `'approved'`, `'rejected'`, `'returned'` | Claim status |
| `admin_remarks` | `text` | Default `''` | Admin review notes |
| `reviewed_by` | `uuid` | FK -> `public.users(id)` | Reviewing admin |

## 5. `public.notifications`

| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK | Notification ID |
| `user_id` | `uuid` | FK -> `public.users(id)` | Recipient |
| `title` | `text` | Not null | Heading |
| `message` | `text` | Not null | Details |
| `type` | `text` | `'claim'`, `'match'`, `'system'` | Event type |
| `is_read` | `boolean` | Default `false` | Read flag |

## 6. Storage Bucket

- `item-images` (public bucket created in `supabase/schema.sql`).
