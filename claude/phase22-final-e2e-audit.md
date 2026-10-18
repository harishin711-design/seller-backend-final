# Phase 22 — Final Appliance Commerce E2E: Read-Only Audit

**Audit only.** No backend file, Newman asset, database record or uploaded file was changed. No API or Newman run was executed. The only file written is this report.

**Basis.** The commerce, product, auth and dashboard files were re-staged from `D:\e-com\seller-backend-final` and compared byte-for-byte with the copies read during Stage 3: none has changed, and the product controller is the Stage 3 version. The Phase 21 E2E collection and the Phase 22 Stage 2 and Stage 3 collections were re-read. Environment files were checked for key names and blank/non-blank only. Newman reports were not opened. MongoDB cannot be read from here; statements about stored data come from your verified runs.

---

## A. Recommendation: GO

No backend change is needed. The final E2E can be prepared as one compact, run-once Newman suite of about 30 requests.

## B. Backend changes required: none

Cart, checkout, order, payment and the sales report never read a category field, and they are unchanged since the Phase 21 E2E passed on them. The Stage 3 detail change is additive.

---

## 1. Commerce contracts confirmed from current code

| Step | Contract |
|---|---|
| Customer login | `POST /api/user/login/request-otp` `{identifier}` returns `otp`; `POST /api/user/login/verify-otp` `{identifier, otp}` returns `token` and `data{id, name, …}`. OTP is single-use. |
| Address | `GET /api/user/addresses` returns the customer's addresses, default first. Checkout needs an address id owned by the customer. |
| Product detail | `GET /api/products/view/:id`, public; increments `viewCount`; returns all product fields plus `specifications` (object or `null`). A customer token additionally writes a Recently Viewed row; a guest or seller token does not. |
| Cart add | `POST /api/user/cart/items` `{productId, quantity}` → 200 with the cart. Adding a product already in the cart increases its quantity. Rejects inactive products and quantities above stock. |
| Cart read | `GET /api/user/cart` → `items[]` (active only), `savedForLater[]`, `summary{activeItemCount, subtotal, discount, totalAmount}`. Creates an empty Cart document if the customer has none. |
| Cart update / remove | `PUT /api/user/cart/items/:itemId` `{quantity}`; `DELETE /api/user/cart/items/:itemId`; `DELETE /api/user/cart` clears active items. |
| Checkout | `POST /api/user/checkout` `{addressId, paymentMethod}`; methods accepted: `cod`, `upi`, `card`. Orders **every** active cart item. Returns 201 with `orders[]`: `orderId, sellerId, orderStatus, paymentMethod, paymentStatus, items, totalAmount, deliveryAddress, platformFee`. |
| Order and payment | One Order and one Payment per seller. Order `pending`. Payment `pending`, `paidAt: null`, for every method including COD. |
| Stock | Guarded atomic decrement before the order is written, with rollback on failure. |
| Cart clearing | Active items removed only after orders and payments are written. |
| Customer order read | `GET /api/user/orders` and `GET /api/user/orders/:orderId` (order plus `paymentMethod`, `paymentStatus`). |
| Seller order read | `GET /api/orders/:orderId`. |
| Sales report | `GET /api/seller/dashboard/sales-report`, newest first, with `pagination.total`; filters `pending`, `cod`. |
| Dashboard | `GET /api/seller/dashboard/overview`: `productStatistics`, `customerStatistics{totalCustomers, totalOrders}`, `revenueStatistics`, `stockAlerts`. Revenue counts only `completed` payments. |

Unchanged limitation: nothing marks a payment completed or moves an order beyond `pending`, so dashboard revenue does not move.

## 2. Fixture strategy — recommendation: one dedicated product (C)

| Option | Assessment |
|---|---|
| Reuse a Stage 2 fixture | Would change a preserved fixture's stock and view count. The Air Fryer also carries the Stage 3 specification and view counts you asked to preserve. A rerun guard would have to be based on orders rather than on the product. |
| **Create one dedicated product** | Deterministic starting stock and price; the five Stage 2 fixtures, their links, advertisements and the Stage 3 specification stay untouched; exact stock assertion; a simple rerun guard by product name. |

**Proposed product**

