# Travel Stage 9 — Visa Services (information only): Implementation

**Implemented and validated offline only.** No fixture applied, no live API or Newman run, MongoDB not touched, backend not started, nothing installed.

## Files

| File | Status |
|---|---|
| `travel/constants/visaConstants.js` | New (1,486 bytes) |
| `travel/controllers/visaController.js` | New (1,545 bytes) |
| `travel/routes/visaRoutes.js` | New (391 bytes) |
| `travel/utils/catalogHelpers.js` | New, shared by Stages 3–10 |
| `app.js` | Two added lines for this stage (`require` and `app.use("/api/travel/visa", …)`) |
| `claude/newman/travel-stage9-collection.postman_collection.json` | New |
| `claude/newman/travel-stage9.postman_environment.json` | New, gitignored, tokens blank |

## Design

- **Unit:** No inventory. The 4 service types come from the Stage 1 taxonomy (not modified).

## Endpoints (public, read-only GET, under `/api/travel/visa`)

| Endpoint | Behaviour |
|---|---|
| `GET /services` | The 4 service types, `applicationsAvailable: false`, and a notice that no applications are processed and no eligibility, fee, document or processing-time information is given |
| `GET /services/:key` | One service type; 404 unknown, 400 malformed |

Unsupported, repeated or malformed parameters return 400 before any query. POST, PUT and DELETE return the application's 404 handler.

## Notes

- No model, no collection, no fixture, no database access.
- Visa rules are set by each country, so none are stated; the notice points to official sources.
- The suite proves there is no application route (`POST /api/travel/visa/applications` → 404).

## Validation (offline, in my sandbox)

- **Newman suite:** 21 requests, 80 assertions, 0 failures; real Newman 6.2.2 against the real `app.js` with an in-memory store. Expected statuses: 14 × 200, 1 × 400, 6 × 404.
- **Exact responses:** every successful response is compared field by field with an expected response computed independently when the suite was built.
- **Untouched proof:** seller products, dashboard figures and the Stage 1 taxonomy are unchanged at the end; no write method was reached.

## Not implemented, by design

No booking, reservation, ticketing, payment, refund, cancellation, PNR or real-time availability. No external provider. All data is fictitious internal catalogue data, and every catalogue response says `dataSource: "internal-catalog"`. Catalogue counts are used only to filter and are never returned.
