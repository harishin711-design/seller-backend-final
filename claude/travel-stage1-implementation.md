# Travel Booking — Stage 1 Implementation: Foundation and Landing Backend

**Implemented and validated offline only.** The fixture has not been applied, no request was sent to your backend, Newman was not run against your backend, and MongoDB was not touched. No package was installed in the project.

## A. Files

| File | Status | Size |
|---|---|---|
| `travel/constants/travelTaxonomy.js` | New | 3,500 bytes |
| `travel/models/travelListing.js` | New | 4,041 bytes |
| `travel/controllers/travelController.js` | New | 8,403 bytes |
| `travel/routes/travelRoutes.js` | New | 738 bytes |
| `app.js` | Modified — two added lines | 6,103 → 6,203 bytes |
| `claude/travel-stage1-listing-fixture.js` | New — for you to run | 19,803 bytes |
| `claude/newman/travel-stage1-collection.postman_collection.json` | New | 94,261 bytes |
| `claude/newman/travel-stage1.postman_environment.json` | New, gitignored | 1,605 bytes |
| `claude/travel-stage1-changes.diff` | New — full diff of the backend change | 18,157 bytes |
| `claude/travel-stage1-implementation.md` | This document | |

No other file was changed. The other 73 backend source files are byte-identical to their copies in your folder.

## B. Code change

**`app.js`** — exactly these two lines:

```js
const travelRoutes = require("./travel/routes/travelRoutes");   // line 27, after advertisementRoutes
app.use("/api/travel", travelRoutes);                           // line 133, above the 404 handler
```

**`travel/constants/travelTaxonomy.js`** — the 9 groups and 51 entries, verbatim and in order, frozen. Entry keys are the slug of the label. `hasListings` is false for Activities & Experiences and Visa Services. Exports the 7 listable verticals.

**`travel/models/travelListing.js`** — the approved schema: `vertical`, `title`, `providerName`, `description`, `images`, `basePrice`, `discountPrice`, `currency` (INR only), `priceUnit` (4 values), `status`, `isFeatured`, `ownerId` (optional), timestamps. One index: `{ status: 1, vertical: 1, createdAt: -1 }`.

**`travel/controllers/travelController.js`** — three read-only handlers:

| Handler | Behaviour |
|---|---|
| `getTaxonomy` | Returns the static taxonomy; no database access |
| `listListings` | Validates every parameter before any query; active listings only; newest first; `limit` 1–50 (default 10); unsupported parameters → 400 |
| `getListingById` | 400 for a malformed id; 404 for missing or inactive; otherwise the listing |

The public listing is built field by field, so `ownerId`, `status` and `__v` cannot appear. `effectivePrice`, `discountPercent` and `hasDiscount` are computed.

**`travel/routes/travelRoutes.js`** — three GET routes, no auth middleware, no write route.

## C. Fixture safety validation

Static scan of the script: the only write call in the file is one `updateOne(..., { $setOnInsert }, { upsert: true })` on `travellistings`. There is no delete, drop, remove, replace, update-many, bulk, insert or index call.

The script was run offline against an in-memory imitation of the Mongo shell (not a real MongoDB):

| Scenario | Result | Writes | 18 existing collections |
|---|---|---|---|
| Clean database, no flag | Dry run; would insert 15 | 0 | Identical |
| Flag set to the string `"true"` | Still a dry run | 0 | Identical |
| Apply | Inserted 15; RESULT OK; 15 / 14 active / 1 inactive / 5 featured / 6 discounted | 15 upserts on `travellistings` | Identical |
| Paste again without the flag | Dry run (flag had reset itself); 15 already present | 0 | Identical |
| Second apply | Inserted 0; RESULT OK | 0 | Identical |
| 3 rows already present | Inserted the missing 12 | 12 | Identical |
| A fixture id exists with a different price | Stopped; nothing repaired | 0 | Identical |
| A fixture row has an extra field | Stopped | 0 | Identical |
| A non-fixture row is in `travellistings` | Stopped | 0 | Identical |
| Wrong database name | Stopped | 0 | Identical |

All 15 stored rows were then loaded through the real `TravelListing` model: 0 validation errors, and each row has exactly the fields Mongoose itself would store.

## D. Newman collection — exact counts

