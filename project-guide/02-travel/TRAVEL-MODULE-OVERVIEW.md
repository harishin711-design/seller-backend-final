# Travel Backend: Module Overview

**Project:** `seller-backend-final`, module `travel/`
**Location:** `D:\e-com\seller-backend-final\travel`
**Audience:** project review with Boopalan (senior)
**Basis:** written from the source files themselves:

- `app.js`;
- all 10 route files, 10 controllers, 8 models and 10 constants files in `travel/`, plus `travel/utils/catalogHelpers.js`;
- the existing Travel implementation notes in `claude/` (`travel-stage1-implementation.md`, `travel-stage2-implementation.md`, `travel-stages3-10-implementation.md`).

Last checked: 2026-10-18.

> **In one sentence:** the Travel module is a **public, read-only travel catalogue API**. It lets a frontend browse, search, filter, sort and page fictional internal travel inventory: flights, hotels, holiday packages, buses, trains, car rentals and insurance plans. It **does not** book, reserve, ticket, take payment, issue policies or process visas.

---

## 1. Travel backend overview

| Item | Value |
|---|---|
| Purpose | Backend for the Travel landing page and search screens: categories, a landing feed, and search, filter and detail for 7 travel verticals, plus 2 information-only categories |
| Access | **Public.** No route reads a seller or customer token. |
| HTTP methods | **`GET` only.** There is no `POST`, `PUT`, `PATCH` or `DELETE` route; those methods fall through to the app's 404 handler. |
| Data | Fictional internal catalogue rows. Every catalogue response says `dataSource: "internal-catalog"`; the static categories say `"static-taxonomy"`. |
| Endpoints | **32**, verified in the 10 route files |
| Currency / time zone | INR only; dates are validated against "today" in **Asia/Kolkata** |
| Not implemented | Booking, reservation, seat or room holds, ticketing, PNR, payment, cancellation, refund, real-time availability, visa applications, insurance policy issue, external provider integration |

---

## 2. Technology stack

| Layer | Technology | Use in Travel |
|---|---|---|
| Runtime | Node.js (CommonJS) | Same process as e-commerce |
| Web | Express ^4.19.2 | One `express.Router()` per vertical |
| Database | MongoDB through Mongoose ^8.5.0 | 8 Travel models and collections; aggregation pipelines for search |
| Validation | Mongoose schema validators + controller-level query validation | Enums, patterns, date checks, cross-field rules |
| Dates | Built-in `Intl.DateTimeFormat` | Computes "today" in Asia/Kolkata (no date library) |
| Testing | Postman / Newman (dev dependency) | One suite per stage plus a consolidated Stages 1–10 suite in `claude/newman/` |

Travel adds no new npm dependency.

---

## 3. Travel folder structure

```
travel/
├── constants/                 options, enums, limits, defaults, taxonomy → filter mappings
│   ├── travelTaxonomy.js        9 groups and their items (Stage 1); used by every stage
│   ├── flightConstants.js       Stage 2 (also holds DATA_SOURCE, CURRENCY, TIME_ZONE, date helpers)
│   ├── hotelConstants.js        Stage 3
│   ├── packageConstants.js      Stage 4
│   ├── busConstants.js          Stage 5
│   ├── trainConstants.js        Stage 6
│   ├── carConstants.js          Stage 7
│   ├── activityConstants.js     Stage 8 (built from the taxonomy)
│   ├── visaConstants.js         Stage 9 (built from the taxonomy)
│   └── insuranceConstants.js    Stage 10 (includes the insurance disclaimer)
├── controllers/               request validation, queries, response shaping (10 files)
├── models/                    Mongoose schemas (8 files)
├── routes/                    Express routers (10 files)
└── utils/
    └── catalogHelpers.js      shared parsers, validators, pricing and paging helpers (Stages 3–10)
```

Mounted in `app.js`, after every e-commerce router and before the 404 handler:

```js
app.use("/api/travel", travelRoutes);
app.use("/api/travel/flights", travelFlightRoutes);
app.use("/api/travel/hotels", travelHotelRoutes);
app.use("/api/travel/packages", travelPackageRoutes);
app.use("/api/travel/buses", travelBusRoutes);
app.use("/api/travel/trains", travelTrainRoutes);
app.use("/api/travel/cars", travelCarRoutes);
app.use("/api/travel/activities", travelActivityRoutes);
app.use("/api/travel/visa", travelVisaRoutes);
app.use("/api/travel/insurance", travelInsuranceRoutes);
```

