# Travel Booking — Stage 1 Preparation: Foundation and Landing Backend

**Preparation only. Nothing was changed.** No backend file, database record, fixture script, Postman or Newman asset was created, and no API or Newman run was made. This document is the only file written.

**Basis**

- Re-read from disk for this design: `app.js`, `package.json`, `.gitignore`, `config/db.js`, the product model, controller and routes, both auth middlewares, `shared/utils/slugify.js`, and the Phase 22 seed script (as the safety pattern). File sizes and timestamps match the Phase 22 Stage 3 tested tree.
- No `travel/` folder exists. No route is mounted under `/api/travel`.
- The Figma screens were not available to me; the taxonomy and landing requirements are taken from your written list.
- The database was not queried.

**Verdict: GO.** Stage 1 can be built as four new files under `travel/`, two added lines in `app.js`, and one insert-only fixture script. It exposes three public, read-only GET endpoints and writes to one new collection only.

---

## 1. Proposed files

| File | Purpose |
|---|---|
| `travel/constants/travelTaxonomy.js` | The static, read-only taxonomy (9 groups, 51 entries) and the list of the 7 listable verticals |
| `travel/models/travelListing.js` | `TravelListing` Mongoose model (collection `travellistings`) |
| `travel/controllers/travelController.js` | `getTaxonomy`, `listListings`, `getListingById` |
| `travel/routes/travelRoutes.js` | Three GET routes, no auth middleware |
| `claude/travel-stage1-listing-fixture.js` | Insert-only fixture script, run by you in the Mongo shell (section 5) |
| `app.js` (existing) | Two added lines (section 6) |

Not created in Stage 1: upload middleware, management controller or routes, booking model, any shared utility. Nothing outside `travel/` is edited except `app.js`.

---

## 2. TravelListing schema (minimum)

Each field you listed was checked against what the landing page needs.

| Field | Type and rule | Why it is needed | Verdict |
|---|---|---|---|
| `vertical` | String, required, one of the 7 listable keys (section 4.1) | Navigation into each vertical; feed filter | Keep |
| `title` | String, required, trimmed, 1–150 characters | Card heading | Keep |
| `providerName` | String, required, trimmed, 1–100 characters | "Top Brands" display; no Brand model | Keep |
| `description` | String, trimmed, default `""`, max 2000 | Detail page text | Keep |
| `images` | Array of strings, default `[]`, max 10 | Card and detail images | Keep, but empty in Stage 1 fixtures (no upload path exists yet and no image files are invented) |
| `basePrice` | Number, required, finite, greater than 0 | Card price | Keep |
| `discountPrice` | Number or `null`, default `null`; when set, greater than 0 and strictly less than `basePrice` | Deal content | Keep |
| `currency` | String, default `"INR"`, only `"INR"` allowed | Makes the amount unambiguous | Keep as a constant; no multi-currency logic |
| `priceUnit` | String, required, one of `perPerson`, `perNight`, `perDay`, `perPersonPerDay` | Figma shows nightly, daily and per-traveller/day pricing; the card cannot label a price without it | Keep |
| `status` | String, `active` or `inactive`, default `active` | Lets a listing be hidden without deleting it | Keep |
| `isFeatured` | Boolean, default `false` | Featured / trending sections | Keep |
| `ownerId` | ObjectId ref `Seller`, default `null` | Reserved for a later management API; `null` means fixture data | Keep, optional, **never returned by the public API** |
| `createdAt`, `updatedAt` | Mongoose timestamps | "Latest Launches" ordering | Keep |

One index, on the new collection only: `{ status: 1, vertical: 1, createdAt: -1 }`.

Deliberately absent in Stage 1: origin, destination, city, dates, class, capacity, seats, traveller fields, rating, view count, slug, booking or payment fields.

Two consequences to be aware of:

- A listing has no route or city field. "Chennai to Delhi" exists only as text in `title`, so listings cannot be searched by place in Stage 1.
- `priceUnit` is not tied to `vertical` (for example, hotels are not forced to `perNight`), because package pricing is not specified in Figma.

---

## 3. Ownership decision

**Recommendation: fixture-only data in Stage 1. No seller management API.**

| | Seller management API | Insert-only fixture |
|---|---|---|
| New code | Create, update, status, delete, image upload, ownership checks | None in the backend |
| Role question | Lets any goods seller publish flights or insurance, which nobody has approved | Avoided |
| Surface to test | Auth, ownership, validation of every write | Read-only endpoints only |
| Risk if requirements change | Write contracts would have to be reworked | Fixture rows are replaced |
| Stage 1 API can modify the database | Yes | **No — every Stage 1 endpoint is a GET** |

