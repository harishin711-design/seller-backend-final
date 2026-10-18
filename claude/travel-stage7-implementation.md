# Travel Stage 7 — Car Rentals: Implementation

**Implemented and validated offline only.** No fixture applied, no live API or Newman run, MongoDB not touched, backend not started, nothing installed.

## Files

| File | Status |
|---|---|
| `travel/constants/carConstants.js` | New (2,657 bytes) |
| `travel/models/travelCar.js` | New (4,977 bytes) |
| `travel/controllers/carController.js` | New (6,644 bytes) |
| `travel/routes/carRoutes.js` | New (423 bytes) |
| `travel/utils/catalogHelpers.js` | New, shared by Stages 3–10 |
| `app.js` | Two added lines for this stage (`require` and `app.use("/api/travel/cars", …)`) |
| `claude/travel-stage7-car-fixture.js` | New fixture script (20,003 bytes) |
| `claude/newman/travel-stage7-collection.postman_collection.json` | New |
| `claude/newman/travel-stage7.postman_environment.json` | New, gitignored, tokens blank |

## Design

- **Unit:** One fictitious vehicle offering in one city, priced per day (self drive, chauffeur) or per trip (airport transfer).
- **Collection:** `travelcars` (model `TravelCar`), with one index. No other collection is read or written.

## Endpoints (public, read-only GET, under `/api/travel/cars`)

| Endpoint | Behaviour |
|---|---|
| `GET /options` | Static: vehicle categories, service types (with price unit), sorts, days 1–30, taxonomy mapping (including SUVs, Luxury Cars, Bike Rentals) |
| `GET /search` | Required `city`, `pickupDate`. Optional `days`, `serviceType`, `vehicleCategory`, `sort` (`priceAsc` by total, `nameAsc`), `limit`, `page`. `totalPrice` = rate × days, or the rate once for a per-trip transfer |
| `GET /:id` | One active offering; optional `days` |

Unsupported, repeated or malformed parameters return 400 before any query. POST, PUT and DELETE return the application's 404 handler.

## Notes

- The pickup date is validated (not in the past) and echoed; there is no date-based fleet availability.
- No deposits, licence checks or drop-off locations.

## Validation (offline, in my sandbox)

- **Newman suite:** 43 requests, 207 assertions, 0 failures; real Newman 6.2.2 against the real `app.js` with an in-memory store. Expected statuses: 26 × 200, 11 × 400, 6 × 404.
- **Exact responses:** every successful response is compared field by field with an expected response computed independently when the suite was built.
- **Untouched proof:** seller products, dashboard figures and the Stage 1 taxonomy are unchanged at the end; no write method was reached.
- **Fixture:** 11 (10 active, 1 inactive; 1 active with 0 catalogue units) rows. Dry run, apply, rerun, conflict, foreign-row, wrong-database, partial and altered-paste cases all behave correctly, with stored values read back from a separate context (the Stage 1 lesson). Every row validates against the real model and matches what Mongoose would store; the model rejects invalid documents.

## Fixture dry run (read-only)

In Compass → `seller_dashboard` → MongoDB shell, type `TRAVEL_S7_FIXTURE_APPLY = false`, press Enter, paste the whole of `claude/travel-stage7-car-fixture.js` and press Enter. Expect `would insert = 11`, `already present = 0`, `conflicts = 0`. Apply only after approval, with `TRAVEL_S7_FIXTURE_APPLY = true`.

## Not implemented, by design

No booking, reservation, ticketing, payment, refund, cancellation, PNR or real-time availability. No external provider. All data is fictitious internal catalogue data, and every catalogue response says `dataSource: "internal-catalog"`. Catalogue counts are used only to filter and are never returned.
