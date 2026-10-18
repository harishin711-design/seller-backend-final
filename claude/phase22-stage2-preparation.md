# Phase 22 Stage 2 — Appliance Reuse / API Verification: Preparation

**Prepared only. Not run.** No API request, Newman run or database change was made. No product, link, advertisement, order or cart was created. No backend file and no Phase 21 Newman asset was modified.

## Files

| File | Purpose |
|---|---|
| `claude/newman/phase22-stage2-collection.postman_collection.json` | The suite: 124 requests |
| `claude/newman/phase22-stage2.postman_environment.json` | Local, gitignored. Seller login copied file-to-file from the Phase 21 Stage 6 environment; every other value blank |
| `claude/phase22-stage2-preparation.md` | This document |

## Command (run once, from the repository root)

```
npx newman run claude/newman/phase22-stage2-collection.postman_collection.json -e claude/newman/phase22-stage2.postman_environment.json --bail --reporters cli,json --reporter-json-export claude/newman/phase22-stage2-report.json
```

Run it from the repository root: the advertisement media path is relative to it. Do not add `--export-environment`.

Expected on a clean success: **124 requests, 817 assertions, 0 failures.**

## Fixtures the run creates and keeps

| Fixture | Path | Brand | Actual / discount | Stock |
|---|---|---|---|---|
| Samsung Double Door Fridge (Phase 22 S2) | Large Appliances → Fridge | Samsung | 30000 / none | 10 |
| Philips Air Fryer (Phase 22 S2) | Kitchen Appliances → Air fryer | Philips | 10000 / 7500 (25%) | 20 |
| Philips Electric Kettle (Phase 22 S2) | Home Appliances → Kettle | Philips | 2000 / none | 0 |
| Dyson Vacuum Cleaner (Phase 22 S2) | Cleaning, subcategory level | Dyson | 45000 / none | 5 |
| Symphony Air Cooler (Phase 22 S2) | Heating & Cooling → Air cooler | Symphony | 12000 / 10800 (10%) | 7 |

- **Links (2), both inside Appliance:** Air cooler → Home Appliances / Fan (leaf level); Air cooler → Large Appliances (subcategory level).
- **Advertisements (3):** primary on the Fridge; primary on the subcategory-level Vacuum; secondary on the Air cooler through its Fan link.
- No link or advertisement touches Electronics.

## Folder and request breakdown

| Folder | Requests | Assertions | Content |
|---|---|---|---|
| 0 Hierarchy discovery | 12 | 38 | Login; one Appliance and one Electronics root; Appliance's 7 subcategories by name; all 31 leaves by name (7 requests); Electronics still 7 subcategories; Mobile & Accessories still 5 leaves |
| 1 Guards and baselines | 4 | 14 | Rerun guard and product fingerprints; Appliance browse empty; advertisement baseline; Smart Watch link baseline (opens the create gate) |
| 2 Create Appliance fixtures | 6 | 29 | Four leaf-level products, one subcategory-level product, list check |
| 3 Create rejections | 11 | 34 | Cross-category subcategory, leaf from another subcategory, Electronics leaf, Electronics category with Appliance subcategory, unknown category, invalid level, leaf at subcategory level, malformed id, missing leaf, no token, nothing created |
| 4 Update and path validation | 7 | 21 | Move Fridge to another leaf and back (product and dashboard endpoints); two partial updates that would break the chain; leaf id on the subcategory-level product; non-category update; read-back |
| 5 Public browse and filters | 49 | 485 | Category / subcategory / leaf; isolation from Electronics; brand; effective price; discount filter and ordering; zero stock; sort; invalid and nonexistent ids; product read errors; search |
| 6 Secondary category links | 19 | 130 | Create both links; duplicate, equals-primary, wrong-leaf and cross-category rejections; public list; browse through each link; dedupe; same-path rule; aggregation path; primary-equals-link 409; Electronics still clean |
| 7 Advertisements | 8 | 26 | Two primary, one secondary; three path rejections; no token; list check |
| 8 Protections | 4 | 12 | Link delete, product delete (primary and secondary ad) and primary-path change each return 409 |
| 9 Final state | 4 | 28 | Product count baseline + 5; every pre-existing product unchanged; fixture final state; Air cooler has 2 links; Smart Watch links unchanged; Appliance lists exactly five |
| **Total** | **124** | **817** | 31 POST, 82 GET, 8 PUT, 3 DELETE |

All three DELETE requests and five of the eight PUT requests are expected to be rejected. The three PUT requests that succeed change only Phase 22 fixtures (Fridge leaf moved and restored; Kettle colour).

## Safety design

1. **Stop on first failure.** Every request ends by cancelling the rest of the run if any of its checks failed, including the 5xx check. `--bail` does the same at Newman level.
2. **Rerun guard (G01).** Stops before creating anything if any product whose name contains `(Phase 22 S2)` exists. It also requires the four Phase 21 Stage 1 products and the E2E product to be present, exactly one each.
3. **Empty-scope guard (G02).** Appliance browse must return nothing before the run. This is what lets later assertions check exact row sets inside Appliance.
4. **Create gate.** The five product creates, both link creates and the three advertisement creates take their category id from a variable that is filled only when every guard passed. With the gate closed the API rejects them with 400.
5. **Dependency gates on rejection tests.** A test that expects a 409 because of an earlier link or advertisement takes its target id from a variable set only when that earlier request succeeded. If the earlier request was lost, the test hits no valid target and cannot delete or move a fixture.
6. **No customer, cart, checkout, order or product-view request** is in the suite.

## Shared test helper