---

## 4. Travel stages 1–10

| Stage | Vertical | Kind | Collection | Endpoints | Highlights |
|---|---|---|---|---|---|
| 1 | Foundation and landing | Taxonomy (static) + landing feed (DB) | `travellistings` | 3 | 9 category groups; feed with vertical, featured and discount filters |
| 2 | Flights | Catalogue search | `travelflights` | 4 | One-way search, cheapest flight per route |
| 3 | Hotels | Catalogue search | `travelhotels` | 4 | City + check-in/check-out; rooms and guests; trending stays |
| 4 | Holiday packages | Catalogue search | `travelpackages` | 4 | Destination, start date, nights, travellers; trending packages |
| 5 | Buses | Catalogue search | `travelbuses` | 4 | City to city by date; AC, seat type and Volvo filters; popular routes |
| 6 | Trains | Catalogue search | `traveltrains` | 3 | Station codes by date; class and quota |
| 7 | Car rentals | Catalogue search | `travelcars` | 3 | City + pickup date + days; self-drive, chauffeur or airport transfer |
| 8 | Activities & experiences | **Static information only** | none | 2 | Category list and detail; `bookingAvailable: false` |
| 9 | Visa services | **Static information only** | none | 2 | Service-type list and detail; `applicationsAvailable: false` |
| 10 | Travel insurance | Indicative demo plans | `travelinsuranceplans` | 3 | Scope + trip dates + travellers; disclaimer on every response |
| | **Total** | | **8 collections** | **32** | |

**Common pattern for catalogue verticals (Stages 2–7 and 10):**

- `GET /options` returns static search-form metadata: enums, sort options, limits, defaults, and the taxonomy-to-filter mapping. It does not touch the database.
- `GET /search` runs a validated search with a total price for the requested party, sort and pagination.
- `GET /:id` returns one active catalogue row.
- Some verticals add a landing helper: `/cheapest`, `/trending` or `/routes`.

---

## 5. Flight APIs (Stage 2, `/api/travel/flights`)

| Method and path | Purpose | Query parameters |
|---|---|---|
| `GET /options` | Cabin classes, scopes, trip types (with a `supported` flag), sorts, traveller range, defaults, taxonomy mapping | Ignored |
| `GET /search` | One-way catalogue search | **Required:** `from`, `to` (3-letter airport codes, must differ), `departureDate` (YYYY-MM-DD, not in the past). **Optional:** `travellers` (1–9, default 1), `cabinClass` (`economy` default, or `business`), `tripType` (`oneWay` only; `roundTrip` and `multiCity` return 400 "not supported"), `scope` (`domestic` / `international`), `sort` (`priceAsc` default, `departureAsc`, `durationAsc`), `limit` (1–50, default 10), `page` |
| `GET /cheapest` | Lowest upcoming catalogue fare per route ("Cheapest Flights" section) | `scope`, `cabinClass`, `limit` (default 6, max 20) |
| `GET /:id` | One active fare | `travellers` |

- **Model `TravelFlight`:** airline name and code, flight number, origin and destination (airport code, city, airport name, country), scope, departure and arrival date and time, `durationMinutes`, stops, cabin class, `baseFare`, `discountFare`, `seatsAvailable`, status.
- **Total fare:** `totalFare` = effective fare × travellers. Taxes, fees and child pricing are not modelled.
- **Seat count:** `seatsAvailable` is used only to filter (seats must cover the travellers) and is never returned.

---

## 6. Hotel APIs (Stage 3, `/api/travel/hotels`)

| Method and path | Purpose | Query parameters |
|---|---|---|
| `GET /options` | Property types, sorts, limits, taxonomy mapping | Ignored |
| `GET /search` | Room types in a city for a stay | **Required:** `city` (place name), `checkIn` (not in the past), `checkOut` (1–30 nights after check-in). **Optional:** `rooms` (1–8, default 1), `guests` (≥ rooms, ≤ 6 per room), `propertyType` (luxury, budget, resort, villa, apartment, hostel, homestay), `freeCancellation` (`true`/`false`), `sort` (`priceAsc` default, `priceDesc`, `nameAsc`), `limit`, `page` |
| `GET /trending` | Featured stays (`isFeatured` flag set in the data; not based on demand) | `city`, `limit` (default 6, max 20) |
| `GET /:id` | One active room type | `nights`, `rooms` |

