# Phase 21 — E2E Commerce Verification: Preparation

**Prepared only. Not run.** No API call, Newman run, OTP request or MongoDB change was made. No backend file, seed script, live Postman item or Stage 1–6 asset was modified.

## Files

| File | Purpose |
|---|---|
| `claude/newman/phase21-e2e-commerce-collection.postman_collection.json` | The suite: 30 requests (6 POST, 24 GET) |
| `claude/newman/phase21-e2e-commerce.postman_environment.json` | Local, gitignored. Holds the seller login and the customer identifier; every other value is blank |
| `claude/phase21-e2e-commerce-preparation.md` | This document |

## Command (run once, from the repository root)

```
npx newman run claude/newman/phase21-e2e-commerce-collection.postman_collection.json -e claude/newman/phase21-e2e-commerce.postman_environment.json --bail --reporters cli,json --reporter-json-export claude/newman/phase21-e2e-commerce-report.json
```

Do not add `--export-environment`. Before running, open the environment file locally and confirm `customerIdentifier` is the preserved test customer (it was prefilled from the identifier saved in your Postman `login/request-otp` request).

## Contracts confirmed from current code (re-read 2026-10-02; no file changed since the audit)

- `POST /api/seller/login` → `token` at top level.
- `POST /api/user/login/request-otp` `{identifier}` → `{success, otp}`; `POST /api/user/login/verify-otp` `{identifier, otp}` → `{token, data:{id, name, ...}}`. OTP is single-use.
- `GET /api/user/addresses` → `data[]`, default address first.
- `GET /api/user/cart` → `data.items[]` (active only), `data.savedForLater[]`, `data.summary{activeItemCount, subtotal, discount, totalAmount}`. Creates an empty Cart document if the user has none.
- `POST /api/products` body uses `productName`, `quantity`, `subsubcategoryId`; response `data` is the Product (`name`, `stock`, `subSubCategoryId`, `viewCount`).
- `GET /api/products/view/:id` increments `viewCount` atomically; without a token no Recently Viewed row is written.
- `POST /api/user/cart/items` `{productId, quantity}` → 200 with the cart.
- `POST /api/user/checkout` `{addressId, paymentMethod}` → 201 `data.orders[]` with `orderId, sellerId, orderStatus, paymentMethod, paymentStatus, items, totalAmount, deliveryAddress, platformFee`. Orders every active cart item; Payment is created `pending` with `paidAt: null`.
- `GET /api/user/orders/:orderId` → Order plus `paymentMethod`, `paymentStatus`.
- `GET /api/seller/dashboard/sales-report` → `data.rows[]` newest first (`orderId, productDetails, customerName, paymentMode, paymentStatus, orderStatus, totalAmount`) and `data.pagination.total`.
- `GET /api/orders/:orderId` (seller) and `GET /api/seller/dashboard/overview` (`customerStatistics.totalOrders`).

## Ordered flow

| # | Request | Auth | Changes data |
|---|---|---|---|
| 01 | Seller login | – | No |
| 02 | Customer request-otp | – | Sets the OTP on the customer record |
| 03 | Customer verify-otp | – | Clears the OTP |
| 04 | Discover delivery address | Customer | No |
| 05–07 | Discover Electronics → Mobile & Accessories → Mobile Phone | Public | No |
| 08 | PRECONDITION: cart is empty | Customer | Creates an empty Cart document if none exists |
| 09 | RERUN GUARD: no E2E product exists | Seller | No |
| 10 | Baseline sales-report total | Seller | No |
| 11 | Baseline dashboard order count; opens the create gate | Seller | No |
| 12 | **Create the E2E product** | Seller | **Product** |
| 13 | `hasDiscount=true` + Mobile Phone → product | Public | No |
| 14 | `hasDiscount=true` → product | Public | No |
| 15 | Price window 69999–70001 → product | Public | No |
| 16 | Price window 80000–80000 + Mobile Phone → product absent | Public | No |
| 17 | `sort=discountDesc` + Mobile Phone → product, ordered | Public | No |
| 18 | Browse by Electronics | Public | No |
| 19 | Browse by Mobile Phone | Public | No |
| 20 | Product detail | Public | **viewCount 0 → 1** |
| 21 | **Add to cart**, quantity 1 | Customer | **Cart item** |
| 22 | GATE: cart holds only the E2E product; opens the checkout gate | Customer | No |
| 23 | **Checkout (COD)** | Customer | **Order, Payment, stock −1, cart emptied** |
| 24 | Cart is empty | Customer | No |
| 25 | Stock 5 → 4 | Seller | No |
| 26 | Customer reads the order | Customer | No |
| 27 | Sales report (no filter) | Seller | No |
| 28 | Sales report `filter=pending&paymentMode=cod` | Seller | No |
| 29 | Seller reads the order | Seller | No |
| 30 | Dashboard order count +1; scrubs tokens from the run environment | Seller | No |