To keep the file small, the common test code (failure tracking, the stop-on-failure call, the 5xx check and the browse assertions) is stored once in a collection variable named `helpers`. Each request's test script loads it with `eval(pm.collectionVariables.get('helpers'))`. The helper is a single function expression that returns its tools, so it does not depend on variables leaking out of `eval`. If a Newman version could not load it, the first request's script would error and `--bail` would stop the run before anything is created.

## Variables

- **Supplied in the environment:** `sellerLoginEmail`, `sellerLoginPassword`.
- **Discovered (blank on disk):** `token`, `sellerId`, `applianceId`, `electronicsId`, `mobileSubId`, `mobilePhoneLeafId`, the seven Appliance subcategory ids (`homeSubId`, `kitchenSubId`, `largeSubId`, `cleaningSubId`, `heatingSubId`, `personalSubId`, `builtinSubId`) and seven leaf ids (`kettleLeafId`, `fanLeafId`, `fryerLeafId`, `fridgeLeafId`, `washingLeafId`, `vacuumLeafId`, `coolerLeafId`).
- **Baselines:** `baselineProductCount`, `baselineFingerprints`, `baselineAdIds`, `watchProductId`, `baselineWatchLinkCount`.
- **Created during the run:** `fixtures`, `fridgeId`, `fryerId`, `kettleId`, `vacuumId`, `coolerId`, `fanLinkId`, `largeLinkId`, `fridgeAdId`, `vacuumAdId`, `coolerAdId`.
- **Gates:** `gApplianceId`, `g_fanLinkId`, `g_largeLinkId`, `gLinkedCoolerId`, `gLinkedApplianceId`, `gAdOn_fridgeId`, `gAdOn_vacuumId`, `gAdOn_coolerId`, `gAdOnFanLinkId`.

47 environment keys in total; only the two login values are non-blank. `token` is blanked again by the last request.

## Offline validation

| Check | Result |
|---|---|
| Both files parse as JSON | Yes |
| Requests / unique names | 124 / 124 |
| Script syntax errors (124 test scripts, 11 pre-request scripts, 1 shared helper) | 0 |
| Structure problems (URL, query, body, header, test script, stop helper) | 0 |
| Variables referenced but missing from the environment | None |
| Variables referenced but never set | None |
| Credential, token or Authorization literal in the collection | None |
| Hardcoded Mongo ids | Only the all-zero "nonexistent" id. The media file name contains an id-like string. |
| Product names in request bodies | All carry `(Phase 22 S2)` |
| Link creates that point at Electronics and expect success | 0 |
| Multipart media path | `uploads/advertisements/6a4b3fde790cd7b29af7d026-1790161015456-783722755.png`; present in your folder; one `media` file field on each of the 7 advertisement requests |
| Environment and report paths covered by `.gitignore` | Yes |

**Simulation.** Every request was also run, in order, through the real controller functions from your current backend files, with the database replaced by an in-memory stand-in. That is not MongoDB, Express or Newman.

| Scenario | Requests sent | Assertions | Failures | Documents created |
|---|---|---|---|---|
| Clean success | 124 | 817 | 0 | 5 products, 2 links, 3 advertisements |
| Rerun on the same data | 13 | 42 | 1 (G01) | none |
| Appliance not empty beforehand | 14 | 45 | 1 (G02) | none |
| A Phase 21 fixture missing | 13 | 42 | 1 (G01) | none |
| Last guard request lost | 17 | 52 | stops at C06 | none (creates rejected by the gate) |
| Link request K02 lost | 93 | 630 | stops at K04 | 5 products, 1 link |
| Advertisement A01 or A03 lost | 116 | 774 | stops at A08 | 5 products, 2 links, 2 advertisements |
| Create C03 lost | 22 | 76 | stops at C06 | 4 products |

In every scenario the categories and all pre-existing products were byte-identical before and after, and no link crossed into Electronics. In the success run the response codes were 76 × 200, 10 × 201, 26 × 400, 2 × 401, 3 × 404, 7 × 409.

## Persistent effects when the suite is run successfully

- **Database:** 5 products, 2 category links, 3 active advertisements. Nothing else is written.
- **Files:** 3 new image files in `uploads/advertisements/` (about 1.9 MB each). The three rejected advertisement requests also upload the file; the API deletes those again.
- **Seller dashboard:** product counts rise by 5; the Kettle appears as a no-stock alert.
- **Public browse:** Appliance lists five products. Queries with no category (for example `brand=Philips` or `hasDiscount=true`) now also return Phase 22 products.
- **Unchanged:** categories, every Phase 21 product including the E2E product, existing links and advertisements, orders, payments, carts, seller and customer data, view counts.

## If the run fails part-way

The fixtures created up to that point stay, and the rerun guard blocks a second run. Tell me where it stopped; the remainder can be prepared as a short continuation suite, or the partial fixtures removed through the API, whichever you prefer. Neither is prepared now.

## Remaining risks

1. **Baseline assumption.** G01 requires the five Phase 21 product names to exist exactly once. If any was renamed or removed, the run stops there with nothing created.
2. **Shared helper loaded with `eval`.** Verified only in the offline simulation, not in Newman itself. The failure mode is a script error on the first request, which stops the run with nothing created.
3. **`skipRequest` support.** Closed gates also call Newman's request-skip function where the installed version has it. Where it does not, the request is still sent and rejected by the API; the simulation covered the skip path, and the rejection path relies on the API's own validation.
4. **Report contents.** The Newman JSON report will contain the seller token. Its path is gitignored.
5. **Not covered here:** a second seller, a `discountPrice` at or above `actualPrice`, product deletion on Appliance (by your decision), and anything customer-side.

## What a successful run adds to real-API evidence

- All 31 Appliance leaves read through the API.
- Zero-stock exclusion against a real product (the last open Phase 21 Stage 6 fixture gap).
- Ordering between two different real discounts.
- The Phase 21 product, link and advertisement code working unchanged on a second root category.
