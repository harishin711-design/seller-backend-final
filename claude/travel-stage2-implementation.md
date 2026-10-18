# Travel Stage 2 — Flight Module Implementation

**Implemented and validated offline only.** The fixture has not been applied, no request was sent to your backend, Newman was not run against it, MongoDB was not touched, and nothing was installed in your project. Your backend was not started or restarted.

All flight data is **fictitious internal catalogue data**. It is not live airline schedules, fares or availability. No booking, ticketing, PNR, payment, refund, cancellation, round-trip or multi-city search, or airline integration exists.

## 1. Files

| File | Status | Size |
|---|---|---|
| `travel/constants/flightConstants.js` | New | 5,114 bytes |
| `travel/models/travelFlight.js` | New | 7,800 bytes |
| `travel/controllers/flightController.js` | New | 15,874 bytes |
| `travel/routes/flightRoutes.js` | New | 1,026 bytes |
| `app.js` | Modified — two added lines | 6,203 → 6,323 bytes |
| `claude/travel-stage2-flight-fixture.js` | New — for you to run | 26,030 bytes |
| `claude/newman/travel-stage2-collection.postman_collection.json` | New | 145,226 bytes |
| `claude/newman/travel-stage2.postman_environment.json` | New, gitignored | 1,150 bytes |
| `claude/travel-stage2-changes.diff` | New — full backend diff | 31,563 bytes |
| `claude/travel-stage2-implementation.md` | This document | |

Not modified: every Travel Stage 1 file (taxonomy, listing model, controller, routes), the Stage 1 fixture and Newman assets, and every Electronics, Appliance, Product, Order, Payment, Advertisement or other commerce file. The 77 other backend source files are byte-identical to your folder.

## 2. Implementation summary

**`app.js`** — exactly two added lines:

```js
const travelFlightRoutes = require("./travel/routes/flightRoutes");   // line 28
app.use("/api/travel/flights", travelFlightRoutes);                    // line 135, above the 404 handler
```

**`flightConstants.js`** — cabin classes (`economy`, `business`), scopes, trip types (only `oneWay` supported), sort options, travellers 1–9, defaults, limits, the mapping of the 7 Stage 1 Flights taxonomy entries to filters, and date helpers: real-calendar-date check, add days, and today's date in Asia/Kolkata via Node's built-in `Intl` (no package).

**`travelFlight.js`** — `TravelFlight` → collection `travelflights`. One document per flight, date and cabin. Fields: airline name/code, flight number, origin/destination `{code, city, airportName, country}`, scope, departure/arrival local date and time, duration, stops, cabin, base/discount fare (INR, per traveller), currency, catalogue `seatsAvailable`, status, optional hidden `ownerId`, timestamps. One index: `{status, origin.code, destination.code, departureDate, cabinClass}`.

The model enforces: airports differ; scope agrees with the countries; flight number starts with the airline code; real dates; arrival on the departure date or up to 2 days later; valid times; whole-number duration, stops and seats; discount below base; INR only.

**`flightController.js`** — four read-only handlers. Every parameter is validated before any query; unsupported or repeated parameters are rejected. A flight is built field by field, so `seatsAvailable`, `status`, `ownerId`, `__v` and timestamps can never appear.

**`flightRoutes.js`** — four GETs, no auth, no write routes. `/options`, `/search` and `/cheapest` are registered before `/:id`.

## 3. Endpoints

| Endpoint | Behaviour |
|---|---|
| `GET /api/travel/flights/options` | Static. Classes, scopes, trip types (with `supported`), sorts, travellers 1–9, defaults, taxonomy mapping, `pricing: { currency: "INR", per: "traveller", taxesAndFeesIncluded: false }`, `dateRules: { timeZone: "Asia/Kolkata", pastDatesAllowed: false }`. Ignores parameters |
| `GET /api/travel/flights/search` | Required `from`, `to`, `departureDate`. Optional `travellers` (1–9), `cabinClass`, `tripType` (`oneWay` only), `scope`, `sort` (`priceAsc` default, `departureAsc`, `durationAsc`), `limit` (1–50, default 10), `page`. Matches active fares on the exact route, date and cabin with catalogue seats ≥ travellers. Response: `search` echo, `dataSource: "internal-catalog"`, `flights`, `pagination` |
| `GET /api/travel/flights/cheapest` | Optional `scope`, `cabinClass` (default economy), `limit` (1–20, default 6). Lowest fare per route among active fares departing today or later with ≥ 1 catalogue seat. Response: `dataSource`, `filters`, `routes` |
| `GET /api/travel/flights/:id` | Optional `travellers`. 400 malformed id, 404 missing or inactive. Response: `dataSource`, `flight`. Describes the catalogue entry; does not check seats or date |

