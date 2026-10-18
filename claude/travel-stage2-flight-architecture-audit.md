# Travel Stage 2 — Flight Module: Architecture and Compatibility Audit

**Read-only audit and plan. Nothing was changed.** No source file, MongoDB record, fixture, Postman or Newman asset was created or modified, and no API or Newman run was made. This document is the only file written.

**Basis**

- Re-read from your folder for this audit: `app.js`, all four `travel/` files, both auth middlewares, `.gitignore`, and the revision-2 Stage 1 fixture. All are byte-identical to the validated Stage 1 versions (`app.js` 6,203 bytes; `travel/*` unchanged since Stage 1 was saved).
- Stage 1 documentation: `claude/travel-stage1-preparation-audit.md`, `claude/travel-stage1-implementation.md`, and the Stage 1 Newman collection (to see exactly which behaviour it pins down).
- Stage 1 status as you reported it: live-validated, 61 requests, 330 assertions, 0 failures.
- The Flight Figma screens were not available to me. Figma requirements below are taken from your request and the earlier Travel landing description.
- The database was not queried.

**Verdict: GO for a Stage 2 one-way flight search over an internal, fictitious flight catalogue, in a new collection, behind a new router. NO-GO for anything that implies live airline availability, booking or payment.**

---

## 1. What exists today

| Component | File | What it does |
|---|---|---|
| Taxonomy | `travel/constants/travelTaxonomy.js` | 9 frozen groups, 51 entries. The Flights group lists Domestic Flights, International Flights, One Way, Round Trip, Multi City, Business Class, Economy Class. Items are `{ key, label }` only |
| Listing model | `travel/models/travelListing.js` | `TravelListing` → collection `travellistings`. Landing cards: vertical, title, provider, base/discount price, `priceUnit`, featured, status. **No route, date, class or seat fields** |
| Controller | `travel/controllers/travelController.js` | Taxonomy; landing feed (6 allowed parameters, unknown parameters → 400); listing detail |
| Routes | `travel/routes/travelRoutes.js` | 3 public GETs under `/api/travel` |
| Mount | `app.js` lines 27 and 133 | `app.use("/api/travel", travelRoutes)` above the 404 handler |
| Data | `travellistings` | 15 fixture rows. 3 are flights: `…a01` "Chennai to Delhi Flight", `…a02` "Mumbai to Dubai Flight" (active), `…a0f` (inactive). They are landing cards only; the route is just text in the title |
| Auth conventions | `seller/middleware/authMiddleware.js`, `user/middleware/userAuthMiddleware.js` | Typed JWTs (`type: "seller"` / `"user"`). Stage 1 travel routes use neither, and Stage 2 public search would not need them either |

### What the Stage 1 Newman suite pins down

This decides where flight data can safely go. The live suite asserts, among other things:

| Assertion in the Stage 1 suite | Consequence for Stage 2 |
|---|---|
| L01: feed `total` is exactly 14 | Adding any active document to `travellistings` breaks it |
| L03: `vertical=flights` returns exactly the 2 fixture flights | Adding flight documents to `travellistings` breaks it |
| Every listing has exactly 16 public fields | Adding a `flight` block to feed or detail responses breaks it |
| T01: every taxonomy item has exactly `key` and `label` | Adding a `filter` property to taxonomy items breaks it |
| X19: `GET /api/travel` → 404 | Unaffected by new sub-paths |

**So Stage 2 must not add documents or response fields to `travellistings`, and must not change the taxonomy file.** This is a change from the Stage 1 preparation document, which suggested Stage 2 could extend `TravelListing` (for example with a Mongoose discriminator). Technically that still works, but it would break the live Stage 1 suite as a regression check. The cleaner design is below.

---

## 2. Reuse of Stage 1 components

| Component | Reused how | Modified? |
|---|---|---|
| `travelTaxonomy.js` | Read-only: the 7 Flights entries are the categories Stage 2 maps to search filters (section 5). Item keys (`domestic-flights`, `business-class`, …) are stable identifiers for that mapping | **No** |
| `TravelListing` model and `travellistings` | Untouched. Stage 1 flight cards stay as landing content, separate from searchable inventory | **No** |
| `travelController.js` | Untouched. Its conventions are copied: validate before querying, strict unknown-parameter rejection, single-value parameters, field-by-field public shape, `{ success, message, data }`, 400/404 messages | **No** |
| `travelRoutes.js` | Untouched. Flights get their own router | **No** |
| `shared/utils/slugify.js` | Available if needed; not required | No |
| Auth middlewares | Not used: flight search is public, like Stage 1 | No |
| Fixture safety pattern | Copied into a new Stage 2 fixture, **including the revision-2 date comparison fix** | No (Stage 1 fixture untouched) |
| Offline harness and Newman pattern | Reused for Stage 2 validation | n/a |

