# Travel Stage 4 — Holiday Packages: Implementation

**Implemented and validated offline only.** No fixture applied, no live API or Newman run, MongoDB not touched, backend not started, nothing installed.

## Files

| File | Status |
|---|---|
| `travel/constants/packageConstants.js` | New (2,705 bytes) |
| `travel/models/travelPackage.js` | New (5,399 bytes) |
| `travel/controllers/packageController.js` | New (9,943 bytes) |
| `travel/routes/packageRoutes.js` | New (527 bytes) |
| `travel/utils/catalogHelpers.js` | New, shared by Stages 3–10 |
| `app.js` | Two added lines for this stage (`require` and `app.use("/api/travel/packages", …)`) |
| `claude/travel-stage4-package-fixture.js` | New fixture script (20,714 bytes) |
| `claude/newman/travel-stage4-collection.postman_collection.json` | New |
| `claude/newman/travel-stage4.postman_environment.json` | New, gitignored, tokens blank |

## Design

- **Unit:** One fictitious package departing on one start date, priced per person.
- **Collection:** `travelpackages` (model `TravelPackage`), with one index. No other collection is read or written.

## Endpoints (public, read-only GET, under `/api/travel/packages`)

| Endpoint | Behaviour |
|---|---|
| `GET /options` | Static: package types, scopes, sorts, travellers 1–20, nights 1–30, taxonomy mapping (including Domestic/International Tours → scope) |
| `GET /search` | All parameters optional: `destination`, `from`, `startDate` (exact), `minNights`, `maxNights`, `travellers`, `packageType`, `scope`, `sort` (`priceAsc`, `startDateAsc`, `durationAsc`), `limit`, `page`. Only packages starting today or later; catalogue slots ≥ travellers. `totalPrice` = effective price × travellers |
| `GET /trending` | Featured upcoming packages; optional `scope`, `limit` |
| `GET /:id` | One active package; optional `travellers` |

Unsupported, repeated or malformed parameters return 400 before any query. POST, PUT and DELETE return the application's 404 handler.

## Notes

- `endDate` = start date + nights; `durationDays` = nights + 1.
- Scope is validated against the departure and destination countries.

## Validation (offline, in my sandbox)

- **Newman suite:** 51 requests, 252 assertions, 0 failures; real Newman 6.2.2 against the real `app.js` with an in-memory store. Expected statuses: 30 × 200, 15 × 400, 6 × 404.
- **Exact responses:** every successful response is compared field by field with an expected response computed independently when the suite was built.
- **Untouched proof:** seller products, dashboard figures and the Stage 1 taxonomy are unchanged at the end; no write method was reached.
- **Fixture:** 10 (9 active, 1 inactive; 1 active with 0 catalogue slots) rows. Dry run, apply, rerun, conflict, foreign-row, wrong-database, partial and altered-paste cases all behave correctly, with stored values read back from a separate context (the Stage 1 lesson). Every row validates against the real model and matches what Mongoose would store; the model rejects invalid documents.

## Fixture dry run (read-only)

In Compass → `seller_dashboard` → MongoDB shell, type `TRAVEL_S4_FIXTURE_APPLY = false`, press Enter, paste the whole of `claude/travel-stage4-package-fixture.js` and press Enter. Expect `would insert = 10`, `already present = 0`, `conflicts = 0`. Apply only after approval, with `TRAVEL_S4_FIXTURE_APPLY = true`.

## Not implemented, by design

No booking, reservation, ticketing, payment, refund, cancellation, PNR or real-time availability. No external provider. All data is fictitious internal catalogue data, and every catalogue response says `dataSource: "internal-catalog"`. Catalogue counts are used only to filter and are never returned.