- **Matching rule:** catalogue rooms ≥ rooms requested, and maximum guests per room ≥ guests ÷ rooms (rounded up).
- **Total price:** `totalPrice` = effective nightly rate × nights × rooms.
- **No date-based availability:** the dates only validate the stay and count nights.

---

## 7. Package APIs (Stage 4, `/api/travel/packages`)

| Method and path | Purpose | Query parameters |
|---|---|---|
| `GET /options` | Package types, scopes, sorts, limits, taxonomy mapping | Ignored |
| `GET /search` | Holiday packages; every parameter optional | `destination`, `from` (departure city), `startDate` (an exact date; otherwise only upcoming packages are returned), `minNights`, `maxNights` (1–30), `travellers` (1–20; catalogue slots must cover them), `packageType` (family, honeymoon, adventure, group, weekend), `scope`, `sort` (`priceAsc` default, `startDateAsc`, `durationAsc`), `limit`, `page` |
| `GET /trending` | Featured upcoming packages | `scope`, `limit` |
| `GET /:id` | One active package | `travellers` |

- **Price:** priced per person; `totalPrice` = effective price × travellers.
- **Dates and duration:** responses include `endDate` (start date + nights) and `durationDays` (nights + 1).

---

## 8. Bus APIs (Stage 5, `/api/travel/buses`)

| Method and path | Purpose | Query parameters |
|---|---|---|
| `GET /options` | AC types, seat types, sorts, limits, taxonomy mapping | Ignored |
| `GET /search` | Bus services between two cities on a date | **Required:** `from`, `to` (city names), `departureDate`. **Optional:** `travellers` (1–6), `acType` (`ac`, `nonAc`), `seatType` (`sleeper`, `seater`), `volvo` (`true`/`false`), `sort` (`priceAsc` default, `departureAsc`, `durationAsc`), `limit`, `page` |
| `GET /routes` | Lowest upcoming catalogue fare per route ("popular routes" section) | `limit` |
| `GET /:id` | One active bus service | `travellers` |

- **Model rules:** arrival must equal departure + duration, and a Volvo coach must be AC.
- **Total fare:** `totalFare` = effective fare × travellers.
- **Not supported:** seat selection and boarding points.

---

## 9. Train APIs (Stage 6, `/api/travel/trains`)

| Method and path | Purpose | Query parameters |
|---|---|---|
| `GET /options` | Classes, quotas, sorts, limits, taxonomy mapping. Also states `pnrSupported: false`. | Ignored |
| `GET /search` | Train fares between two stations on a date | **Required:** `from`, `to` (station codes, 2–5 letters), `departureDate`. **Optional:** `passengers` (1–6), `travelClass` (`firstClass`, `sleeper`, `acCoach`), `quota` (`general` default, or `tatkal`), `sort` (`departureAsc` default, `priceAsc`, `durationAsc`), `limit`, `page` |
| `GET /:id` | One active train fare | `passengers` |

- **Fares:** a single `fare` per passenger (no discount field); `totalFare` = fare × passengers.
- **Tatkal:** a catalogue label only. No railway rules are applied and there is **no PNR feature**.

---

## 10. Car APIs (Stage 7, `/api/travel/cars`)

| Method and path | Purpose | Query parameters |
|---|---|---|
| `GET /options` | Vehicle categories, service types (with price unit), sorts, limits, taxonomy mapping | Ignored |
| `GET /search` | Vehicle offerings in a city | **Required:** `city`, `pickupDate`. **Optional:** `days` (1–30, default 1), `serviceType` (`selfDrive`, `chauffeur`, `airportTransfer`), `vehicleCategory` (hatchback, sedan, suv, luxury, bike), `sort` (`priceAsc` by total, `nameAsc`), `limit`, `page` |
| `GET /:id` | One active offering | `days` |

- **Total price:** `totalPrice` = rate × days for `perDay` services (self drive, chauffeur), or the rate once for `perTrip` (airport transfer).
- **Pickup date:** validated and echoed back only; there is no fleet availability by date.

