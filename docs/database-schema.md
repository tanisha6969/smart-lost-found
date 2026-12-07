# Database Schema Documentation (MongoDB + Mongoose)

All collections include automatic `createdAt` and `updatedAt` timestamps (`timestamps: true`).

## 1. `users` (`User`)

| Field | Type | Constraints / Validation | Description |
|---|---|---|---|
| `_id` | ObjectId | Primary key | Unique user identifier |
| `fullName` | String | Required, trimmed, 2–100 chars | Full name of student/staff/admin |
| `email` | String | Required, unique, lowercase, email regex | Login email address |
| `passwordHash` | String | Required, `select: false` | bcrypt-hashed password (10 salt rounds) |
| `role` | String | Enum: `user`, `admin` (default `user`) | Role-based access control |
| `phone` | String | Optional | Contact phone number |
| `department` | String | Optional | Academic department or office |
| `isActive` | Boolean | Default `true` | Admin account suspension flag |

## 2. `lostitems` (`LostItem`)

| Field | Type | Constraints / Validation | Description |
|---|---|---|---|
| `_id` | ObjectId | Primary key | Lost report ID |
| `itemName` | String | Required, max 120 chars | Name of lost item |
| `category` | String | Required, 9-item enum | Category (ID Card, Electronics, etc.) |
| `description` | String | Required, max 2000 chars | Detailed visual/identifying description |
| `lostDate` | Date | Required | Date item was lost |
| `lostLocation` | String | Required, max 200 chars | Last seen location |
| `imageUrl` | String | Required | Stored path `/uploads/<filename>` |
| `embedding` | `[Number]` | Optional, `select: false` | Cached 512-D L2-normalized CLIP vector |
| `status` | String | Enum: `open`, `matched`, `claimed`, `returned`, `flagged`, `closed` | Current workflow status |
| `reportedBy` | ObjectId | Ref `User`, required | Reporting user |

**Indexes:** Text index on `(itemName, description, lostLocation)`; compound indexes on `(category, status, lostDate)` and `(reportedBy, createdAt)`.

## 3. `founditems` (`FoundItem`)

Same structure as `LostItem`, with `foundDate` and `foundLocation`.

## 4. `claims` (`Claim`)

| Field | Type | Constraints / Validation | Description |
|---|---|---|---|
| `_id` | ObjectId | Primary key | Claim ID |
| `itemType` | String | Enum: `lost`, `found`, required | Target report collection |
| `lostItem` | ObjectId | Ref `LostItem` | Linked lost item (if `itemType === 'lost'`) |
| `foundItem` | ObjectId | Ref `FoundItem` | Linked found item (if `itemType === 'found'`) |
| `claimant` | ObjectId | Ref `User`, required | User requesting ownership |
| `proofOfOwnership` | String | Required, 10–2000 chars | Verifiable ownership proof |
| `contactInfo` | String | Optional | Optional phone/room contact |
| `status` | String | Enum: `pending`, `approved`, `rejected`, `returned` | Claim review lifecycle |
| `adminRemarks` | String | Optional | Reviewer explanation |
| `reviewedBy` | ObjectId | Ref `User` | Admin who reviewed the claim |
| `reviewedAt` | Date | Optional | Timestamp of admin decision |

## 5. `notifications` (`Notification`)

| Field | Type | Constraints / Validation | Description |
|---|---|---|---|
| `_id` | ObjectId | Primary key | Notification ID |
| `user` | ObjectId | Ref `User`, required, indexed | Recipient user |
| `title` | String | Required | Short notification heading |
| `message` | String | Required | Notification body |
| `type` | String | Enum: `claim`, `match`, `system` | Event category |
| `relatedId` | ObjectId | Optional | Related item or claim ID |
| `isRead` | Boolean | Default `false` | Read status |

## 6. `matchresults` (`MatchResult`)

| Field | Type | Constraints / Validation | Description |
|---|---|---|---|
| `_id` | ObjectId | Primary key | Match pair record |
| `lostItem` | ObjectId | Ref `LostItem`, required | Lost item |
| `foundItem` | ObjectId | Ref `FoundItem`, required | Found item |
| `imageSimilarity` | Number | `0..1` | CLIP cosine similarity |
| `metadataScore` | Number | `0..1` | Category/location/description relevance |
| `combinedScore` | Number | `0..1` | `0.70 * imageSimilarity + 0.30 * metadataScore` |
| `modelName` | String | Default `CLIP-ViT-B-32` | Model identifier |
| `triggeredBy` | ObjectId | Ref `User` | User who initiated comparison |

**Unique Index:** `(lostItem, foundItem)`.
