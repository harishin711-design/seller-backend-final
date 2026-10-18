# Travel Stage 10 — Travel Insurance (indicative demo plans): Implementation

**Implemented and validated offline only.** No fixture applied, no live API or Newman run, MongoDB not touched, backend not started, nothing installed.

## Files

| File | Status |
|---|---|
| `travel/constants/insuranceConstants.js` | New (2,376 bytes) |
| `travel/models/travelInsurancePlan.js` | New (4,071 bytes) |
| `travel/controllers/insuranceController.js` | New (7,650 bytes) |
| `travel/routes/insuranceRoutes.js` | New (538 bytes) |
| `travel/utils/catalogHelpers.js` | New, shared by Stages 3–10 |
| `app.js` | Two added lines for this stage (`require` and `app.use("/api/travel/insurance", …)`) |
| `claude/travel-stage10-insurance-fixture.js` | New fixture script (18,742 bytes) |
| `claude/newman/travel-stage10-collection.postman_collection.json` | New |
| `claude/newman/travel-stage10.postman_environment.json` | New, gitignored, tokens blank |

## Design

- **Unit:** One fictitious demo plan with an indicative premium per traveller per day.
- **Collection:** `travelinsuranceplans` (model `TravelInsurancePlan`), with one index. No other collection is read or written.

## Endpoints (public, read-only GET, under `/api/travel/insurance`)

| Endpoint | Behaviour |
|---|---|
| `GET /options` | Static: scopes, plan types, sorts, travellers 1–9, trip days 1–365, taxonomy mapping, disclaimer, `policyIssued: false` |
| `GET /search` | Required `scope`, `startDate`, `endDate`. Optional `travellers`, `planType`, `sort` (`priceAsc`, `sumInsuredDesc`), `limit`, `page`. Plans whose trip-day range and traveller limit fit. `indicativeTotal` = effective premium × travellers × trip days |
| `GET /:id` | One active plan; optional `travellers`, `tripDays` |

Unsupported, repeated or malformed parameters return 400 before any query. POST, PUT and DELETE return the application's 404 handler.

## Notes

- Every response carries the disclaimer: not an insurance quote or offer; no policy is sold or issued.
- Figma's destination field is represented by `scope` only; no country-specific rules.
- No traveller ages, medical questions, purchase or claims.

## Validation (offline, in my sandbox)

- **Newman suite:** 41 requests, 192 assertions, 0 failures; real Newman 6.2.2 against the real `app.js` with an in-memory store. Expected statuses: 23 × 200, 12 × 400, 6 × 404.
- **Exact responses:** every successful response is compared field by field with an expected response computed independently when the suite was built.
- **Untouched proof:** seller products, dashboard figures and the Stage 1 taxonomy are unchanged at the end; no write method was reached.
- **Fixture:** 8 (7 active, 1 inactive) rows. Dry run, apply, rerun, conflict, foreign-row, wrong-database, partial and altered-paste cases all behave correctly, with stored values read back from a separate context (the Stage 1 lesson). Every row validates against the real model and matches what Mongoose would store; the model rejects invalid documents.

## Fixture dry run (read-only)

In Compass → `seller_dashboard` → MongoDB shell, type `TRAVEL_S10_FIXTURE_APPLY = false`, press Enter, paste the whole of `claude/travel-stage10-insurance-fixture.js` and press Enter. Expect `would insert = 8`, `already present = 0`, `conflicts = 0`. Apply only after approval, with `TRAVEL_S10_FIXTURE_APPLY = true`.

## Not implemented, by design

No booking, reservation, ticketing, payment, refund, cancellation, PNR or real-time availability. No external provider. All data is fictitious internal catalogue data, and every catalogue response says `dataSource: "internal-catalog"`. Catalogue counts are used only to filter and are never returned.
