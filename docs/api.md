# Hospital Resource Finder — REST API Specification

Base URL: `http://localhost:5000/api` (dev proxy via Vite `:5173/api`, production direct on `:5000/api`).

## Error Format

All errors return consistent JSON:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "One or more input fields are invalid",
    "details": [{ "field": "lat", "message": "Invalid value" }]
  }
}
```

---

## Public Endpoints

### `GET /api/health`
Health check verifying server, SQLite connectivity, and latest official verification date.
- **200 OK**: `{ "status": "ok", "db": "connected", "hospitalCount": 30, "doctorCount": 147, "latestVerifiedOn": "2026-12-03", "timestamp": "..." }`

### `GET /api/hospitals`
Search and filter nearby hospitals.
- **Query Parameters**:
  - `lat` (float, default `12.9716`), `lng` (float, default `77.5946`)
  - `radius` (float `1..100`, default `25` km)
  - `services` (comma-separated: `Emergency Department`, `ICU`, `Ambulance Services`, `Blood Bank`, `Pharmacy`)
  - `emergency` (`true|false` — filters active ED & non-Closed, forces `sort=nearest`)
  - `open_now` (`true|false` — checks 24x7 or IST day opening hours)
  - `open_24x7` (`true|false`)
  - `accessibility` (comma-separated: `wheelchair_access`, `ramp`, `accessible_washroom`, `lift`, `braille_signage`, `sign_language`, `stretcher_lift_ambulance`)
  - `q` (text search against name, area, address)
  - `sort` (`nearest|updated|rating`, default `nearest`)
- **200 OK**: `{ "query": {...}, "count": 12, "hospitals": [...] }`

### `GET /api/hospitals/:id`
Retrieve full hospital profile (metadata, 5 services, 8 blood groups, 7 accessibility flags, rating stats).
- Optional query: `lat`, `lng` to compute `distance_km`.
- **200 OK**: `{ "hospital": {...} }`
- **404**: `HOSPITAL_NOT_FOUND`

### `GET /api/hospitals/:id/reviews`
List non-hidden reviews and aggregate rating for a hospital.
- **200 OK**: `{ "hospital_id": 1, "avg_rating": 4.33, "review_count": 3, "reviews": [...] }`

### `POST /api/hospitals/:id/reviews`
Post a 1–5 star review with optional sanitized comment. Enforces 1 review per `device_token` (or authenticated `user_id`) per hospital per UTC day.
- **Body**: `{ "rating": 5, "comment": "Helpful triage desk", "device_token": "uuid" }`
- **201 Created**: `{ "review": {...} }`
- **409 Conflict**: `DAILY_REVIEW_LIMIT`

### `POST /api/reviews/:id/report`
Flag a review for moderator review.
- **200 OK**: `{ "id": 10, "reported": true, "message": "Review flagged for moderator attention" }`

### `GET /api/doctors`
Search verified listed doctors by specialty, hospital, OPD schedule (IST), and radius.
- **Query Parameters**: `specialty`, `hospital_id`, `lat`, `lng`, `radius`, `day` (`any|today|tomorrow|0..6`), `time` (`any|now|morning|afternoon|evening`), `type` (`government|private|trust`), `accessibility`, `q`.
- **200 OK**: `{ "count": 16, "doctors": [...] }` (includes `listed_available_now`, `today_timings`, `next_available_day`, `source_url`, `verified_on`, and `hospital` object).

### `GET /api/hospitals/:id/doctors`
List all verified doctors & weekly OPD schedules for a hospital.
- **Query Parameters**: optional `specialty`, `day`.

### `GET /api/specialties`
Returns the ~30 seeded specialties with synonyms and keywords.

### `GET /api/specialties/features`
Indicates whether optional text-only AI enhancement is enabled (`{ "aiEnhanceEnabled": false }` unless `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` is configured).

### `POST /api/specialties/detect`
Deterministic 3-tier specialty detection (`text` body only — never accepts or logs prescription files).
- **Body**: `{ "text": "Dr. Sample, MD Cardiology\nRx: Tab Atorvastatin" }`
- **200 OK**: `{ "candidates": [{ "specialty": "Cardiology", "confidence": "High", "reason": "..." }], "defaultSpecialty": "General Medicine" }`

### `POST /api/specialties/detect-ai`
Optional opt-in AI text-only specialty detection (returns `503 AI_NOT_CONFIGURED` if no API key is set).

---

## Authentication & Admin Endpoints

All `/api/admin/*` endpoints require header `Authorization: Bearer <JWT>`.

### `POST /api/auth/login`
Authenticate `super_admin` or `hospital_admin`.
- **Body**: `{ "email": "admin@demo.local", "password": "Admin@12345" }`
- **200 OK**: `{ "token": "...", "user": { "id": 1, "email": "...", "role": "super_admin", "hospital_id": null } }`
- **401**: `INVALID_CREDENTIALS`

### `GET /api/admin/me`
Returns authenticated admin details and managed hospital(s).

### `PUT /api/admin/hospitals/:id`
Update hospital profile, hours, and accessibility (`super_admin` or matching `hospital_admin`). Writes `audit_log`.

### `PUT /api/admin/hospitals/:id/services`
Update resource availability, free/total counts, notes, and blood stock units (`super_admin` or matching `hospital_admin`). Validates `free <= total`. Writes `audit_log`.

### `PUT /api/admin/hospitals/:id/status`
Update live status (`Accepting emergencies`, `Busy`, `Diverting`, `Closed`) and `status_updated_at` (`super_admin` or matching `hospital_admin`). Marks `data_source = 'hospital admin'` and writes `audit_log`.

### `POST /api/admin/hospitals/:id/doctors` | `PUT /api/admin/hospitals/:id/doctors/:doctorId` | `DELETE /api/admin/hospitals/:id/doctors/:doctorId`
Create, update, or remove doctors and weekly OPD timings (`super_admin` or matching `hospital_admin`). Forces `data_quality = 'verified'`, `data_source = 'hospital admin'`, and writes `audit_log`.

### `POST /api/admin/hospitals` *(super_admin only)*
Create a new hospital listing with default services, blood stock, and accessibility rows.

### `DELETE /api/admin/hospitals/:id` *(super_admin only)*
Delete a hospital listing.

### `GET /api/admin/reviews/reported` *(super_admin only)*
List flagged reviews awaiting moderation.

### `PATCH /api/admin/reviews/:id/moderate` *(super_admin only)*
Moderate a reported review with `{ "action": "hide" | "unhide" | "dismiss" }`.

### `GET /api/admin/audit`
Retrieve recent audit log records (all hospitals for `super_admin`, own hospital for `hospital_admin`).