Counts are taken from a real Newman 6.2.2 run of the built collection (offline, section E), not estimated.

| Folder | Requests | Assertions |
|---|---|---|
| 0 Authentication and baselines of the existing modules | 7 | 22 |
| 1 Taxonomy | 2 | 12 |
| 2 Landing feed | 14 | 112 |
| 3 Featured and deals | 6 | 48 |
| 4 Listing detail | 6 | 31 |
| 5 Invalid requests and absent write routes | 19 | 72 |
| 6 Untouched proof | 7 | 33 |
| **Total** | **61** | **330** |

- 61 test scripts, 1 pre-request script.
- Methods: 57 GET, 2 POST, 1 PUT, 1 DELETE.
- Expected statuses on success: 39 × 200, 16 × 400, 6 × 404.

Folder 5 has 19 requests, not the 9 in the preparation document. Your count of 11 was right for the cases then listed; I added 8 more:

| # | Case | Expected |
|---|---|---|
| X01 | Unknown vertical | 400 |
| X02 | `activities` as vertical | 400 |
| X03 | `visa` as vertical (added) | 400 |
| X04 | Bad `featured` | 400 |
| X05 | Bad `hasDiscount` | 400 |
| X06 | Bad `sort` | 400 |
| X07 | `limit` 0 | 400 |
| X08 | `limit` 51 | 400 |
| X09 | Non-numeric `limit` | 400 |
| X10 | Fractional `limit` (added) | 400 |
| X11 | `page` 0 | 400 |
| X12 | Non-numeric `page` (added) | 400 |
| X13 | Unsupported parameters `from`, `to`, `date` | 400 |
| X14 | Unsupported parameter beside a valid one (added) | 400 |
| X15 | Same parameter twice (added) | 400 |
| X16 | `POST /api/travel/listings` | 404 |
| X17 | `PUT /api/travel/listings/:id` (added) | 404 |
| X18 | `DELETE /api/travel/listings/:id` (added) | 404 |
| X19 | `GET /api/travel` (added) | 404 |

X16–X18 are the only non-GET travel requests. They exist to prove no write route is mounted, and each must be answered by the application's 404 handler. The final feed check (Z01) then confirms the listings are byte-identical to the earlier capture.

The suite changes no data and may be rerun.

## E. Offline simulation

The real `app.js` was started inside my sandbox with its database connection disabled and every model's methods replaced by an in-memory store. The travel rows in that store were produced by running the real fixture script. The real Newman 6.2.2 command-line tool then ran the built collection against that sandbox process.

This exercises real Express routing, the real auth middleware, and the real controllers. It is not MongoDB and not your backend.

| Scenario | Requests sent | Assertions | Failed | Stops at |
|---|---|---|---|---|
| Clean path | 61 | 330 | 0 | — |
| Same process, second run | 61 | 330 | 0 | — |
| Fixture not applied | 10 | 43 | 3 | L01 |
| Only the dry run was done | 10 | 43 | 3 | L01 |
| Stale backend (old `app.js`) | 8 | 31 | 6 | T01 |
| Fixture partly present (9 rows) | 10 | 43 | 3 | L01 |
| An extra non-fixture listing exists | 10 | 43 | 5 | L01 |
| A fixture price was altered | 10 | 43 | 1 | L01 |

In every scenario no write method was reached and no collection's content changed.

To check that the suite can fail, 14 defects were injected into copies of the code, one at a time. All 14 were caught:

| Injected defect | Caught at |
|---|---|
| Feed serves inactive listings | L01 |
| Detail serves an inactive listing | D04 |
| Unknown query parameters ignored | X13 |
| `limit` above 50 accepted | X08 |
| `ownerId` leaks into the response | L01 |
| Feed sorted oldest first | L01 |
| `hasDiscount` filter not applied | F02 |
| Repeated parameter not rejected | X15 |
| Activities marked as listable | T01 |
| A taxonomy label misspelt | T01 |
| A taxonomy entry missing | T01 |
| Malformed id not validated | D06 |
| Discount percent computed wrongly | L01 |
| A POST write route added | X16 |

My first attempt at the misspelt-label defect patched a comment instead of the data, so that run passed; I corrected the injection and it was then caught at T01.