The only existing file that would change is `app.js`: two added lines, which need your explicit approval (section 11).

---

## 3. Architecture

**Recommendation: a new, separate `TravelFlight` collection for searchable flight inventory, served by a new flight router. `travellistings` stays as landing content.**

| Option | Stage 1 regression | Complexity | Verdict |
|---|---|---|---|
| A. Add flight fields or a discriminator to `TravelListing` | Breaks L01, L03 and field-set assertions as soon as flight inventory exists | Low | Not recommended |
| B. Separate `travelflights` collection + `/api/travel/flights` router | None: Stage 1 data, responses and suite are untouched | Low–medium | **Recommended** |
| C. Store flights in `Product` | Mixes travel into commerce, dashboards and checkout | High risk | Rejected (already ruled out in the compatibility audit) |

### Unit of inventory: one document per flight, per date, per cabin class

Each `TravelFlight` document is one fictitious flight number on one departure date in one cabin, with one per-traveller fare. For example, "Demo Air D7 101, MAA → DEL, 2027-03-15, Economy, ₹5,500".

- **Why not one document per flight with embedded per-cabin fares:** searching by class, sorting by price and paging are all simpler when each result is one document and one price. The Figma search takes a single class, so each result row is a single-class fare anyway.
- **Cost:** a flight sold in both cabins is two documents sharing flight number, route and times. The fixture and validation keep them consistent.

### Proposed new files (none created yet)

| File | Purpose |
|---|---|
| `travel/constants/flightConstants.js` | Cabin classes, scopes, trip types (with supported flag), sort options, traveller limits, and the taxonomy-key → filter mapping |
| `travel/models/travelFlight.js` | `TravelFlight` model → collection `travelflights` |
| `travel/controllers/flightController.js` | Search, detail, cheapest flights, search options |
| `travel/routes/flightRoutes.js` | Public GET routes only |
| `app.js` | Two added lines (section 11) |
| `claude/travel-stage2-flight-fixture.js` | Insert-only fixture for you to run |
| `claude/newman/travel-stage2-…` | Newman collection and gitignored environment |

---

## 4. Flight data fields and validation

### 4.1 `TravelFlight` schema

| Field | Type and rule | Source |
|---|---|---|
| `airlineName` | String, required, trimmed, 1–80 characters. Fixture values fictitious (`Demo Air`) | Figma flight card (inferred) |
| `airlineCode` | String, required, exactly 2 uppercase letters or digits | Inferred |
| `flightNumber` | String, required, `^[A-Z0-9]{2} ?[0-9]{1,4}$`, must start with `airlineCode` | Inferred |
| `origin` | Sub-document `{ code, city, airportName, country }` | Figma "From" |
| `destination` | Same shape | Figma "To" |
| `origin.code`, `destination.code` | Required, exactly 3 uppercase letters (IATA airport code). Codes must differ | Figma From/To |
| `…city`, `…airportName` | Required, trimmed, 1–80 characters | Figma From/To display |
| `…country` | Required, 2 uppercase letters (ISO country code) | Inferred; drives domestic/international |
| `scope` | `domestic` or `international`. Must equal `domestic` exactly when the two countries are equal (validated, so it can never disagree) | Figma categories |
| `departureDate` | String `YYYY-MM-DD`, a real calendar date, **local to the origin airport** | Figma "Departure Date" |
| `departureTime` | String `HH:mm`, 00:00–23:59, origin local time | Inferred (results list) |
| `arrivalDate` | String `YYYY-MM-DD`, equal to `departureDate` or up to 2 days later | Inferred |
| `arrivalTime` | String `HH:mm`, destination local time | Inferred |
| `durationMinutes` | Whole number 1–2,880 | Inferred (results list) |
| `stops` | Whole number 0–2, default 0 | Inferred (common on cards); display only in Stage 2 |
| `cabinClass` | `economy` or `business` (only the two classes in Figma) | Figma "Class" |
| `baseFare` | Number > 0, **per traveller**, INR | Figma fares |
| `discountFare` | `null`, or > 0 and < `baseFare` | Figma offers |
| `currency` | `INR` only | Same rule as Stage 1 |
| `seatsAvailable` | Whole number ≥ 0. **Catalogue seat count, not live inventory**; never changed by any Stage 2 endpoint | Inferred; needed for the travellers filter |
| `status` | `active` or `inactive`, default `active` | Same as Stage 1 |
| `ownerId` | Optional seller reference, default `null`, never public | Same reservation as Stage 1 |
| `createdAt`, `updatedAt` | Timestamps | |

