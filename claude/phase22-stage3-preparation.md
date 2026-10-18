# Phase 22 Stage 3 — Public Product Specifications: Implementation and Test Preparation

**Implemented and prepared. Not run.** The backend change is saved in your folder. No API request, Newman run or database change was made.

## Backend change

**One file modified: `product/controllers/productController.js`** (diff: `claude/phase22-stage3-changes.diff`).

- Imports the Specification model from `../../specification/models/specification`.
- In `viewProduct`, after the active product has been found and after the existing Recently Viewed step, looks up `Specification.findOne({ productId })` selecting only `specifications`.
- The response `data` becomes every existing product field plus `specifications`.

No schema, index, route, middleware or `app.js` change. No other handler was touched.

## Public detail behaviour (`GET /api/products/view/:id`)

| Case | Response |
|---|---|
| Active product with a Specification | 200; `data` = all product fields as before + `specifications` (the seller-entered object, including nested objects and lists) |
| Active product without a Specification | 200; same, with `specifications: null` |
| Malformed id | 400 `Invalid product id` (unchanged; Specification not queried) |
| Missing or inactive product | 404 `Product not found` (unchanged; Specification not queried; no view counted) |
| Database error | 500 `Server error while fetching product` (unchanged contract) |

- Never returned: the Specification document's `_id`, `productId`, `sellerId`, `createdAt`, `updatedAt`, `__v`.
- Unchanged: `success` / `message`, the single `viewCount` increment per call, Recently Viewed recording for an identified customer, and the public (no token) access rule.
- Edge case seen in simulation: a Specification created with an empty object comes back as `null`, because Mongoose does not keep an empty object by default.

## Pre-existing issue recorded, not changed

Deleting a product does not delete its Specification document, so the specification is left orphaned. It is never shown publicly, because detail returns 404 for a missing product. Left as it is by your decision.

## Files

| File | Status |
|---|---|
| `product/controllers/productController.js` | Modified |
| `claude/phase22-stage3-changes.diff` | New |
| `claude/newman/phase22-stage3-collection.postman_collection.json` | New |
| `claude/newman/phase22-stage3.postman_environment.json` | New, gitignored; seller login copied file-to-file from the Stage 2 environment; token blank |
| `claude/phase22-stage3-preparation.md` | New (this document) |

## Before running

Restart the backend so it loads the changed controller. If the old code is still running, the suite stops at request A01 with nothing created (one view is counted on the Air Fryer); it can then be run again after the restart.

## Command (run once, from the repository root)

```
npx newman run claude/newman/phase22-stage3-collection.postman_collection.json -e claude/newman/phase22-stage3.postman_environment.json --bail --reporters cli,json --reporter-json-export claude/newman/phase22-stage3-report.json
```

Do not add `--export-environment`. Expected on a clean success: **30 requests, 124 assertions, 0 failures.**

## Fixtures used (existing Stage 2 products; none created)

- With specifications: `Philips Air Fryer (Phase 22 S2)`
- Without specifications: `Samsung Double Door Fridge (Phase 22 S2)`

Specification the suite stores on the Air Fryer (test values): Brand, Model Number, Manufacturer, Country of Origin, Included Components (a list), Part Number, Importer, Capacity, Item Dimensions (a nested object); then a merge that changes Capacity and adds Warranty.

## Folder and request breakdown

| Folder | Requests | Assertions | Content |
|---|---|---|---|
| 0 Setup, guards and baselines | 5 | 17 | Login; find both fixtures and record baselines; Appliance id; rerun guard (Air Fryer has no specification); Fridge has none |
| 1 Detail before any specification | 1 | 7 | Guest detail of the Air Fryer returns `specifications: null` |
| 2 Seller creates the specification | 3 | 10 | Create (201); duplicate (409); seller read-back |
| 3 Public detail exposes the object | 4 | 25 | Guest detail equals the stored object with no metadata; seller merge; guest detail shows the merge; detail with the seller token equals the guest response |
| 4 Product without a specification | 1 | 7 | Guest detail of the Fridge returns `null` |
| 5 Invalid product ids | 2 | 8 | Nonexistent (404) and malformed (400), no data |
| 6 Seller routes stay protected | 8 | 26 | Read, create, update, delete without a token (401); create on a nonexistent product (404), malformed id (400), missing body (400); nothing changed |
| 7 Unchanged shapes and accounting | 6 | 24 | Browse and search rows have no `specifications`; seller reads unchanged with view counts exactly +4 and +1; every other product untouched; Fridge still has no specification |
| **Total** | **30** | **124** | 7 POST, 20 GET, 2 PUT, 1 DELETE |

