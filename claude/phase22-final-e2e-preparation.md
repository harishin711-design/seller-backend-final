# Phase 22 — Final Appliance Commerce E2E: Preparation

**Prepared only. Not run.** No API request, Newman run, OTP request or database change was made. No backend file and no earlier Phase 21 or Phase 22 asset was modified.

## Files

| File | Purpose |
|---|---|
| `claude/newman/phase22-final-e2e-collection.postman_collection.json` | The suite: 31 requests |
| `claude/newman/phase22-final-e2e.postman_environment.json` | Local, gitignored. Seller login and customer identifier copied file-to-file from existing gitignored environment files; tokens and OTP blank |
| `claude/phase22-final-e2e-preparation.md` | This document |

## Command (for later approval; run once, from the repository root)

```
npx newman run claude/newman/phase22-final-e2e-collection.postman_collection.json -e claude/newman/phase22-final-e2e.postman_environment.json --bail --reporters cli,json --reporter-json-export claude/newman/phase22-final-e2e-report.json
```

Do not add `--export-environment`. Before running, confirm that exactly one current backend process is listening on port 5000.

Expected on a clean success: **31 requests, 128 assertions, 0 failures** (31 test scripts, 5 pre-request scripts; 29 responses with status 200 and 2 with 201).

## Dedicated product

| Field | Value |
|---|---|
| Name | `Phase 22 E2E Washing Machine` |
| Path | Appliance → Large Appliances → Washing machine, `categoryLevel: subSubCategory` |
| Brand | Bosch |
| actualPrice / discountPrice | 40000 / 36000 |
| Starting stock | 5 |
| Purchase | add 1, update to 2; total 72000; final stock 3 |

## Folder and request breakdown

| Folder | Requests | Assertions | Content | Changes data |
|---|---|---|---|---|
| 0 Authentication and discovery | 7 | 22 | Seller login; customer request-otp and verify-otp; address; Appliance; Large Appliances; Washing machine | OTP set and cleared on the customer |
| 1 Guards and baselines | 6 | 21 | Cart has no active item; rerun guard and fingerprint of every product; Washing machine leaf lists nothing; customer order history; sales-report total; dashboard baseline (opens the create gate) | No |
| 2 Create the dedicated product | 1 | 6 | Create and verify every field | **Product** |
| 3 Public discovery and guest detail | 4 | 15 | Leaf browse (exactly this product); Appliance browse; one composite filter request; guest detail with `specifications: null` and `viewCount` 1 | **viewCount 0 → 1** |
| 4 Cart | 3 | 12 | Add quantity 1; update to 2; gate read (unit 36000, total 72000, only item) | **Cart item** |
| 5 Checkout | 2 | 11 | COD checkout; cart empty | **Order, Payment, stock −2, cart emptied** |
| 6 Final read-only verification | 8 | 41 | Stock 3; customer order and order list; seller order; sales report twice; dashboard accounting; final product fingerprints | No |
| **Total** | **31** | **128** | 6 POST, 24 GET, 1 PUT | |

The composite filter request is `categoryId=Appliance`, `brand=Bosch`, `minPrice=35999`, `maxPrice=36001`, `hasDiscount=true`, `excludeOutOfStock=true`, `sort=discountDesc`.

## Dashboard and low-stock assertions

Derived from `getDashboardOverview` and the order of requests, not assumed.

- The dashboard classifies each of the seller's products by current stock: 0 is "No Stock", 1 to 5 is "Low Stock", above 5 is "In Stock".
- The baseline (B06) is captured **before** the product exists. The final read (G07) happens after checkout, when the product has stock 3.
- So, relative to that baseline, the new product adds exactly one low-stock product. It never appears in the baseline at stock 5, because the baseline precedes its creation.

| Field | Assertion | Reason |
|---|---|---|
| `totalProducts`, `activeProducts` | baseline + 1 | One active product created |
| `inactiveProducts` | unchanged | |
| `lowStockProducts` | baseline + 1 | The new product at stock 3; no other product's stock changes |
| `inStockProducts`, `noStockProducts` | unchanged | |
| `stockAlerts.lowStock` | Contains the E2E product exactly once with quantity 3; it was not in the baseline; every earlier entry still listed; length baseline + 1 | |
| `stockAlerts.noStock` | Same ids as the baseline; does not contain the E2E product | |
| `totalOrders` | baseline + 1 | |
| `totalCustomers` | baseline + 0 or + 1, decided at run time from the customer's own order history (B04) | The count is of distinct customers |
| `totalRevenue`, `totalCompletedPayments` | **unchanged** | The payment is `pending`; nothing completes it |
| `totalViews` | baseline + 1 | The one guest detail call |

B06 also checks that the dashboard's product count equals the seller product list read in B02, so both baselines describe the same moment. The final fingerprint check (G08) proves no other product's stock changed, which is what makes the + 1 exact.

## Expected persistent effects of one successful run

| Item | Effect |
|---|---|
| Products | +1 (`Phase 22 E2E Washing Machine`), stock 3, `viewCount` 1 |
| Orders | +1, `pending`, 2 units at 36000, total 72000 |
| Payments | +1, `cod`, `pending`, `paidAt` null |
| Cart | The customer's cart, with no active items |
| Sales report | One new row; total +1 |
| Dashboard | As in the table above; revenue unchanged; the product shows as a low-stock alert |
| Customer | OTP set and cleared; nothing else |
| Not written | Specification, Recently Viewed, category link, advertisement, uploaded file, address |
| Unchanged | Categories; every Phase 21 and Phase 22 Stage 2 product, their view counts and stock; links; advertisements; the Stage 3 specification |