---

## 11. Activities APIs (Stage 8, `/api/travel/activities`)

| Method and path | Purpose |
|---|---|
| `GET /categories` | The 6 activity categories from the Stage 1 taxonomy (Theme Parks, Adventure Sports, City Tours, Water Activities, Trekking, Museum Tickets), each with a short description |
| `GET /categories/:key` | One category: 404 if the key is unknown, 400 if it is malformed |

These are static and use **no database**. Responses carry `dataSource: "static-taxonomy"`, `listingsAvailable: false`, `bookingAvailable: false` and a browse-only notice.

---

## 12. Visa APIs (Stage 9, `/api/travel/visa`)

| Method and path | Purpose |
|---|---|
| `GET /services` | The 4 visa service types (Tourist, Business, Student, Visa Assistance) with descriptions |
| `GET /services/:key` | One service type: 404 if unknown, 400 if malformed |

These are static and **information only**:

- Responses carry `applicationsAvailable: false`.
- A notice says that no application is taken and no eligibility, fee, document or processing-time information is given, and points the user to official sources.

---

## 13. Insurance APIs (Stage 10, `/api/travel/insurance`)

| Method and path | Purpose | Query parameters |
|---|---|---|
| `GET /options` | Scopes, plan types, sorts, limits, taxonomy mapping, disclaimer, `policyIssued: false` | Ignored |
| `GET /search` | Demo plans that fit a trip | **Required:** `scope` (`domestic` / `international`), `startDate`, `endDate` (trip days = difference + 1, up to 365). **Optional:** `travellers` (1–9), `planType` (`individual`, `family`, `student`), `sort` (`priceAsc` default, `sumInsuredDesc`), `limit`, `page` |
| `GET /:id` | One active plan | `travellers`, `tripDays` |

- **Matching rule:** minimum trip days ≤ trip days ≤ maximum trip days, and maximum travellers ≥ travellers.
- **Indicative price:** `indicativeTotal` = effective premium per traveller per day × travellers × trip days.
- **Disclaimer on every response:** "Indicative catalogue premiums for fictitious demo plans only. This is not an insurance quote or offer; no policy is sold or issued and no cover is provided."

---

## 14. API route prefixes

| Prefix | Router file | Endpoints |
|---|---|---|
| `/api/travel` | `routes/travelRoutes.js` | `GET /taxonomy`, `GET /listings`, `GET /listings/:id` |
| `/api/travel/flights` | `routes/flightRoutes.js` | `/options`, `/search`, `/cheapest`, `/:id` |
| `/api/travel/hotels` | `routes/hotelRoutes.js` | `/options`, `/search`, `/trending`, `/:id` |
| `/api/travel/packages` | `routes/packageRoutes.js` | `/options`, `/search`, `/trending`, `/:id` |
| `/api/travel/buses` | `routes/busRoutes.js` | `/options`, `/search`, `/routes`, `/:id` |
| `/api/travel/trains` | `routes/trainRoutes.js` | `/options`, `/search`, `/:id` |
| `/api/travel/cars` | `routes/carRoutes.js` | `/options`, `/search`, `/:id` |
| `/api/travel/activities` | `routes/activityRoutes.js` | `/categories`, `/categories/:key` |
| `/api/travel/visa` | `routes/visaRoutes.js` | `/services`, `/services/:key` |
| `/api/travel/insurance` | `routes/insuranceRoutes.js` | `/options`, `/search`, `/:id` |
| **Total** | 10 routers | **32 GET endpoints** (3+4+4+4+4+3+3+2+2+3) |

**Route order:** fixed paths (`/options`, `/search`, `/trending`, `/cheapest`, `/routes`) are declared before `/:id`, so they are never mistaken for an id.

### Stage 1 landing endpoints

| Endpoint | Behaviour |
|---|---|
| `GET /api/travel/taxonomy` | 9 groups (Flights, Hotels, Holiday Packages, Bus Booking, Train Booking, Car Rentals, Activities & Experiences, Visa Services, Travel Insurance), each with items and a `hasListings` flag. Served from code, with no database access. |
| `GET /api/travel/listings` | Landing feed of active `TravelListing` rows. Optional `vertical`, `featured`, `hasDiscount`, `sort=newest`, `limit` (1–50, default 10), `page`. Any other parameter returns 400. |
| `GET /api/travel/listings/:id` | One active listing. An inactive listing is reported as 404. |