Expected on a clean success: **30 requests, 133 assertions, 0 failures.**

## Dedicated product

| Field | Value |
|---|---|
| productName | `Phase 21 E2E iPhone 15 Plus` |
| Path | Electronics → Mobile & Accessories → Mobile Phone, `categoryLevel: "subSubCategory"` |
| brand | Apple |
| quantity (stock) | 5 |
| actualPrice | 80000 |
| discountPrice | 70000 (12.5% off) |
| size / color | N/A / Blue |

Neither price equals an existing fixture's price (74999, 41900, 99990, 72990).

## Safety design

Three layers stop the run from mutating data after a failure:

1. **Stop on any failed check.** Every request ends by cancelling the rest of the run if any of its assertions failed (including the 5xx check).
2. **Gate variables.** The three mutating requests take their key ids from variables that are only filled when the preceding checks passed. If a gate is closed the request body carries an empty id and the API rejects it with 400 before changing anything (and the request is skipped where the Newman version supports it).
   - Create product (12) needs the gate opened by request 11, which requires every discovery, the empty-cart precondition and the rerun guard to have passed.
   - Add to cart (21) needs the product to have been created and fully verified.
   - Checkout (23) needs request 22 to have proven the cart holds exactly the E2E product.
3. **`--bail`** in the command stops Newman on the first failure or request error.

**Cart precondition (08).** If the cart has any active item the run fails and stops. Nothing is removed. Saved-for-later items are ignored because checkout does not order them.

**Rerun guard (09).** If a product named `Phase 21 E2E iPhone 15 Plus` already exists for the seller, the run fails and stops before creating anything. Nothing is deleted. This also blocks a rerun after a partial run that got as far as creating the product.

## If the run fails

| Failure point | State left behind | Rerun |
|---|---|---|
| Before request 12 | Nothing, apart from a possibly new empty Cart document | Safe after fixing the cause |
| After 12, before 21 | The E2E product (stock 5); possibly viewCount 1 | Blocked by the rerun guard; needs your decision |
| After 21, before 23 succeeds | The E2E product and one item in the customer's cart | Blocked by both guards; needs your decision |
| After 23 | Product (stock 4), Order, pending Payment, emptied cart | Do not rerun; later read-only checks can be repeated manually |

## Payment limitation preserved

Asserted: order `pending`, payment `pending`, method `cod`. Not asserted anywhere: `totalRevenue`, `totalCompletedPayments`, `paidAt`, `paymentMode=prepaid`, or any later order status.

## Real-fixture limitations this run closes

- `hasDiscount=true` returning a real discounted product (13, 14).
- Effective price uses `discountPrice` when one exists (15, and cart/checkout price in 21–23).
- Price filtering uses `discountPrice`, not `actualPrice` (15 includes, 16 excludes).
- `sort=discountDesc` ordering with a real non-zero discount (17).

Still open afterwards: zero-stock exclusion, a product whose `discountPrice` ≥ `actualPrice`, a second seller, inactive-product exclusion from browse.

## Secrets

- The collection contains no credential, identifier, token or OTP.
- The OTP is read from the `request-otp` response, held in the run environment only until `verify-otp`, then blanked.
- The Newman JSON report will contain the tokens, the OTP, the customer identifier and the customer's name/address as sent and received. Its path matches `claude/newman/*report.json` in `.gitignore`; the environment file matches `claude/newman/*.postman_environment.json`. No `.gitignore` change is needed.