Management endpoints are not needed to deliver the landing page. Existing seller authentication remains the planned mechanism when a management API is later approved; `ownerId` is already in the schema for that. No Admin or TravelProvider role is introduced.

---

## 4. Public API contracts

All three are public (no token required; any `Authorization` header is ignored), read-only, and use the existing `{ success, message, data }` shape.

### 4.1 `GET /api/travel/taxonomy`

Returns the static taxonomy. No database access. Query parameters are ignored.

```json
{
  "success": true,
  "message": "Travel taxonomy fetched successfully",
  "data": {
    "groups": [
      {
        "key": "flights",
        "label": "Flights",
        "hasListings": true,
        "items": [
          { "key": "domestic-flights", "label": "Domestic Flights" }
        ]
      }
    ]
  }
}
```

| Group key | Label | Items | `hasListings` |
|---|---|---|---|
| `flights` | Flights | 7 | true |
| `hotels` | Hotels | 7 | true |
| `holiday-packages` | Holiday Packages | 7 | true |
| `bus` | Bus Booking | 5 | true |
| `train` | Train Booking | 5 | true |
| `car-rentals` | Car Rentals | 6 | true |
| `activities` | Activities & Experiences | 6 | **false** |
| `visa` | Visa Services | 4 | **false** |
| `travel-insurance` | Travel Insurance | 4 | true |

9 groups and 51 items, labels exactly as in your list, in that order. Item keys are the slug of the label (same rule as `shared/utils/slugify.js`).

Items carry **no filter mapping** in Stage 1. What "Business Class" or "Tatkal Booking" filters on is a Stage 2+ search decision; publishing a mapping now would promise search behaviour that does not exist.

The 7 groups with `hasListings: true` are exactly the allowed values of `TravelListing.vertical`.

### 4.2 `GET /api/travel/listings`

Returns active listings only. All parameters are optional, so the landing page can ask for "latest across all verticals" with no filter.

| Parameter | Allowed | Default | Effect |
|---|---|---|---|
| `vertical` | One of the 7 listable keys | all | Exact match |
| `featured` | `"true"` or `"false"` | not applied | `"true"` keeps `isFeatured: true`; `"false"` applies no filter (same convention as `excludeOutOfStock` on products) |
| `hasDiscount` | `"true"` or `"false"` | not applied | `"true"` keeps listings with a non-null `discountPrice` |
| `sort` | `"newest"` | `newest` | `createdAt` descending, then `_id` descending |
| `limit` | Whole number 1–50 | 10 | Page size |
| `page` | Whole number ≥ 1 | 1 | Page number |

```json
{
  "success": true,
  "message": "Travel listings fetched successfully",
  "data": {
    "listings": [
      {
        "_id": "…",
        "vertical": "flights",
        "title": "…",
        "providerName": "…",
        "description": "…",
        "images": [],
        "basePrice": 5500,
        "discountPrice": 4950,
        "effectivePrice": 4950,
        "discountPercent": 10,
        "hasDiscount": true,
        "currency": "INR",
        "priceUnit": "perPerson",
        "isFeatured": true,
        "createdAt": "…",
        "updatedAt": "…"
      }
    ],
    "pagination": { "page": 1, "limit": 10, "total": 14, "totalPages": 2 }
  }
}
```

- `effectivePrice`, `discountPercent` (rounded whole number, 0 when no discount) and `hasDiscount` are computed in the response, not stored.
- `ownerId`, `status` and `__v` are never returned.
- The `pagination` object matches the existing sales-report shape.
- An empty result is `200` with `listings: []` and `total: 0`.

How the landing sections map:

| Landing section | Request |
|---|---|
| Latest Launches | `?sort=newest&limit=N` |
| Featured / trending | `?featured=true` (optionally `&vertical=hotels`) |
| Deals | `?hasDiscount=true` |
| A vertical's cards | `?vertical=bus` |
| Top Brands | Frontend reads `providerName` from the cards it already has; no ranking, no endpoint |

### 4.3 `GET /api/travel/listings/:id`

| Case | Status | Message |
|---|---|---|
| `:id` is not a valid ObjectId | 400 | `Invalid travel listing id` |
| No listing, or listing is `inactive` | 404 | `Travel listing not found` |
| Active listing | 200 | `Travel listing fetched successfully`, `data` is one listing in the same shape as the feed |

