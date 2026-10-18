# Travel Stage 8 — Activities & Experiences (taxonomy support): Implementation

**Implemented and validated offline only.** No fixture applied, no live API or Newman run, MongoDB not touched, backend not started, nothing installed.

## Files

| File | Status |
|---|---|
| `travel/constants/activityConstants.js` | New (1,423 bytes) |
| `travel/controllers/activityController.js` | New (1,664 bytes) |
| `travel/routes/activityRoutes.js` | New (443 bytes) |
| `travel/utils/catalogHelpers.js` | New, shared by Stages 3–10 |
| `app.js` | Two added lines for this stage (`require` and `app.use("/api/travel/activities", …)`) |
| `claude/newman/travel-stage8-collection.postman_collection.json` | New |
| `claude/newman/travel-stage8.postman_environment.json` | New, gitignored, tokens blank |

## Design

- **Unit:** No inventory. Keys and labels are read from the Stage 1 taxonomy (not modified), with a one-line generic description each.

## Endpoints (public, read-only GET, under `/api/travel/activities`)

| Endpoint | Behaviour |
|---|---|
| `GET /categories` | The 6 categories, `listingsAvailable: false`, `bookingAvailable: false`, and a browse-only notice; `dataSource: "static-taxonomy"` |
| `GET /categories/:key` | One category; 404 for an unknown key, 400 for a malformed one |

Unsupported, repeated or malformed parameters return 400 before any query. POST, PUT and DELETE return the application's 404 handler.

## Notes

- No model, no collection, no fixture, no database access.
- The suite proves there is no booking route (`POST /api/travel/activities/bookings` → 404).

## Validation (offline, in my sandbox)

- **Newman suite:** 23 requests, 90 assertions, 0 failures; real Newman 6.2.2 against the real `app.js` with an in-memory store. Expected statuses: 16 × 200, 1 × 400, 6 × 404.
- **Exact responses:** every successful response is compared field by field with an expected response computed independently when the suite was built.
- **Untouched proof:** seller products, dashboard figures and the Stage 1 taxonomy are unchanged at the end; no write method was reached.

## Not implemented, by design

No booking, reservation, ticketing, payment, refund, cancellation, PNR or real-time availability. No external provider. All data is fictitious internal catalogue data, and every catalogue response says `dataSource: "internal-catalog"`. Catalogue counts are used only to filter and are never returned.
