# Travel Stage 3 — Hotels: Implementation

**Implemented and validated offline only.** No fixture applied, no live API or Newman run, MongoDB not touched, backend not started, nothing installed.

## Files

| File | Status |
|---|---|
| `travel/constants/hotelConstants.js` | New (2,577 bytes) |
| `travel/models/travelHotel.js` | New (4,450 bytes) |
| `travel/controllers/hotelController.js` | New (9,519 bytes) |
| `travel/routes/hotelRoutes.js` | New (537 bytes) |
| `travel/utils/catalogHelpers.js` | New, shared by Stages 3–10 |
| `app.js` | Two added lines for this stage (`require` and `app.use("/api/travel/hotels", …)`) |
| `claude/travel-stage3-hotel-fixture.js` | New fixture script (20,894 bytes) |
| `claude/newman/travel-stage3-collection.postman_collection.json` | New |
| `claude/newman/travel-stage3.postman_environment.json` | New, gitignored, tokens blank |

## Design

- **Unit:** One room type at one fictitious property, with a nightly rate per room.
- **Collection:** `travelhotels` (model `TravelHotel`), with one index. No other collection is read or written.

## Endpoints (public, read-only GET, under `/api/travel/hotels`)

| Endpoint | Behaviour |
|---|---|
| `GET /options` | Static: property types, sorts, limits (rooms 1–8, 6 guests per room, 1–30 nights), taxonomy mapping, pricing per room-night |
| `GET /search` | Required `city`, `checkIn`, `checkOut`. Optional `rooms`, `guests`, `propertyType`, `freeCancellation`, `sort` (`priceAsc`, `priceDesc`, `nameAsc`), `limit`, `page`. Matches active room types in the city with catalogue rooms ≥ rooms and capacity per room ≥ guests ÷ rooms. `totalPrice` = effective rate × nights × rooms |
| `GET /trending` | Featured room types (a data flag, not demand-based); optional `city`, `limit` |
| `GET /:id` | One active room type; optional `nights`, `rooms` |

Unsupported, repeated or malformed parameters return 400 before any query. POST, PUT and DELETE return the application's 404 handler.

## Notes

- Dates are used to count nights and must not be in the past (Asia/Kolkata). There is no per-date room availability.
- `freeCancellation` is a display label only; nothing is ever cancelled.
- No reviews or star ratings.

## Validation (offline, in my sandbox)

- **Newman suite:** 57 requests, 279 assertions, 0 failures; real Newman 6.2.2 against the real `app.js` with an in-memory store. Expected statuses: 31 × 200, 20 × 400, 6 × 404.
- **Exact responses:** every successful response is compared field by field with an expected response computed independently when the suite was built.
- **Untouched proof:** seller products, dashboard figures and the Stage 1 taxonomy are unchanged at the end; no write method was reached.
- **Fixture:** 12 (11 active, 1 inactive; 1 active with 0 catalogue rooms) rows. Dry run, apply, rerun, conflict, foreign-row, wrong-database, partial and altered-paste cases all behave correctly, with stored values read back from a separate context (the Stage 1 lesson). Every row validates against the real model and matches what Mongoose would store; the model rejects invalid documents.

## Fixture dry run (read-only)

In Compass → `seller_dashboard` → MongoDB shell, type `TRAVEL_S3_FIXTURE_APPLY = false`, press Enter, paste the whole of `claude/travel-stage3-hotel-fixture.js` and press Enter. Expect `would insert = 12`, `already present = 0`, `conflicts = 0`. Apply only after approval, with `TRAVEL_S3_FIXTURE_APPLY = true`.

## Not implemented, by design

No booking, reservation, ticketing, payment, refund, cancellation, PNR or real-time availability. No external provider. All data is fictitious internal catalogue data, and every catalogue response says `dataSource: "internal-catalog"`. Catalogue counts are used only to filter and are never returned.