Each flight carries `fare: { baseFare, discountFare, effectiveFare, discountPercent, hasDiscount, currency: "INR", per: "traveller" }`. Search and detail add `travellers` and `totalFare` = effective fare × travellers (no taxes, fees or child pricing).

Ordering is deterministic:

| Sort | Order |
|---|---|
| `priceAsc` | Effective fare, departure time, `_id` |
| `departureAsc` | Departure time, effective fare, `_id` |
| `durationAsc` | Duration, effective fare, `_id` |

Round trip and multi city return 400 "… search is not supported yet. Only one-way search (tripType=oneWay) is available". `returnDate`, `adults` and any other parameter return 400 "Unsupported query parameter(s)".

**Past dates:** `departureDate` before today in Asia/Kolkata returns 400. Only the date is compared: a fare departing earlier today is still returned later the same day.

## 4. Offline validation

All runs below happened in my sandbox, never against your backend. The real `app.js` was started with its database connection disabled and every model's methods replaced by an in-memory store. The store's rows came from running **both real fixture scripts** (Stage 1 and Stage 2) through an imitation of the Mongo shell. The real **Newman 6.2.2** command-line tool ran the real collections. This is not MongoDB.

### 4.1 Clean path

| Suite | Requests | Assertions | Failed |
|---|---|---|---|
| Stage 2 (new) | 93 | 479 | 0 |
| Stage 1 (unchanged, as regression on the Stage 2 backend) | 61 | 330 | 0 |

No write method was reached and no collection's content changed.

### 4.2 Scenarios

| Scenario | Stage 2 requests sent | Stops at |
|---|---|---|
| Stage 2 fixture not applied | 8 | S01 (precondition) |
| Stale backend without the flight module | 6 | O01 (404) |
| Fixture only partly present (7 of 14) | 18 | S11 |
| A fixture price altered | 8 | S01 |
| An extra non-fixture fare | 8 | S01 |
| Clock 2027-12-15 23:59 Asia/Kolkata | 93, 0 failures | — |
| Clock 2027-12-16 00:00 Asia/Kolkata (expiry) | 8 | S01 (400 past date), as designed |

Direct checks:

- **Clock at 2027-12-16 10:00 IST:** cheapest flights drop all 15 December fares (BLR-GOI 16th 2900, MAA-DEL 16th 5600, DXB-BOM 20th 14000). A search on the 16th still works; a search on the 15th is rejected.
- **Asia/Kolkata date boundary:** 18:29:59 UTC is still the same date; 18:30:00 UTC is the next date. Year end and 29 Feb 2028 are handled.

### 4.3 Injected defects (17, all caught)

| Defect | Caught at |
|---|---|
| `/:id` registered before `/search` | O01 |
| `seatsAvailable` leaks into responses | S01 |
| Travellers not checked against seats | S01 |
| Inactive fares searchable | S01 |
| `durationAsc` tie-break missing | P02 |
| `priceAsc` tie-break missing | S01 |
| Past dates accepted | X12 |
| Round trip treated as one way | X19 |
| Unknown parameters ignored | D12 |
| Airport codes not uppercased | S02 |
| `totalFare` uses the base fare | S01 |
| Cheapest includes inactive fares | C01 |
| Cheapest picks the later of equal fares | C01 |
| Detail serves inactive fares | D07 |
| Search limit above 50 accepted | X26 |
| Options marks round trip supported | O01 |
| A POST write route added | X35 |

### 4.4 Fixture tests

Stored values were returned from a separate JavaScript context, as the Compass shell does — the Stage 1 revision-1 lesson.

| Scenario | Result | Writes |
|---|---|---|
| No flag, or flag set to the string `"true"` | Dry run, would insert 14 | 0 |
| Apply | 14 inserted, RESULT OK; 13 active, 1 inactive; 11 economy, 2 business; 3 discounted; 1 zero-seat | 14 |
| Paste again without the flag | Dry run, 14 present | 0 |
| Second apply | 0 inserted, RESULT OK | 0 |
| 5 rows already present | Inserts the missing 9 | 9 |
| Stored date 1 ms off / `origin.city` differs / extra nested field / seat count differs | Stops, shows stored and expected values | 0 |
| Non-fixture document present | Stops | 0 |
| Wrong database | Stops | 0 |

All 19 existing collections, including Stage 1's `travellistings`, were unchanged in every case. All 14 rows validate against the real `TravelFlight` model and match what Mongoose itself would store. The model rejected all 15 invalid documents tried, including same airports, wrong scope, discount ≥ base, flight number not matching the airline, arrival outside 0–2 days, impossible date, `24:00`, negative or fractional seats, `first`, `USD`, lowercase airport, 3 stops and zero duration.

### 4.5 Static checks on the collection