| Field | Value |
|---|---|
| Name | `Phase 22 E2E Washing Machine` |
| Path | Appliance → Large Appliances → Washing machine (leaf level) |
| Brand | Bosch |
| Actual / discount price | 40000 / 36000 (10% off) |
| Stock | 5 |

No existing fixture uses this name, brand or either price. The Washing machine leaf holds no product today (Stage 2 moved the Fridge there and back), which the suite would confirm before creating anything.

## 3. Phase 21 E2E: what carries over

**Reusable unchanged (category-agnostic):** seller login; customer OTP chain; address discovery; empty-cart precondition; cart, checkout, cart-emptied, customer order, seller order and sales-report assertions; baseline-relative totals; stop-on-first-failure; gate variables on the mutating requests; no cleanup.

**Must change for Appliance:** discovery names (Appliance → Large Appliances → Washing machine); product name, brand, prices; rerun-guard name.

**Assumptions no longer valid, or worth tightening**

- The Phase 21 suite spent five requests proving discount and effective-price filtering. Stage 2 proved that on Appliance, so one composite browse request is enough here.
- Product detail now carries `specifications`; the Phase 21 suite did not look for it.
- The helper code should use the shared-helper form that ran for real in Stage 2 and Stage 3.
- The Phase 21 suite did not check that other products were untouched. This one should fingerprint every existing product before and after, as Stage 2 and Stage 3 did.
- `totalCustomers`: this customer has already ordered from this seller, so the count should not rise. The suite can decide the expected change from the customer's own order history instead of assuming.

**Stage 3 specifications in the final E2E:** treat as independently proven. I recommend only asserting that the detail response has the `specifications` key with value `null` for the new product. That adds no data and also detects a stale server process.

## 4 and 9. Proposed flow and collection design (D)

**Files for the next step**

- `claude/newman/phase22-final-e2e-collection.postman_collection.json`
- `claude/newman/phase22-final-e2e.postman_environment.json`
- `claude/phase22-final-e2e-preparation.md`
- Report path in the command: `claude/newman/phase22-final-e2e-report.json`

| Folder | Requests | Content | Mutation |
|---|---|---|---|
| 0 Authentication and discovery | 7 | Seller login; customer request-otp and verify-otp; address; Appliance; Large Appliances; Washing machine | OTP set and cleared on the customer |
| 1 Guards and baselines | 6 | Cart empty; rerun guard and product fingerprints; Washing machine leaf empty; customer order history; sales-report total; dashboard baseline (opens the create gate) | Empty Cart document only if none exists |
| 2 Create the E2E product | 1 | Create and verify | **Product** |
| 3 Public discovery and detail | 4 | Browse by leaf (exactly this product); browse by Appliance; one composite filter request (brand, price window around 36000, `hasDiscount`, `excludeOutOfStock`); guest detail with `specifications: null` and `viewCount` 1 | **viewCount 0 → 1** |
| 4 Cart | 3 | Add quantity 1; update to quantity 2; gate: cart holds only this product, unit price 36000, total 72000 | **Cart item** |
| 5 Checkout | 2 | COD checkout; cart empty | **Order, Payment, stock −2, cart emptied** |
| 6 Order, stock, seller views | 8 | Seller product read (stock 3); customer order read; customer order list +1; seller order read; sales report (newest row, total +1); sales report `pending` + `cod`; dashboard after; final product list with every pre-existing product unchanged | None |
| **Total** | **about 31** | | |

Estimated assertions: about 140. The exact count will come from the offline simulation when the suite is built.

**Success criteria:** every request passes; exactly one order and one pending COD payment for 72000; stock 5 → 3; cart empty; the order visible to the customer, the seller and the sales report; dashboard `totalOrders` +1 and `totalProducts` +1; revenue fields unchanged; no pre-existing product changed.

**Why quantity 2 through a cart update:** it exercises the cart update endpoint and makes the total (2 × 36000) and the stock change (−2) distinguishable from a single-unit default. Cart item removal is left out; testing it would need a second product in the cart.

## 5. Rerun and partial-run safety (E)