Each detail check asserts: status and message; every existing product field present with its earlier value (only `viewCount` and `updatedAt` may differ); the key set is exactly the product fields plus `specifications`; the exact `specifications` value; and the exact view count.

Of the write requests, only two change data: the specification create and the specification merge. The single DELETE is sent without a token and is expected to be rejected.

## Safety design

- Stop on first failure in every request, plus `--bail`.
- Rerun guard (S04): the run stops before creating anything if the Air Fryer already has a specification.
- Create gate: the create request takes its target from a variable filled only when all guards passed; the duplicate, merge and missing-body requests take theirs from a variable filled only when the create succeeded.
- No customer token is used, so Recently Viewed is never written.
- No Phase 21 product is viewed.

## Offline validation

| Check | Result |
|---|---|
| `node --check` on the changed controller | OK |
| Files differing from the pre-change baseline | Only `product/controllers/productController.js` |
| Collection and environment parse as JSON | Yes |
| Requests / unique names | 30 / 30 |
| Script syntax errors (30 test scripts, 2 pre-request scripts, 1 shared helper) | 0 |
| Request structure problems | 0 |
| Variables missing from the environment, or never set | None |
| Credential, token or Authorization literal in the collection | None |
| File uploads, or writes to products, links, advertisements, carts, orders | None |
| Environment and report paths covered by `.gitignore` | Yes |

**Simulation.** The suite was run, in order, through the real controller functions with the database replaced by an in-memory stand-in (not MongoDB, Express or Newman).

| Scenario | Requests sent | Result | Data written |
|---|---|---|---|
| Changed backend, clean run | 30 | 124 assertions, 0 failures | 1 Specification; Air Fryer views +4; Fridge views +1 |
| Rerun on the same data | 4 | Stops at the rerun guard | None |
| Air Fryer already has a specification | 4 | Stops at the rerun guard | None |
| Last guard request lost | 7 | Create rejected by the gate | 1 view |
| Create request lost | 8 | Stops at the duplicate test | 1 view |
| Old (pre-change) backend | 6 | Stops at A01: no `specifications` key | 1 view |

**Offline-only cases** (16 direct checks on the changed controller, all passed), including:
- inactive product with a specification returns 404, the Specification is never queried and no view is counted;
- a second seller's read, update, delete and create on another seller's product all return 404 and change nothing;
- an identified customer's view still records Recently Viewed once; a guest's does not;
- the response equals the previous product JSON plus the one new key, with the Specification queried exactly once;
- browse, search, seller read and seller list carry no `specifications` key.

**Regression on the changed backend:** the Phase 22 Stage 2 suite re-simulated at 124 requests / 817 assertions / 0 failures. Phase 21 harnesses: Stage 1 40/40, Stage 2 25/25, Stage 3 41/41, Stage 4 33/33, Stage 6 59/59, Stage 5 19/20 (the same known difference as before: it asserts the pre-Stage-6 no-filter message).

## Persistent effects of a successful run

- One Specification document on the Air Fryer (with the merged content).
- `viewCount` +4 on the Air Fryer and +1 on the Fridge, with `updatedAt` changed on both by the existing detail behaviour.
- Nothing else: no product, category link, advertisement, order, payment, cart or uploaded file.

## Remaining risks

1. **Server restart needed.** Covered above; the failure mode is a clean stop.
2. **Empty-object edge case** (`null` instead of `{}`) was observed only in the simulation.
3. **Shared helper loaded with `eval`**, the same mechanism the Stage 2 suite used in its real run.
4. **Report contents.** The Newman JSON report will contain the seller token; its path is gitignored.
5. **Everything a seller stores in a specification is now public** for active products. There is no per-key private flag.