---

## 15. Controllers, routes and models

| Stage | Route file | Controller | Model | Constants |
|---|---|---|---|---|
| 1 | `travelRoutes.js` | `travelController.js` | `travelListing.js` | `travelTaxonomy.js` |
| 2 | `flightRoutes.js` | `flightController.js` | `travelFlight.js` | `flightConstants.js` |
| 3 | `hotelRoutes.js` | `hotelController.js` | `travelHotel.js` | `hotelConstants.js` |
| 4 | `packageRoutes.js` | `packageController.js` | `travelPackage.js` | `packageConstants.js` |
| 5 | `busRoutes.js` | `busController.js` | `travelBus.js` | `busConstants.js` |
| 6 | `trainRoutes.js` | `trainController.js` | `travelTrain.js` | `trainConstants.js` |
| 7 | `carRoutes.js` | `carController.js` | `travelCar.js` | `carConstants.js` |
| 8 | `activityRoutes.js` | `activityController.js` | — | `activityConstants.js` |
| 9 | `visaRoutes.js` | `visaController.js` | — | `visaConstants.js` |
| 10 | `insuranceRoutes.js` | `insuranceController.js` | `travelInsurancePlan.js` | `insuranceConstants.js` |

**Responsibilities:**

- **Routes** are thin: path → controller function.
- **Controllers** do all of the following:
  1. validate the query string completely before any database call;
  2. build the MongoDB filter only from validated values;
  3. run the query;
  4. shape the public response field by field, so internal fields such as seat or room counts, `status`, `ownerId` and `__v` never leak.
- **`utils/catalogHelpers.js`** (Stages 3–10) centralizes these helpers:
  - query-shape checks;
  - number, enum, boolean, place and date parsers;
  - "today in Asia/Kolkata";
  - price helpers (effective price, discount percent);
  - the `$facet` paging stage and the pagination object;
  - standard 400 / 404 / 500 responses.

---

## 16. MongoDB architecture

| Model | Collection | Key fields | Index |
|---|---|---|---|
| `TravelListing` | `travellistings` | `vertical`, title, provider, description, images, `basePrice`, `discountPrice`, `priceUnit` (perPerson / perNight / perDay / perPersonPerDay), `isFeatured`, `status` | `status, vertical, createdAt` |
| `TravelFlight` | `travelflights` | airline, flight number, origin, destination, scope, departure and arrival, duration, stops, cabin class, fares, `seatsAvailable`, `status` | `status, origin.code, destination.code, departureDate, cabinClass` |
| `TravelHotel` | `travelhotels` | hotel name, provider, property type, city, room type, `maxGuestsPerRoom`, `nightlyRate`, `discountRate`, `freeCancellation`, amenities, `roomsAvailable`, `isFeatured` | `status, city.slug, propertyType` |
| `TravelPackage` | `travelpackages` | package name, provider, type, destination, departure city, scope, `startDate`, `durationNights`, `pricePerPerson`, discount, inclusions, `slotsAvailable`, `isFeatured` | `status, destination.slug, startDate` |
| `TravelBus` | `travelbuses` | operator, service number, origin, destination, departure and arrival, duration, `acType`, `seatType`, `isVolvo`, fares, `seatsAvailable` | `status, origin.slug, destination.slug, departureDate` |
| `TravelTrain` | `traveltrains` | train number (5 digits) and name, origin and destination stations, departure and arrival, duration, `travelClass`, `quota`, `fare`, `seatsAvailable` | `status, origin.code, destination.code, departureDate, quota` |
| `TravelCar` | `travelcars` | vehicle name, provider, category, service type, city, seats, transmission, fuel, `rate`, `discountRate`, `priceUnit` (perDay / perTrip), `unitsAvailable` | `status, city.slug, serviceType, vehicleCategory` |
| `TravelInsurancePlan` | `travelinsuranceplans` | plan name, provider, `coverageScope`, `planType`, `premiumPerTravellerPerDay`, `discountPremium`, minimum and maximum trip days, `maxTravellers`, `sumInsured`, benefits, `isFeatured` | `status, coverageScope, planType` |

**Common to all 8 models:**