## Rerun guard

B02 stops the run if any product named exactly `Phase 22 E2E Washing Machine` exists. Nothing is deleted. In simulation, a rerun after a successful run sent 9 requests, made no mutating call, and left the database unchanged.

Other stops before any catalog, cart or order change: a non-empty cart (B01) and an occupied Washing machine leaf (B03).

## Gates

| Request | Takes its target from | Filled only on success of |
|---|---|---|
| C01 create product | `gApplianceId` | B06 (all guards and baselines passed) |
| E01 cart add | `gCartProductId` | D04 (product created, discovered and detail verified) |
| E02 cart update | `gCartItemId` | E01 |
| F01 checkout | `gCheckoutAddressId` | E03 (cart holds only the E2E product at quantity 2) |

A closed gate means the request carries an empty id. It is skipped where Newman supports request skipping; otherwise the API rejects it (400 or 404) without changing data. Both paths were simulated. Every request also stops the run on any failed check, and the command uses `--bail`.

## Partial-run behaviour and recovery

No recovery action is automatic.

| Run stops… | State left | Rerun | Recovery to choose from |
|---|---|---|---|
| Before C01 | Nothing changed | Allowed | Fix the cause and run again |
| After C01, before the cart (includes a stale backend failing D04) | The product, stock 5, 0 or 1 view | Blocked by B02 | A short continuation suite from the cart step, or removing the product through the seller API (it has no advertisement) and starting again |
| After E01 or E02 | The product and one cart item (quantity 1 or 2) | Blocked by B01 and B02 | A continuation suite from the cart gate, or you approve clearing that cart item and removing the product through the API |
| After F01 | Product stock 3, one Order, one pending Payment, empty cart | Blocked; must not be rerun | The remaining requests are read-only; a read-only follow-up can repeat them |

Simulated lost requests:

| Lost request | Result | Mutations that had happened |
|---|---|---|
| B06 | Create skipped or rejected | None |
| C01 | Stops at D01 | None |
| D04 | Cart add and update skipped | Product only |
| E01 | Update skipped; stops at E03 | Product, 1 view |
| E02 | Stops at E03 | Product, 1 view, cart quantity 1 |
| E03 | Checkout skipped or rejected | Product, 1 view, cart quantity 2 |
| F01 | Stops at F02 | Product, 1 view, cart quantity 2; no order |

In none of these did a later mutating request execute.

## Offline validation

| Check | Result |
|---|---|
| Collection and environment parse as JSON | Yes |
| Requests / unique names | 31 / 31 |
| Test scripts / pre-request scripts | 31 / 5 |
| Script syntax errors (including the shared helper) | 0 |
| Request structure problems | 0 |
| Variables referenced but missing from the environment | None |
| Variables read but never set and not supplied | None |
| Supplied value, JWT, Authorization or OTP literal in the collection | None |
| Hardcoded Mongo ids | None |
| File uploads; specification, advertisement, link, Recently Viewed or DELETE requests | None |
| Environment at rest | 26 keys; only the two seller login values and the customer identifier are non-blank |

**Simulation.** Every request was run, in order, through the real controller functions of the current backend, with the database replaced by an in-memory stand-in and the two login endpoints faked. That is not MongoDB, Express or Newman.

| Scenario | Requests sent | Result |
|---|---|---|
| Clean run | 31 | 128 assertions, 0 failures; mutating calls only at C01, D04, E01, E02, F01 |
| Rerun after success | 9 | Stops at B02; no mutation |
| E2E product already present | 9 | Stops at B02; no mutation |
| Cart not empty | 8 | Stops at B01; no mutation |
| Washing machine leaf occupied | 10 | Stops at B03; no mutation |
| Customer with no earlier order | 31 | 128 assertions, 0 failures (`totalCustomers` + 1 branch) |
| Stale (pre-Stage-3) backend | 18 | Stops at D04; product created, no cart, no order |

In every scenario the categories, every other product, links, advertisements, specifications, user and address were byte-identical before and after, and no Recently Viewed write occurred.

**Assets and backend unchanged.** The Stage 2 and Stage 3 collections in your folder are byte-identical to their validated copies. The backend files in your folder are byte-identical to the tree tested in Stage 3.

## Security

- The environment and the report path both match existing `.gitignore` rules.
- The Newman JSON report will contain the seller and customer tokens, the OTP, and the customer's identifier, name and address. Keep it private.
- The last request blanks the tokens, the customer name and the address snapshot in the run environment.
- No existing collection, environment or report uses any of the new file names.

## Known limitations

1. Payment and order stay `pending`; revenue does not move. The suite asserts exactly that.
2. A stale backend is detected only at D04, after the product exists.
3. The shared helper is loaded the same way as in the Stage 2 and Stage 3 suites, which ran for real.
4. Not covered by design: ratings and reviews, Delivery Dates, COD eligibility, Top Brands, bestsellers, public advertisement discovery, cart item removal, a second seller.