## F. Existing-module regression and preservation

| Check | Result |
|---|---|
| Existing backend source files compared with your folder | 73 identical; only `app.js` differs, by the two approved lines |
| Route table, old `app.js` vs new | 100 entries → 103; the only difference is the three new travel GET routes, registered after every existing route and before the 404 handler |
| Phase 22 final E2E flow, re-simulated on the new tree | 31 requests, 128 assertions, 0 failures |
| Existing endpoints used by the Stage 1 suite through the new `app.js` (login, products, categories, subcategories, dashboard, sales report) | All pass |
| Existing collections after a full simulated run | No content change; no write method reached |
| Model and collection names | `TravelListing` / `travellistings` clash with none of the 18 existing models |
| Earlier Newman assets | None overwritten, none rerun |

## G. Expected database effects

**When the backend is restarted with the new code** (before any fixture): Mongoose creates the empty collection `travellistings` and its one index. Nothing else.

**When the fixture is applied:**

| Item | Effect |
|---|---|
| `travellistings` | +15 documents: 14 active (2 per vertical), 1 inactive |
| Active featured / active discounted | 5 / 6 |
| Any of the 18 existing collections | No change |
| Indexes | None created or dropped by the script |

**When the Newman suite is run:** no change to any collection.

## H. Dry run (read-only)

1. Compass → `seller_dashboard` → "Open MongoDB shell".
2. Paste the entire contents of `claude/travel-stage1-listing-fixture.js` and press Enter.
3. Expect: `[DRY RUN - read only]`, `would insert = 15`, `already present = 0`, `conflicts = 0`, `other documents in travellistings = 0`, and `DRY RUN complete. Nothing was written.`

## I. Apply — not to be run until you authorize it

1. In the same shell, type exactly: `TRAVEL_S1_FIXTURE_APPLY = true` and press Enter.
2. Paste the entire file again and press Enter.
3. Expect: `inserted this run = 15`, `travellistings: total = 15, active = 14, inactive = 1, active featured = 5, active discounted = 6`, every existing collection count equal to before, and `RESULT: OK`.

The flag resets itself to false, so a later paste is a dry run again.

## J. Newman command — not to be run until you authorize it

Preconditions: the backend has been stopped and restarted so that one process with the new code is listening on port 5000, and the fixture has been applied.

From the repository root:

```
npx newman run claude/newman/travel-stage1-collection.postman_collection.json -e claude/newman/travel-stage1.postman_environment.json --bail --reporters cli,json --reporter-json-export claude/newman/travel-stage1-report.json
```

Do not add `--export-environment`. Expected: 61 requests, 330 assertions, 0 failures.

## K. Risks and deviations

**Deviations from the preparation document**

1. The suite is 61 requests and 330 assertions, not "about 40 / 190". The growth is in Folder 5 (19 instead of 9), the landing feed (14 instead of 10), featured/deals (6 instead of 4), detail (6 instead of 4), and the baselines (7 at each end instead of 6 and 5).
2. Sub-subcategories are not in the untouched proof. The existing endpoint lists them only per subcategory, which would take 14 requests at each end. Categories and both sets of subcategories are checked instead.
3. Each fixture row carries the same one-line description stating it is demo content, not a live fare or availability. The preparation table did not show a description.
4. Fixture ids are fixed values of the form `66f0a0000000000000000a01` … `0f`. They appear in the collection (15 fixture ids plus one deliberately unknown id), which is an exception to the earlier "no hardcoded ids" practice; it is needed to test the inactive and unknown-id cases.

**Risks**

1. The fixture was tested against an imitation of the Mongo shell, not MongoDB. The dry run on your database is the real check; it writes nothing.
2. The simulation used an in-memory store. Query behaviour that only real MongoDB has (for example index use) is not covered.
3. The suite's baselines assume the product categories are exactly Electronics and Appliance, with 7 subcategories each. If that is no longer true, it stops in Folder 0 before any travel request.
4. The dashboard comparison is strict. Any order, product or view change made by someone else while the suite runs would fail Z06.
5. The Newman report will contain the seller token. Keep it private.
6. The fixture is insert-only. Removing the 15 rows later needs a separately approved step.
7. A stale Node process would be caught at T01, the eighth request, with nothing changed.