One index on the new collection: `{ status: 1, "origin.code": 1, "destination.code": 1, departureDate: 1, cabinClass: 1 }`.

### 4.2 Why dates are stored as local date and time strings

Flight search is by the calendar date at the origin airport. Storing UTC instants would need time-zone data per airport to answer "flights on 15 March from Chennai", and gets the wrong day near midnight. Storing the origin-local `departureDate` string makes the search an exact, deterministic match with no time-zone library.

**Trade-off:** arrival is display data. The backend cannot check that `arrivalTime` is consistent with `durationMinutes` across time zones (for example Mumbai to Dubai), so it only checks that the arrival date is the departure date or up to 2 days later. Fixture rows will be internally consistent.

### 4.3 Explicitly not in the schema

PNR, booking reference, passenger names, seat map, fare rules, baggage, refundability, aircraft type, terminal, layover airports, child or infant fares, taxes and fees, airline logos, live status. Each is a later product decision.

---

## 5. Taxonomy categories mapped to search

The taxonomy file stays unchanged; the mapping lives in `flightConstants.js` and is published by the options endpoint (6.4).

| Taxonomy item key | Label | Stage 2 meaning |
|---|---|---|
| `domestic-flights` | Domestic Flights | `scope=domestic` |
| `international-flights` | International Flights | `scope=international` |
| `one-way` | One Way | `tripType=oneWay` (supported) |
| `round-trip` | Round Trip | `tripType=roundTrip`: **recognised, rejected with 400** "not supported yet" |
| `multi-city` | Multi City | `tripType=multiCity`: **recognised, rejected with 400** |
| `business-class` | Business Class | `cabinClass=business` |
| `economy-class` | Economy Class | `cabinClass=economy` |

---

## 6. Endpoint contracts

All are public, read-only GETs mounted at `/api/travel/flights`, with the `{ success, message, data }` shape. No token is required; any token is ignored.

### 6.1 `GET /api/travel/flights/search` — one-way search

| Parameter | Required | Rule | Default |
|---|---|---|---|
| `from` | Yes | 3 letters; uppercased before use | — |
| `to` | Yes | 3 letters; uppercased; must differ from `from` | — |
| `departureDate` | Yes | `YYYY-MM-DD`, a real calendar date, not before today (section 7.1) | — |
| `travellers` | No | Whole number 1–9 | 1 |
| `cabinClass` | No | `economy` or `business` | `economy` |
| `tripType` | No | Only `oneWay`; `roundTrip` / `multiCity` → 400 "not supported yet"; anything else → 400 | `oneWay` |
| `scope` | No | `domestic` or `international` (a consistency filter for the category links) | not applied |
| `sort` | No | `priceAsc`, `departureAsc`, `durationAsc` | `priceAsc` |
| `limit` | No | Whole number 1–50 | 10 |
| `page` | No | Whole number ≥ 1 | 1 |
| anything else (for example `returnDate`, `adults`) | — | **400**, naming the unsupported parameter | — |

What is matched: `status: "active"`, `origin.code = from`, `destination.code = to`, `departureDate` exactly, `cabinClass`, `seatsAvailable ≥ travellers`, plus `scope` if given.

Order:

| `sort` | Order |
|---|---|
| `priceAsc` | Effective fare ascending, then departure time ascending, then `_id` |
| `departureAsc` | Departure time ascending, then effective fare, then `_id` |
| `durationAsc` | Duration ascending, then effective fare, then `_id` |

Every order ends in `_id`, so ties are deterministic. "Effective fare" is computed in the query (`discountFare` if set, else `baseFare`), not stored.

Response:

```json
{
  "success": true,
  "message": "Flights fetched successfully",
  "data": {
    "search": { "from": "MAA", "to": "DEL", "departureDate": "2027-03-15", "travellers": 2,
                "cabinClass": "economy", "tripType": "oneWay", "scope": null, "sort": "priceAsc" },
    "dataSource": "internal-catalog",
    "flights": [
      {
        "_id": "…",
        "airlineName": "Demo Air", "airlineCode": "D7", "flightNumber": "D7 101",
        "origin": { "code": "MAA", "city": "Chennai", "airportName": "…", "country": "IN" },
        "destination": { "code": "DEL", "city": "Delhi", "airportName": "…", "country": "IN" },
        "scope": "domestic",
        "departureDate": "2027-03-15", "departureTime": "06:00",
        "arrivalDate": "2027-03-15", "arrivalTime": "08:50",
        "durationMinutes": 170, "stops": 0,
        "cabinClass": "economy",
        "fare": { "baseFare": 5500, "discountFare": 4950, "effectiveFare": 4950,
                  "discountPercent": 10, "hasDiscount": true, "currency": "INR", "per": "traveller" },
        "travellers": 2,
        "totalFare": 9900
      }
    ],
    "pagination": { "page": 1, "limit": 10, "total": 3, "totalPages": 1 }
  }
}
```

- `totalFare` = `effectiveFare × travellers`. No taxes, fees or child pricing.
- `seatsAvailable`, `status`, `ownerId`, `__v` and timestamps are **not** returned. Seat counts are catalogue data and showing them would look like live availability.
- `dataSource: "internal-catalog"` tells the frontend this is demo catalogue data.
- No match is `200` with `flights: []`. An unknown airport code is not an error, because there is no airport registry.

### 6.2 `GET /api/travel/flights/:id` — one fare

| Case | Result |
|---|---|
| Malformed id | 400 `Invalid flight id` |
| Missing or inactive | 404 `Flight not found` |
| Active | 200 — same flight shape as a search row |
| Optional `travellers` (1–9) | Sets `travellers` and `totalFare`; any other parameter → 400 |

The detail does **not** check `seatsAvailable` or the departure date. It describes the catalogue entry, not whether it can be booked.

### 6.3 `GET /api/travel/flights/cheapest` — "Cheapest Flights" landing section

| Parameter | Rule | Default |
|---|---|---|
| `scope` | `domestic` / `international` | all |
| `cabinClass` | `economy` / `business` | `economy` |
| `limit` | Whole number 1–20 | 6 |
| anything else | 400 | |

Returns, for each route (`from` → `to`), the single lowest effective fare among active departures in that cabin that are not in the past and have at least one catalogue seat. Ties go to the earlier date and time, then `_id`. Routes are ordered by that fare, then route codes. Each entry has the route, cities, scope, cheapest `departureDate`, airline, flight number, and the fare block, so the card can link straight to a search.

"Cheapest" is computed from catalogue fares. It is not a market comparison.

### 6.4 `GET /api/travel/flights/options` — search form metadata (recommended, optional)

Static, no database. Returns cabin classes, scopes, trip types (`oneWay` supported; `roundTrip` and `multiCity` listed with `supported: false`), sort options, the traveller range 1–9, and the taxonomy-key → filter mapping from section 5. This lets the frontend build the form and category links without adding fields to the Stage 1 taxonomy.

### 6.5 Landing sections

| Figma section | Stage 2 backend |
|---|---|
| Search form (From, To, Departure Date, Travellers, Class) | 6.1, with 6.4 for options |
| Flight categories | 6.4 mapping + 6.1 parameters |
| Cheapest Flights | 6.3 |
| Popular Destinations | **Recommended: frontend-static in Stage 2.** No demand data exists, so "popular" cannot be computed honestly. A derived "destinations from ₹X" endpoint is possible later if approved (Q9) |
| Promotional offers | Frontend-static (same rule as the Stage 1 banner) |
| Flight benefits | Frontend-static content |
| Existing Stage 1 flight cards | Unchanged; still served by `/api/travel/listings?vertical=flights` |

### 6.6 Write routes

None. POST, PUT and DELETE on any flight path fall through to the existing 404 handler.

---

## 7. Dates, routes, travellers, classes and pricing

### 7.1 Departure dates

| Aspect | Rule |
|---|---|
| Format | `YYYY-MM-DD` only; must be a real date (`2027-02-30` → 400) |
| Matching | Exact match on the origin-local date string |
| Past dates | **Recommended: reject dates before today with 400.** "Today" needs a fixed definition: recommended the **Asia/Kolkata calendar date**, computed with Node's built-in `Intl` support (no package) |
| Far future | No upper limit in Stage 2 (open question Q4) |
| Cheapest Flights | Considers only departures on or after today, by the same definition |