No view counter, no Recently Viewed write, no authentication.

### 4.4 Anything else under `/api/travel`

`POST`, `PUT`, `DELETE` and unknown paths fall through to the existing 404 handler.

---

## 5. Test data: insert-only fixture script

**Recommended: a fixture script in the same style as the approved Phase 22 seed, pasted by you into the Mongo shell.** It would be created only after approval and I would not run it.

| Requirement | How the script meets it |
|---|---|
| Non-destructive | The only write is `updateOne({ _id }, { $setOnInsert: … }, { upsert: true })` |
| Never calls `deleteMany` | No delete, drop, replace, update-many or bulk operation anywhere in the file |
| Never modifies existing collections | Writes only to `travellistings`; never to any of the 18 existing collections |
| Dry-run / apply protection | Read-only unless `TRAVEL_S1_FIXTURE_APPLY = true` is typed first; the flag resets itself on every exit path |
| Idempotent | Fixed `_id` per row; a second apply inserts 0 |
| Explicit database guard | Aborts unless the database name is `seller_dashboard` |
| Verifies expected counts | Expects 15 inserted on first apply, 0 on rerun; aborts on any existing row with a fixture `_id` whose content differs, or any non-fixture row in `travellistings` |
| Preserves existing counts | Counts all 18 existing collections before and after and aborts the report as failed if any number differs |
| No index changes | Creates and drops no index (the application creates the one index when it starts) |

Because a shell script bypasses Mongoose validation, every fixture row would be checked offline against the real `TravelListing` schema before the script is handed over.

### Proposed fixture rows (for your approval)

Provider names are deliberately fictitious so no row implies a real airline, hotel or insurer offer. Every title ends with `(Travel S1)`. Prices are illustrative.

| # | Vertical | Title | Provider | Base | Discount | Unit | Featured |
|---|---|---|---|---|---|---|---|
| 1 | flights | Chennai to Delhi Flight | Demo Air | 5500 | 4950 | perPerson | yes |
| 2 | flights | Mumbai to Dubai Flight | Demo Air International | 18000 | — | perPerson | no |
| 3 | hotels | Demo Grand Resort, Goa | Demo Grand Hotels | 8000 | 6400 | perNight | yes |
| 4 | hotels | Demo Budget Stay, Jaipur | Demo Budget Stays | 1500 | — | perNight | no |
| 5 | holiday-packages | Kerala Family Package | Demo Holidays | 25000 | 22500 | perPerson | yes |
| 6 | holiday-packages | Manali Weekend Getaway | Demo Holidays | 9000 | — | perPerson | no |
| 7 | bus | Chennai to Bengaluru AC Sleeper | Demo Travels | 1200 | 1080 | perPerson | no |
| 8 | bus | Hyderabad to Vijayawada Seater | Demo Travels | 600 | — | perPerson | no |
| 9 | train | Chennai to Coimbatore AC Coach | Demo Rail | 900 | — | perPerson | no |
| 10 | train | Delhi to Jaipur Sleeper Class | Demo Rail | 400 | — | perPerson | yes |
| 11 | car-rentals | SUV Self Drive, Bengaluru | Demo Car Rentals | 3000 | 2700 | perDay | yes |
| 12 | car-rentals | Bike Rental, Goa | Demo Car Rentals | 500 | — | perDay | no |
| 13 | travel-insurance | International Travel Cover | Demo Insure | 60 | 48 | perPersonPerDay | no |
| 14 | travel-insurance | Domestic Travel Cover | Demo Insure | 20 | — | perPersonPerDay | no |
| 15 | flights | Inactive Demo Flight | Demo Air | 5000 | 4000 | perPerson | yes — **status inactive** |

Resulting expected counts for the tests: 15 stored, 14 active, 2 active per vertical, 5 active featured, 6 active discounted, 1 inactive that must never appear. Each row gets a fixed, distinct `createdAt` so "newest first" has one correct order.

---

## 6. Future `app.js` change (not made now)

Two lines, nothing else:

```js
// with the other route requires (after line 26)
const travelRoutes = require("./travel/routes/travelRoutes");

// with the other mounts, before the 404 handler (after line 131)
app.use("/api/travel", travelRoutes);
```

Collision check against the 25 existing mounts and the `/uploads` static path:

| Check | Result |
|---|---|
| Any existing mount equal to or under `/api/travel` | None |
| Any existing router that could capture `/api/travel/...` (prefix or parameter) | None; the closest prefixes are `/api/user`, `/api/seller`, `/api/products`, none of which match |
| Inside the new router | `/taxonomy`, `/listings`, `/listings/:id` — no literal path can be captured by `:id` |
| Model name `TravelListing` / collection `travellistings` | Not used by any of the 18 existing models |
| Mount position | Must be above the 404 handler |

