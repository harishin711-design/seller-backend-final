# Travel Stage 5 — Bus Booking (catalogue search): Implementation

**Implemented and validated offline only.** No fixture applied, no live API or Newman run, MongoDB not touched, backend not started, nothing installed.

## Files

| File | Status |
|---|---|
| `travel/constants/busConstants.js` | New (2,080 bytes) |
| `travel/models/travelBus.js` | New (6,156 bytes) |
| `travel/controllers/busController.js` | New (8,598 bytes) |
| `travel/routes/busRoutes.js` | New (480 bytes) |
| `travel/utils/catalogHelpers.js` | New, shared by Stages 3–10 |
| `app.js` | Two added lines for this stage (`require` and `app.use("/api/travel/buses", …)`) |
| `claude/travel-stage5-bus-fixture.js` | New fixture script (20,902 bytes) |
| `claude/newman/travel-stage5-collection.postman_collection.json` | New |
| `claude/newman/travel-stage5.postman_environment.json` | New, gitignored, tokens blank |

## Design

- **Unit:** One fictitious bus service on one departure date, with a per-traveller fare.
- **Collection:** `travelbuses` (model `TravelBus`), with one index. No other collection is read or written.

## Endpoints (public, read-only GET, under `/api/travel/buses`)

| Endpoint | Behaviour |
|---|---|
| `GET /options` | Static: AC types, seat types, sorts, travellers 1–6, taxonomy mapping (AC, Non-AC, Sleeper, Seater, Volvo) |
| `GET /search` | Required `from`, `to` (city names), `departureDate`. Optional `travellers`, `acType`, `seatType`, `volvo`, `sort` (`priceAsc`, `departureAsc`, `durationAsc`), `limit`, `page`. `totalFare` = effective fare × travellers |
| `GET /routes` | Lowest upcoming catalogue fare per route (the Figma routes section) |
| `GET /:id` | One active service; optional `travellers` |

Unsupported, repeated or malformed parameters return 400 before any query. POST, PUT and DELETE return the application's 404 handler.

## Notes

- The model enforces arrival = departure + duration (one time zone) and that a Volvo coach is AC.
- No seat selection, boarding points or ticketing.

## Validation (offline, in my sandbox)

- **Newman suite:** 47 requests, 231 assertions, 0 failures; real Newman 6.2.2 against the real `app.js` with an in-memory store. Expected statuses: 28 × 200, 13 × 400, 6 × 404.
- **Exact responses:** every successful response is compared field by field with an expected response computed independently when the suite was built.
- **Untouched proof:** seller products, dashboard figures and the Stage 1 taxonomy are unchanged at the end; no write method was reached.
- **Fixture:** 10 (9 active, 1 inactive; 1 active with 0 catalogue seats) rows. Dry run, apply, rerun, conflict, foreign-row, wrong-database, partial and altered-paste cases all behave correctly, with stored values read back from a separate context (the Stage 1 lesson). Every row validates against the real model and matches what Mongoose would store; the model rejects invalid documents.

## Fixture dry run (read-only)

In Compass → `seller_dashboard` → MongoDB shell, type `TRAVEL_S5_FIXTURE_APPLY = false`, press Enter, paste the whole of `claude/travel-stage5-bus-fixture.js` and press Enter. Expect `would insert = 10`, `already present = 0`, `conflicts = 0`. Apply only after approval, with `TRAVEL_S5_FIXTURE_APPLY = true`.

## Not implemented, by design

No booking, reservation, ticketing, payment, refund, cancellation, PNR or real-time availability. No external provider. All data is fictitious internal catalogue data, and every catalogue response says `dataSource: "internal-catalog"`. Catalogue counts are used only to filter and are never returned.