**Consequence for testing:** with past-date rejection, the fixtures' dates eventually become past and the suite starts failing. The recommended fixture dates are in **December 2027**, which keeps the suite valid for about 14 months. The expiry date will be printed by the fixture script and stated in the suite. The alternative, not rejecting past dates, is simpler and never expires, but lets the frontend show flights "departing" yesterday (Q3).

### 7.2 Routes

Exact IATA code match, uppercased. There is no city search ("Chennai" is not accepted as `from`), no nearby airports and no airport list beyond what the options and cheapest endpoints show. An optional airport list endpoint, derived from active flights, can be added if the From/To fields need suggestions (Q8).

### 7.3 Travellers

A single total count, 1–9. A flight is returned only if its catalogue `seatsAvailable` ≥ travellers. Price is per traveller × count.

Not specified in Figma and **not implemented**: adult/child/infant split, child or infant fares, and the 9-traveller cap's business rule (9 is the common airline maximum, but it is still an assumption — Q5).

### 7.4 Cabin classes

Two classes, matching Figma: `economy` (default) and `business`. Premium economy and first class are not listed in Figma and are not accepted.

### 7.5 Pricing

| Item | Rule |
|---|---|
| Unit | Per traveller, INR, including for international routes (Q6) |
| Discount | `discountFare` < `baseFare`; `discountPercent` is a rounded whole number, as in Stage 1 |
| Total | `effectiveFare × travellers` |
| Not included | Taxes, airport fees, convenience fees, currency conversion, dynamic pricing |
| Stability | Fares never change between requests; there is no pricing engine |

---

## 8. Catalogue search versus real-time airline availability

| | Stage 2 internal catalogue | Real airline availability |
|---|---|---|
| Source | Fictitious rows stored in `travelflights` | Airline or GDS systems (Amadeus, Sabre, NDC, …) |
| Schedules | Whatever the fixture contains | Real timetables |
| Fares | Fixed numbers | Live, changing fares with fare rules |
| Seats | A catalogue number, never decremented | Live inventory, held during booking |
| Booking / ticketing / PNR | **None** | Required |
| Payment / refunds | **None** | Required |
| Integration | None (no HTTP client in `package.json`) | Contracts, credentials, certification |

The repository still contains no external travel provider integration (confirmed in the compatibility audit; `package.json` unchanged). The Stage 2 API will say so in every search response (`dataSource: "internal-catalog"`) and the fixture will use fictitious airline names. Nothing in Stage 2 should be presented as "live", "available now" or "seats left".

---

## 9. One-way now, round trip and multi-city later

| Design choice now | Why it keeps later options open |
|---|---|
| A search is one leg: `from`, `to`, `departureDate` | A round trip is two one-way legs (outbound and return); multi-city is a list of legs. Both can reuse the same per-leg query |
| `tripType` exists and defaults to `oneWay`; `roundTrip` / `multiCity` return a clear 400 | Supporting them later is additive: new accepted values, not a changed contract |
| `returnDate` and leg arrays are rejected as unsupported parameters | Callers cannot believe they got a round trip |
| The response echoes `search` and returns a flat `flights` list | A later round-trip response can add `outbound` and `return` lists alongside, or use a new endpoint, without changing one-way responses |
| No itinerary, booking, hold or passenger model | Those belong to a later booking stage |

---

## 10. Fixture strategy

A new script, `claude/travel-stage2-flight-fixture.js`, with every Stage 1 protection:

- dry run by default
- an explicit apply flag (`TRAVEL_S2_FIXTURE_APPLY`) that resets itself
- a guard on the database name `seller_dashboard`
- insert-only: one upsert of the form `$setOnInsert` per row, on fixed ids
- writes only to `travelflights`; never touches `travellistings` or any other collection
- before/after counts of all 19 existing collections (the 18 from Stage 1 plus `travellistings`)
- exact-content conflict detection using the **revision-2 cross-context date comparison**
- self-check of every row against the schema rules, including scope/country agreement and flight-number/airline agreement

### Proposed rows (for approval; 14 documents)

Fictitious airlines, real airport codes, all dates in December 2027. Fixed ids `66f0b0000000000000000b01` … `b0e`.