One side effect to know: the first time the server starts with the new model, Mongoose creates the empty `travellistings` collection and its one index. No existing collection is touched.

---

## 7. Validation and security rules

| Rule | Behaviour |
|---|---|
| Seller ownership | Not applicable in Stage 1 (no write endpoint). `ownerId` is never exposed |
| Authentication | None required; a present, missing or invalid token makes no difference |
| ObjectId validation | `:id` checked with `mongoose.Types.ObjectId.isValid` before any query → 400 |
| Allowed `vertical` | Must be one of the 7 listable keys → otherwise 400 naming the allowed values. `activities` and `visa` are rejected the same way |
| Repeated parameter (`?vertical=a&vertical=b`) | 400; every parameter must be a single string |
| `featured`, `hasDiscount` | Only `"true"` or `"false"` → otherwise 400 |
| `sort` | Only `"newest"` → otherwise 400 |
| `limit` | Whole number 1–50 → otherwise 400 (not silently clamped) |
| `page` | Whole number ≥ 1 → otherwise 400; a page past the end returns an empty list |
| Unknown query parameter on the feed (for example `from`, `to`, `date`) | **400** naming the unsupported parameter, so a caller cannot mistake the feed for a working flight search. This is stricter than the product browse, which ignores unknown parameters |
| Price (schema) | `basePrice` finite and > 0 |
| Discount (schema) | `null`, or > 0 and < `basePrice` |
| Status (schema) | `active` / `inactive`; public endpoints only ever return `active` |
| Query safety | Parameters are compared to fixed allow-lists and never placed into a query as objects or regular expressions |
| Errors | Unexpected errors return 500 in the existing `{ success: false, message }` shape |

---

## 8. Stage 1 test strategy

One compact Newman suite in the established pattern (shared helper, stop on first failure, `--bail`, no `--export-environment`). It would be created only after implementation is approved.

The suite is **entirely read-only**: every travel request is a GET, and the only POST is the existing seller login used for the "untouched" proof. It can therefore be rerun freely and needs no rerun guard or cleanup.

Precondition: the fixture has been applied. The first feed request checks for exactly 14 active fixture rows and stops the run otherwise.

| Folder | Requests | What is checked |
|---|---|---|
| 0 Auth and baselines | 6 | Seller login; fingerprint of every seller product; public category, subcategory and sub-subcategory counts (2 / 14 / 66); dashboard overview; sales-report total |
| 1 Taxonomy | 2 | 9 groups in order, 51 items, exact labels, `hasListings` false only for Activities and Visa; identical response with a seller token attached |
| 2 Landing feed | 10 | Default feed (14 active, newest first, inactive row absent, response fields exact, no `ownerId`/`status`); one request per vertical ×7 (2 rows each, only that vertical); `limit` and `page` behaviour with pagination totals |
| 3 Featured and deals | 4 | `featured=true` (5); `hasDiscount=true` (6, each with correct `effectivePrice` and `discountPercent`); combined with a vertical; `featured=false` equals the default feed |
| 4 Listing detail | 4 | Active listing matches its feed row; inactive fixture id → 404; well-formed unknown id → 404; malformed id → 400 |
| 5 Invalid requests | 9 | Bad vertical; `activities` as vertical; bad `featured`; bad `hasDiscount`; bad `sort`; `limit` 0, 51 and non-numeric; `page` 0; unknown parameter `from`; `POST /api/travel/listings` → 404 |
| 6 Untouched proof | 5 | Product fingerprints identical; category counts identical; no "Travel" entry in public categories; dashboard overview identical; sales-report total identical |

**Estimate: about 40 requests and about 190 assertions.** Exact numbers will come from the built collection.

Orders and payments are proven unchanged through the seller dashboard and sales report, so no customer login or OTP is needed.

Before you run anything, I would validate offline as before: static checks on the collection, and a simulation of every request through the real new controller against an in-memory stand-in for the database.

---

## 9. Stage 2 extensibility (Flights)

Nothing below is implemented now.

