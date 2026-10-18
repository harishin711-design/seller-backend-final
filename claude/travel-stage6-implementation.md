# Travel Stage 6 — Train Booking (catalogue search): Implementation

**Implemented and validated offline only.** No fixture applied, no live API or Newman run, MongoDB not touched, backend not started, nothing installed.

## Files

| File | Status |
|---|---|
| `travel/constants/trainConstants.js` | New (2,315 bytes) |
| `travel/models/travelTrain.js` | New (5,282 bytes) |
| `travel/controllers/trainController.js` | New (6,967 bytes) |
| `travel/routes/trainRoutes.js` | New (461 bytes) |
| `travel/utils/catalogHelpers.js` | New, shared by Stages 3–10 |
| `app.js` | Two added lines for this stage (`require` and `app.use("/api/travel/trains", …)`) |
| `claude/travel-stage6-train-fixture.js` | New fixture script (20,550 bytes) |
| `claude/newman/travel-stage6-collection.postman_collection.json` | New |
| `claude/newman/travel-stage6.postman_environment.json` | New, gitignored, tokens blank |

## Design

- **Unit:** One fictitious train run on one date, in one class and one quota, with a per-passenger fare.
- **Collection:** `traveltrains` (model `TravelTrain`), with one index. No other collection is read or written.

## Endpoints (public, read-only GET, under `/api/travel/trains`)

| Endpoint | Behaviour |
|---|---|
| `GET /options` | Static: classes (First, Sleeper, AC Coach), quotas (General, Tatkal), sorts, passengers 1–6, taxonomy mapping, `pnrSupported: false` |
| `GET /search` | Required `from`, `to` (station codes, 2–5 letters), `departureDate`. Optional `passengers`, `travelClass`, `quota` (default `general`), `sort` (`departureAsc` default, `priceAsc`, `durationAsc`), `limit`, `page`. `totalFare` = fare × passengers |
| `GET /:id` | One active fare; optional `passengers` |

Unsupported, repeated or malformed parameters return 400 before any query. POST, PUT and DELETE return the application's 404 handler.

## Notes

- No PNR: the suite proves `GET /api/travel/trains/pnr/...` returns the 404 handler and a `pnr` parameter is rejected.
- Tatkal is a catalogue quota label only; no railway booking rules are applied.

## Validation (offline, in my sandbox)

- **Newman suite:** 44 requests, 209 assertions, 0 failures; real Newman 6.2.2 against the real `app.js` with an in-memory store. Expected statuses: 25 × 200, 12 × 400, 7 × 404.
- **Exact responses:** every successful response is compared field by field with an expected response computed independently when the suite was built.
- **Untouched proof:** seller products, dashboard figures and the Stage 1 taxonomy are unchanged at the end; no write method was reached.
- **Fixture:** 10 (9 active, 1 inactive; 1 active with 0 catalogue seats) rows. Dry run, apply, rerun, conflict, foreign-row, wrong-database, partial and altered-paste cases all behave correctly, with stored values read back from a separate context (the Stage 1 lesson). Every row validates against the real model and matches what Mongoose would store; the model rejects invalid documents.

## Fixture dry run (read-only)

In Compass → `seller_dashboard` → MongoDB shell, type `TRAVEL_S6_FIXTURE_APPLY = false`, press Enter, paste the whole of `claude/travel-stage6-train-fixture.js` and press Enter. Expect `would insert = 10`, `already present = 0`, `conflicts = 0`. Apply only after approval, with `TRAVEL_S6_FIXTURE_APPLY = true`.

## Not implemented, by design

No booking, reservation, ticketing, payment, refund, cancellation, PNR or real-time availability. No external provider. All data is fictitious internal catalogue data, and every catalogue response says `dataSource: "internal-catalog"`. Catalogue counts are used only to filter and are never returned.