| Check | Result |
|---|---|
| Collection and environment parse | Yes |
| Requests / unique names / test scripts / pre-request scripts | 93 / 93 / 93 / 1 |
| Syntax errors, structure problems | 0, 0 |
| Variables missing or never set | None |
| Environment | 9 keys; only the seller login values non-blank (copied file-to-file from the Stage 1 environment) |
| Credential, JWT, `Bearer` or `Authorization` literal | None |
| Hardcoded ids | 14 fixture ids, 1 deliberately unknown id, 2 Stage 1 card ids (to prove those cards are unchanged) |

## 5. Newman collection counts

| Folder | Requests | Assertions |
|---|---|---|
| 0 Baselines (existing modules and Travel Stage 1) | 5 | 17 |
| 1 Flight search options | 2 | 9 |
| 2 Search — matching | 17 | 145 |
| 3 Search — order and paging | 6 | 48 |
| 4 Flight detail | 12 | 49 |
| 5 Cheapest flights | 7 | 45 |
| 6 Invalid requests and absent write routes | 39 | 151 |
| 7 Untouched proof | 5 | 15 |
| **Total** | **93** | **479** |

- 93 test scripts, 1 pre-request script.
- Methods: 88 GET, 3 POST (1 seller login, 2 write attempts that must get 404), 1 PUT and 1 DELETE (must get 404).
- Expected statuses on success: 48 × 200, 38 × 400, 7 × 404.
- The suite changes no data and can be rerun until 2027-12-15 (Asia/Kolkata).

## 6. Database safety

| Item | Effect |
|---|---|
| Backend restart with the new code | Mongoose creates the empty `travelflights` collection and its one index |
| Fixture apply | +14 documents in `travelflights`; nothing else |
| Stage 2 Newman run | No change |
| Any existing collection (19) | Never written by any Stage 2 code path or by the fixture |
| Route table | 103 → 107 entries; the only difference is the four new flight GETs, after every existing route and before the 404 handler |
| Phase 22 final E2E flow re-simulated on the new tree | 31 requests, 128 assertions, 0 failures |

## 7. Fixture: dry run, then apply

**Dry run (read-only):**

1. Compass → `seller_dashboard` → "Open MongoDB shell".
2. Paste the whole of `claude/travel-stage2-flight-fixture.js` and press Enter.
3. Expect `[DRY RUN - read only]`, `Fixture rows: 14 (self-check ok)`, `would insert = 14`, `already present = 0`, `conflicts = 0`, `other documents in travelflights = 0`, `DRY RUN complete. Nothing was written.`

**Apply — not to be done until you authorize it:**

1. Type `TRAVEL_S2_FIXTURE_APPLY = true` and press Enter.
2. Paste the whole file again and press Enter.
3. Expect `inserted this run = 14`, then `travelflights: total = 14, active = 13, inactive = 1, active economy = 11, active business = 2, active discounted = 3, active zero-seat = 1`, every existing count unchanged, and `RESULT: OK`.

## 8. Live testing — not to be done until you authorize it

1. Stop the backend, then start it again in a dedicated window with nothing piped (`node app.js` or `npm start`). Confirm one process is listening on port 5000.
2. Apply the fixture (section 7), if not already done. Order relative to the restart does not matter.
3. Stage 2 suite, from the repository root:

   ```
   npx newman run claude/newman/travel-stage2-collection.postman_collection.json -e claude/newman/travel-stage2.postman_environment.json --bail --reporters cli,json --reporter-json-export claude/newman/travel-stage2-report.json
   ```

   Expected: 93 requests, 479 assertions, 0 failures.
4. Stage 1 regression, unchanged:

   ```
   npx newman run claude/newman/travel-stage1-collection.postman_collection.json -e claude/newman/travel-stage1.postman_environment.json --bail --reporters cli,json --reporter-json-export claude/newman/travel-stage1-regression-report.json
   ```

   Expected: 61 requests, 330 assertions, 0 failures.

Do not add `--export-environment`. Both report names match the existing `.gitignore` rule; they contain the seller token.

## 9. Blockers and risks

1. **Fixture expiry.** Past departure dates are rejected, so from **2027-12-16 (Asia/Kolkata)** the Stage 2 suite fails at S01 by design. Refreshing the dates needs a separately approved step; the fixture never changes existing rows.
2. **Date-only past check.** A fare departing earlier today is still searchable later the same day.
3. **Offline only.** The fixture was tested against an imitation of the Mongo shell and the API against an in-memory store. Real MongoDB aggregation (`$facet`, `$group`/`$first` after `$sort`, `$replaceRoot`) has not run yet; the dry run and the live suite are the real checks.
4. **Strict dashboard comparison.** As in Stage 1, any order, product or view change by someone else during the run fails Z05.
5. **Fictitious airline codes** D7/D8/D9 may coincide with real designators; names are clearly "Demo …".
6. **Fixture removal** later needs a separately approved step; the fixture is insert-only.
7. **Stage 1 flight cards** remain unlinked from flight search, as approved.