| # | Flight | Route | Date | Dep–Arr | Min | Class | Base | Discount | Seats | Status | Tests |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | D7 101 Demo Air | MAA→DEL | 2027-12-15 | 06:00–08:50 | 170 | economy | 5500 | 4950 | 40 | active | Cheapest on route |
| 2 | D8 205 Demo Jet | MAA→DEL | 2027-12-15 | 09:30–12:30 | 180 | economy | 5200 | — | 25 | active | Price sort |
| 3 | D7 109 Demo Air | MAA→DEL | 2027-12-15 | 18:15–21:00 | 165 | economy | 6000 | — | 1 | active | Excluded when travellers ≥ 2; shortest duration |
| 4 | D9 330 Demo Sky | MAA→DEL | 2027-12-15 | 13:00–16:00 | 180 | economy | 4950 | — | 30 | active | Same effective fare as #1 (tie-break by time) |
| 5 | D7 101 Demo Air | MAA→DEL | 2027-12-15 | 06:00–08:50 | 170 | business | 18000 | 16200 | 8 | active | Business class |
| 6 | D7 101 Demo Air | MAA→DEL | 2027-12-16 | 06:00–08:50 | 170 | economy | 5600 | — | 40 | active | Date isolation |
| 7 | D7 102 Demo Air | DEL→MAA | 2027-12-15 | 10:00–12:50 | 170 | economy | 5400 | — | 40 | active | Direction isolation |
| 8 | D8 701 Demo Jet | BOM→DXB | 2027-12-15 | 08:00–10:15 | 195 | economy | 15000 | 13500 | 20 | active | International |
| 9 | D8 701 Demo Jet | BOM→DXB | 2027-12-15 | 08:00–10:15 | 195 | business | 42000 | — | 6 | active | International business |
| 10 | D9 450 Demo Sky | BLR→GOI | 2027-12-15 | 07:30–08:45 | 75 | economy | 3200 | — | 50 | active | Second domestic route |
| 11 | D7 115 Demo Air | MAA→DEL | 2027-12-15 | 05:00–07:50 | 170 | economy | 3000 | 2500 | 40 | **inactive** | Cheapest of all, must never appear |
| 12 | D8 209 Demo Jet | MAA→DEL | 2027-12-15 | 21:00–23:59 | 179 | economy | 7000 | — | 0 | active | Zero seats: never returned |
| 13 | D9 455 Demo Sky | BLR→GOI | 2027-12-16 | 07:30–08:45 | 75 | economy | 2900 | — | 50 | active | Cheapest on route is a later date |
| 14 | D8 702 Demo Jet | DXB→BOM | 2027-12-20 | 12:00–16:30 | 180 | economy | 14000 | — | 20 | active | Return direction, different date |

Expected results this gives, among others:

| Query | Expected |
|---|---|
| MAA→DEL, 2027-12-15, economy, 1 traveller, `priceAsc` | 4 results: #1 (effective 4950, 06:00), #4 (4950, 13:00 — same fare, so ordered by departure time), #2 (5200), #3 (6000). Inactive #11 and zero-seat #12 excluded |
| Same with 2 travellers | #1, #4, #2 (#3 has 1 seat). `totalFare` doubles |
| Same, business | #5 only |
| MAA→DEL, 2027-12-16 | #6 only |
| DEL→MAA, 2027-12-15 | #7 only |
| `scope=international` on MAA→DEL | Empty |
| Cheapest, economy | 5 routes in fare order: BLR→GOI 2900 (#13, on the 16th), MAA→DEL 4950 (#1, earlier than the equal-fare #4), DEL→MAA 5400 (#7), BOM→DXB 13500 (#8), DXB→BOM 14000 (#14). Inactive #11 and zero-seat #12 never count |

The final rows and expected values would be recalculated and checked offline before hand-over.

---

## 11. `app.js` change (needs approval; not made)

```js
const travelFlightRoutes = require("./travel/routes/flightRoutes");   // after the travelRoutes require
app.use("/api/travel/flights", travelFlightRoutes);                    // after the /api/travel mount, above the 404 handler
```

Collision check:

| Check | Result |
|---|---|
| Existing routes under `/api/travel/flights` | None. Stage 1 serves only `/taxonomy`, `/listings`, `/listings/:id` |
| Can Stage 1's router capture `/api/travel/flights/...`? | No. Its paths are literal `/taxonomy` and `/listings…`; a non-matching request passes on to the next mount |
| Inside the new router | `/search`, `/cheapest` and `/options` must be registered **before** `/:id`, or `:id` would capture them (Express matches in order) |
| Model / collection | `TravelFlight` / `travelflights` collide with none of the 19 existing models |

---

## 12. Validation matrix

| # | Request | Expected |
|---|---|---|
| 1 | Search with no parameters | 400 — `from`, `to` and `departureDate` are required |
| 2 | Missing `to` | 400 |
| 3 | `from=MA` / `from=MAAX` / `from=M1A` | 400 — 3 letters |
| 4 | `from=maa` | Accepted, treated as `MAA`; echoed uppercase |
| 5 | `from=MAA&to=MAA` | 400 — must differ |
| 6 | `departureDate=15-12-2027` / `2027-12-1` / `2027-02-30` | 400 — format / real date |
| 7 | `departureDate` before today | 400 (if Q3 approved) |
| 8 | `travellers=0` / `10` / `1.5` / `two` | 400 — whole number 1–9 |
| 9 | `cabinClass=first` / `premium` | 400 |
| 10 | `tripType=roundTrip` / `multiCity` | 400 — not supported yet |
| 11 | `tripType=return` | 400 — unknown |
| 12 | `returnDate=…` | 400 — unsupported parameter |
| 13 | `adults=2` / any unknown parameter | 400 — unsupported parameter |
| 14 | `scope=regional` | 400 |
| 15 | `sort=priceDesc` | 400 |
| 16 | `limit=0` / `51` / `abc`; `page=0` | 400 |
| 17 | Same parameter twice | 400 |
| 18 | Unknown but well-formed airport | 200, empty list |
| 19 | Detail: malformed id / unknown id / inactive id | 400 / 404 / 404 |
| 20 | Detail: `travellers=0` or unknown parameter | 400 |
| 21 | Cheapest: `limit=21`, `cabinClass=first`, unknown parameter | 400 |
| 22 | POST / PUT / DELETE on any flight path | 404 from the application 404 handler |
| 23 | Schema (fixture self-check and model): codes equal, wrong scope for countries, discount ≥ base, flight number not matching airline code, arrival date before departure or more than 2 days later, negative seats | Rejected |

---

## 13. Newman validation plan

A new, **read-only, rerunnable** suite (`claude/newman/travel-stage2-collection…`) in the established pattern: shared helper, stop on first failure, `--bail`, no `--export-environment`, gitignored environment. Exact counts will be reported from the built collection, not estimated.

| Folder | Content |
|---|---|
| 0 Baselines | Seller login (for the untouched proof only); Stage 1 taxonomy and full feed captured; seller products and dashboard captured |
| 1 Options | Static options and the 7-entry taxonomy mapping |
| 2 Search — matching | Each expected-result row in section 10: route, date, direction, cabin, scope, travellers, inactive and zero-seat exclusion |
| 3 Search — order and paging | `priceAsc` with the tie, `departureAsc`, `durationAsc`; `limit`/`page`; page past end |
| 4 Pricing | `effectiveFare`, `discountPercent`, `totalFare` for 1 and 2 travellers; INR |
| 5 Detail | Active, with travellers, inactive → 404, unknown → 404, malformed → 400 |
| 6 Cheapest flights | Exact per-route entries and order; scope and cabin filters |
| 7 Invalid requests | Every row of the validation matrix (12) |
| 8 Untouched proof | Stage 1 taxonomy and feed byte-identical; products and dashboard unchanged |

**Regression requirement:** after Stage 2 is live, rerun the unchanged Stage 1 suite. It must still give 61 requests, 330 assertions, 0 failures.

Before anything reaches you, the same offline checks as Stage 1: real `app.js` in my sandbox with an in-memory store, the real fixture script through the shell imitation (with stored dates from a separate context, the lesson from Stage 1), real Newman, failure scenarios, and injected defects.

---

## 14. Dependencies, risks and missing requirements

### Dependencies

1. Stage 1 live and its fixture in place (unchanged by Stage 2).
2. A single, freshly restarted backend process on port 5000 after implementation. The earlier `0xC000013A` exit came from how the server was started, not from the code.
3. MongoDB aggregation (`$addFields`, `$group`, `$sort`, `$facet`), available in every supported MongoDB version.
4. Node's built-in `Intl` time-zone support for "today in Asia/Kolkata" (standard in Node builds; no package).

### Risks

| Risk | Mitigation |
|---|---|
| Fixture dates expire (if past dates are rejected) | December 2027 dates; expiry stated in the fixture output and suite; refresh is a separately approved step |
| Catalogue data mistaken for live availability | Fictitious airlines, `dataSource: "internal-catalog"`, no seat counts or "available" wording |
| Fictitious airline codes (`D7`, `D8`, `D9`) may coincide with real designators | Airline names are clearly "Demo …"; codes can be changed if you prefer |
| Local-time strings cannot validate cross-time-zone arrival times | Arrival treated as display data; fixture values hand-checked |
| Shell date comparison (the Stage 1 revision-1 bug) | Stage 2 fixture uses the revision-2 comparison from the start and is tested with dates from a separate context |
| `/:id` capturing literal paths | Route order fixed and tested (`/search`, `/cheapest`, `/options` must not hit the id handler) |
| A second flight surface (Stage 1 cards) confusing the frontend | Cards remain landing content; search and cheapest use `travelflights` only. Linking cards to search is Q10 |
| Strict unknown-parameter rejection | Same deliberate choice as Stage 1; prevents silent "round trip" or "adults" searches |

### Missing requirements (not in the Figma description)

Adult/child/infant split and their fares; maximum travellers; taxes and fees; currency for international fares; whether "today" is IST; whether past dates are blocked; date range or flexible-date search; filters on the results page (airline, stops, departure time window, price range); seats-left display; baggage and refund details; what "Popular Destinations" means; airport suggestions for From/To; how promotional offers relate to flights.

---

## 15. Staged implementation and testing plan

Each step: preparation, your approval, offline validation, then your run.

| Step | Scope | Writes to your database |
|---|---|---|
| 2A — Model, constants, fixture | `flightConstants.js`, `travelFlight.js`, the fixture script; offline validation against the real model | None until you run the fixture |
| 2B — Search, detail, options | `flightController.js` (search, detail, options), `flightRoutes.js`, the two `app.js` lines | None (read-only API) |
| 2C — Cheapest flights | Cheapest handler and route | None |
| 2D — Newman | Stage 2 suite, offline-validated; then you run: fixture dry run → apply → restart → Stage 2 suite → Stage 1 suite as regression | Fixture apply only (insert-only, `travelflights`) |

2A–2C could also be delivered together as one implementation step if you prefer fewer approval rounds; they share one offline validation.

**Out of scope for Stage 2:** booking, holds, passengers, PNR, ticketing, payment, refunds, cancellation, round trip and multi-city results, airline integrations, live availability, seat maps, reviews, promotional-offer backend, Popular Destinations computation, and any change to Product, Order, Payment, Advertisement, categories or Travel Stage 1.

---

## 16. Approval questions

| # | Question | Recommended default |
|---|---|---|
| Q1 | Separate `travelflights` collection and `/api/travel/flights` router, leaving Stage 1 files and data untouched? | Yes |
| Q2 | One document per flight, date and cabin? | Yes |
| Q3 | Reject past departure dates (fixtures dated December 2027, suite expires then), or accept any date (never expires)? | Reject past dates |
| Q4 | Definition of "today", and any maximum future date? | Asia/Kolkata date; no maximum |
| Q5 | Travellers as one total count, 1–9, no child/infant pricing? | Yes |
| Q6 | All fares in INR, per traveller, no taxes or fees? | Yes |
| Q7 | Hide `seatsAvailable` from responses (used only to filter)? | Hide |
| Q8 | Add an airport suggestions endpoint for From/To? | Not in Stage 2 |
| Q9 | Popular Destinations frontend-static in Stage 2? | Yes |
| Q10 | Leave the Stage 1 flight cards unlinked from flight search? | Yes, for now |
| Q11 | Round trip / multi-city: 400 "not supported yet" (rather than 501)? | 400 (the suites treat any 5xx as a failure) |
| Q12 | Include the static `options` endpoint? | Yes |
| Q13 | Sort options `priceAsc`, `departureAsc`, `durationAsc`; default `priceAsc`? | Yes |
| Q14 | Approve the 14 fixture rows (fictitious `Demo` airlines, codes D7/D8/D9, real airport codes, December 2027)? | Yes, or supply replacements |
| Q15 | The two-line `app.js` change? | Required at step 2B |
| Q16 | Deliver 2A–2C as one implementation step, or one at a time? | One step, one offline validation |