- `status` is `active` or `inactive`. Inactive rows are never returned.
- `currency` is fixed to `INR`.
- There is an optional `ownerId` → `Seller` (default `null`; not used by any controller).
- `timestamps: true` is set.
- Each has one compound index that starts with `status`.

**Schema validation is strict.** Examples:

- calendar-date and `HH:mm` patterns;
- airport and station code formats;
- fares and rates greater than 0;
- discount below the base price;
- arrival = departure + duration;
- a Volvo coach must be AC;
- an airport transfer must be priced `perTrip`.

**How data gets in:**

- No API writes any Travel collection.
- Demo rows were loaded by separate, insert-only fixture scripts in `claude/` (`travel-stage*-fixture.js`). Each script defaults to a dry run, checks the database name, detects conflicts and never modifies existing documents.
- Mongoose creates each collection and its index when the backend starts.

---

## 17. Search, filtering and pagination

| Concern | How it works |
|---|---|
| Strict query validation | Unsupported parameters return **400** and name the allowed list. Repeated (`?a=1&a=2`) or nested (`?a[b]=1`) parameters also return 400. Validation finishes before any database call. |
| Dates | `YYYY-MM-DD` real calendar dates. Search dates must not be in the past, using "today" in **Asia/Kolkata**. |
| Places and codes | City and place names are converted to slugs (`New Delhi` → `new-delhi`). Airport codes are 3 letters; station codes are 2–5 letters (both case-insensitive). |
| Party size | Travellers, guests, rooms, passengers and days each have a min, max and default per vertical. Catalogue counts (seats, rooms, slots, units) must cover the request, but are **never returned**. |
| Filters | Enum filters per vertical (class, quota, property type, AC/seat type, service type, plan type, scope…) plus boolean flags (`freeCancellation`, `volvo`, `featured`, `hasDiscount`). |
| Taxonomy mapping | Each `/options` response includes `categories`, mapping every Stage 1 taxonomy item to the search filter it represents (for example "Volvo Buses" → `volvo=true`, "Tatkal Booking" → `quota=tatkal`). Unsupported items are flagged, for example Round Trip and Multi City flights. |
| Effective price | `discount` if present, else `base`, computed in the aggregation for sorting. Responses also show `discountPercent` and totals (`totalFare`, `totalPrice` or `indicativeTotal`) for the requested party or stay. |
| Sorting | Fixed sort keys per vertical. Every sort ends with `_id`, so equal values always come back in the same order. |
| Pagination | `limit` (default 10, max 50 for searches; smaller limits for trending, cheapest and routes) and `page` (≥ 1). Implemented with a MongoDB `$facet` stage that returns the total and the page in one query. The response includes `pagination: { page, limit, total, totalPages }`. |
| Echo | Search responses echo the normalized search in `data.search`, so the frontend can show exactly what was applied. |

---

## 18. API request and response flow

```
Client  GET /api/travel/hotels/search?city=Goa&checkIn=2027-12-20&checkOut=2027-12-22&rooms=1&guests=2
  │
  ├─ app.js            → app.use("/api/travel/hotels", travelHotelRoutes)
  ├─ hotelRoutes.js    → router.get("/search", searchHotels)        (no auth middleware)
  └─ hotelController.searchHotels
        1. checkQueryShape     – only allowed, single-valued parameters
        2. required params     – city, checkIn, checkOut
        3. parse and validate  – place slug, dates (not past, 1–30 nights), rooms, guests, enums, sort, limit, page
        4. build $match        – status: "active", city.slug, roomsAvailable ≥ rooms, maxGuestsPerRoom ≥ ceil(guests/rooms)
        5. aggregate           – $match → effective price → $sort (…, _id) → $facet { total, rows }
        6. shape response      – public fields only + nights, rooms, totalPrice
  ▼
200 { "success": true,
      "message": "Hotels fetched successfully",
      "data": { "search": {…}, "dataSource": "internal-catalog",
                "hotels": [ … ], "pagination": { "page": 1, "limit": 10, "total": N, "totalPages": M } } }
```