- **Rerun guard:** in folder 1, before any catalog or cart change. The run stops if any product named `Phase 22 E2E Washing Machine` exists. Nothing is deleted.
- **Cart precondition:** the run stops if the cart has any active item, because checkout orders every active item. Nothing is removed.
- **Stop on first failure** in every request, plus `--bail`.
- **Gates:** create, cart add, cart update and checkout take their key ids from variables filled only when the preceding checks passed.
- **No automatic cleanup.**

| Stops… | State left | Response |
|---|---|---|
| Before product creation | Nothing (possibly an empty Cart document) | Fix the cause and run again |
| After product creation, before the cart | The product, stock 5, possibly 1 view | Rerun is blocked. Tell me; options are a short continuation suite or removing the product through the API (it has no advertisement) |
| After the cart add or update | The product and one cart item | Rerun blocked by both guards. Continuation suite, or you clear the cart item and I prepare the product removal |
| After checkout | Product (stock 3), one Order, one pending Payment, empty cart | Do not rerun. The remaining requests are read-only and can be repeated in a read-only follow-up |

## 6. Expected persistent effects of one successful run (F)

| Item | Effect |
|---|---|
| Products | +1 (`Phase 22 E2E Washing Machine`), stock 5 → 3, `viewCount` 1 |
| Orders | +1, `pending`, total 72000, 2 units at 36000 |
| Payments | +1, `cod`, `pending`, `paidAt` null |
| Cart | The customer's cart document, with no active items |
| Sales report | One new row; total +1 |
| Dashboard | `totalOrders` +1; `totalProducts` +1; low-stock count +1 (stock 5 and 3 both count as low); revenue and completed payments unchanged |
| `totalCustomers` | Unchanged if this customer already has an order with this seller, which the suite checks |
| Recently Viewed | None (detail is called without a customer token) |
| Address, accounts | Unchanged; the OTP is set and cleared |
| Unchanged | Categories, all Phase 21 and Phase 22 Stage 2 products, links, advertisements, the Stage 3 specification, existing view counts, uploaded files |

## 7. Test-data prerequisites

- Seller login: present in the gitignored Phase 22 Stage 3 environment file.
- Customer identifier: present in the gitignored Phase 21 E2E environment file, which that suite used successfully.
- Both would be copied file-to-file into the new environment; neither is printed or placed in the collection.
- Address: discovered through the API at run time. The Phase 21 E2E found one.

## 8. Security and artifacts

- `claude/newman/phase22-final-e2e.postman_environment.json` and `claude/newman/phase22-final-e2e-report.json` both match existing `.gitignore` rules.
- The Newman JSON report will contain the seller and customer tokens, the OTP, the customer identifier, name and address. It must stay private.
- `--export-environment` must not be used.
- The collection will contain no credential, token or Authorization literal; this will be checked when it is built.
- All new file names are unused today, so no Phase 21 or Phase 22 collection or report is overwritten.

## 10. Risks and known limitations (I)

1. **Stale server process.** If an old process answers, the guest detail check fails after the product is created (state: product only, no cart or order). Confirm a single current process before running, as you did for the Stage 3 rerun.
2. **Payment limitation.** Payment and order stay `pending`; revenue is not expected to move.
3. **Not covered by design:** ratings and reviews, Delivery Dates, COD eligibility, Top Brands, bestsellers, public advertisement discovery, cart item removal, a second seller.
4. **Low-stock alert.** The new product starts at stock 5, which the dashboard already counts as low stock. If you prefer it not to appear as an alert, a higher starting stock avoids that.
5. **One more Appliance product.** Appliance browse will list six products instead of five. No earlier suite is being rerun.

## Items needing your approval before the Newman assets are built (J)

1. Dedicated product as specified in Section 2 (name, path, brand, prices, stock 5), or different values.
2. Quantity 2 through a cart update (total 72000, stock 5 → 3), or the simpler quantity 1.
3. Specifications in this suite limited to asserting `specifications: null` on the new product, or the seller also adding a specification to it (one more request, one more stored document).
4. Guest product detail (no Recently Viewed row), or detail with the customer token (writes one Recently Viewed row and would add a read of it).
5. Whether to assert that the dashboard revenue fields are **unchanged**, or leave revenue unasserted as in the Phase 21 E2E.
6. The file names in Section 4.