| Stage 2 addition | Effect on Stage 1 contracts |
|---|---|
| Flight-only fields (origin, destination, departure time, cabin class, seats) added for `vertical: "flights"` | Stage 1 rows without them stay valid for other verticals; the Stage 1 flight fixtures would be replaced or completed at that point |
| A new, separate endpoint for flight search (for example `GET /api/travel/flights/search`) | The landing feed keeps its six parameters and its response shape |
| Extra, additive fields in the flight detail response | Existing fields, statuses and messages unchanged — the same additive approach used for `specifications` in Phase 22 Stage 3 |
| Taxonomy items gain an optional `filter` property | Existing `key` / `label` / `hasListings` unchanged |

I checked in a scratch test that Mongoose accepts a per-vertical sub-model (a discriminator keyed on the existing `vertical` field) on top of a base schema like this one. It stores in the same `travellistings` collection, still enforces the base rules (vertical allow-list, discount below base price), and reads existing rows correctly. So Stage 2 can add flight validation without a data migration and without a second collection. Whether to use that or a plain conditional sub-document can be decided at Stage 2.

---

## 10. Scope guard — Stage 1 will NOT implement

- Real booking, or any `TravelBooking` model
- Payment of any kind
- Cancellation or refund
- Live provider integrations, or any claim of live airline, hotel, train or bus availability
- Real availability, seats, rooms or capacity
- PNR
- Round trip or multi-city behaviour
- Flight search (from / to / date / class)
- Hotel, Bus, Train, Car Rental or Insurance search contracts
- Ratings or reviews
- Promotional banner backend, or any use of Advertisement
- Top Brands ranking, or a Brand model
- Visa booking; Activities booking; listings for either
- Seller management API, image upload, Admin or TravelProvider roles
- Any write to, or change of, Product, ProductCategoryLink, Category/Subcategory/SubSubcategory, Cart, Checkout, Order, Payment, Refund, Advertisement, RecentlyViewed or the dashboard
- Running `CATEGORY_SEED_SCRIPT.js`

---

## 11. Preservation

| What | How it stays untouched |
|---|---|
| Existing source files | Only `app.js` gains two lines; every other change is a new file under `travel/` |
| Existing collections (18) | No Stage 1 code path writes to them; the fixture counts them before and after |
| Electronics and Appliance hierarchies | Taxonomy is code; no category row is created |
| Phase 21 and Phase 22 fixtures, orders, pending payments, view counts | No travel request touches a product, cart, order or payment route; the suite's read-only GETs do not call product detail (which would increment a view count) |
| Dashboard figures | Dashboard reads none of the travel data |
| Newman evidence | New file names only (`travel-stage1-*`); nothing existing is rerun or overwritten. New environment and report names would match the existing `.gitignore` rules |
| Uploaded media | No upload in Stage 1 |

---

## 12. Risks

| Risk | Mitigation |
|---|---|
| Requirements change after official assignment | Stage 1 is small, read-only and isolated; fixture rows are disposable |
| Fixture rows mistaken for real offers | Fictitious provider names, `(Travel S1)` suffix, no availability or schedule fields |
| Shell-inserted rows drift from the Mongoose schema | Rows validated offline against the real model before hand-over; the suite asserts the exact response shape |
| The fixture is insert-only, so removing the rows later needs a separately approved step | Stated here; no cleanup is built |
| A stale server process (as in Phase 22 Stage 3) | The server must be restarted after implementation; the suite's first travel request fails immediately and harmlessly if the routes are missing |
| Rejecting unknown query parameters is stricter than existing endpoints | Listed for your approval; can be relaxed to "ignore" |
| `images` is empty, so cards have no pictures | Accepted for Stage 1, or you supply approved image paths |
| "Featured" and "deals" are data flags, not demand-based | Stated; ranking is out of scope |
| First server start creates a new empty collection and one index | Limited to the new collection; stated in section 6 |

---

## 13. Items requiring your approval before implementation

1. The four new files under `travel/` (section 1).
2. The `TravelListing` schema exactly as in section 2, including `currency` fixed to INR, the four `priceUnit` values, optional hidden `ownerId`, and the one index.
3. Fixture-only data, with no seller management API in Stage 1.
4. The three API contracts in section 4, including the group and item keys, `hasListings`, and no filter mapping on taxonomy items.
5. Rejecting unknown feed parameters with 400 (or ignore them instead).
6. `limit` default 10, maximum 50.
7. The 15 fixture rows in section 5, or your replacements; and whether `images` stays empty.
8. The two-line `app.js` change in section 6 (required by the standing rule on `app.js`).
9. Creating the fixture script `claude/travel-stage1-listing-fixture.js` for you to run.
10. Creating the Stage 1 Newman collection and environment after implementation, on the test scope in section 8.