| Response | When |
|---|---|
| 200 | Success. Search results can be an empty list. |
| 400 | Validation error, with a specific message. For example: `checkIn must not be in the past (today is YYYY-MM-DD in Asia/Kolkata)`, `Unsupported query parameter(s): …`, `Invalid hotel id`. |
| 404 | Unknown id or key, or an inactive row (`Hotel not found`), or any non-GET method (the app's 404 handler) |
| 500 | Server error: `{ success: false, message, error }` |

---

## 19. Relationship with e-commerce

| | E-commerce | Travel |
|---|---|---|
| Code | 20 module folders at the root | `travel/` only |
| Prefixes | `/api/seller…`, `/api/user…`, `/api/products…`, … | `/api/travel…` |
| Auth | Seller and customer JWTs | None (public) |
| Writes | Yes (catalogue, cart, orders, payments…) | None |
| Collections | `products`, `orders`, `carts`, … | 8 `travel*` collections |

**Shared:**

- the Express app and process;
- `cors` and `express.json`;
- the MongoDB connection (`config/db.js`) and `.env`;
- the app-level 404 handler;
- the utility `shared/utils/slugify.js`;
- the `{ success, message, data }` response style.

**Not shared:**

- Travel never reads or writes e-commerce collections.
- E-commerce code never imports Travel code.
- Travel taxonomy is code, not rows in `categories`.
- `ownerId → Seller` exists on Travel models but is unused.

**Effect on e-commerce:** adding Travel changed only the `require`/`app.use` lines in `app.js`. Every Travel test suite starts and ends by checking that seller products, dashboard figures and categories are unchanged.

---

## 20. Current implementation limitations

| Area | Limitation |
|---|---|
| Transactions | No booking, reservation, holds, ticketing, PNR, payment, cancellation or refund for any vertical |
| Availability | Seat, room, slot and unit counts are static catalogue numbers used only to filter. There is no real-time or date-based availability (hotel and car dates only validate and price). |
| Data source | Fictional internal demo data only; no airline, hotel, railway, bus, car or insurer integration |
| Data management | No admin or seller APIs to create or update Travel data. Rows come only from fixture scripts. |
| Flights | One-way only (round trip and multi-city return 400). No taxes, fees, child or infant fares, or seat maps. |
| Trains | No PNR or live status. Tatkal is a label with no railway rules. |
| Buses | No seat selection or boarding/dropping points |
| Cars | No deposit, licence checks or drop-off location |
| Insurance | Indicative demo prices only; no quote, policy, medical questions, traveller ages or claims. Scope is domestic/international, not a destination country. |
| Activities, visa | Static information only; no listings, bookings or applications |
| Auth and limits | All endpoints are public; there is no rate limiting |
| Currency | INR only |
| Test data dates | The Newman suites use dates from December 2027. They start failing from **2027-12-16 (Asia/Kolkata)** unless the dates are refreshed. |
| Error detail | 500 responses include the internal `error.message` |

---

## 21. Talking points for Boopalan

1. **Scope is clear and honest.** Travel is a read-only catalogue API for the Travel landing and search screens: 32 public `GET` endpoints, 10 stages and 8 collections. Booking and payment are deliberately *not* implemented, and the API itself says so (`bookingAvailable: false`, `pnrSupported: false`, `policyIssued: false`, the insurance disclaimer).
2. **Isolated from e-commerce.** It has its own folder, prefix and collections and needs no auth. It shares only the server, the database connection and a slug utility. E-commerce is untouched, and every test suite proves it.
3. **Consistent design across 7 verticals.** Each catalogue vertical has the same shape: `/options` → `/search` → `/:id`, with the same validation, pricing, sorting and paging helpers in one shared utility file.
4. **Defensive API design.**
   - Unknown or repeated parameters are rejected.
   - Dates are checked in the Indian time zone.
   - Filters are built only from validated values.
   - Internal fields never leak.
   - Ordering is deterministic.
   - Total and page come from one `$facet` query.
5. **Frontend-friendly.**
   - `/options` gives every dropdown value and maps each landing-page category to a ready-made search filter.
   - Responses echo the applied search and return ready-to-display totals.
6. **Tested.**
   - Per-stage Postman/Newman suites plus a consolidated Stages 1–10 regression suite, in `claude/newman/`.
   - Demo data is loaded by insert-only, dry-run-first fixture scripts.
7. **Natural next steps (not built):**
   - an admin API for Travel data;
   - round-trip flights;
   - real availability and provider integration;
   - then booking and payment as a separate, reviewed phase.
