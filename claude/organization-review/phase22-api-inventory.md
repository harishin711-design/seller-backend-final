# Phase 22 API Inventory: Final Appliance Commerce E2E

**Source files (inspected, not modified, not executed):**

- `claude/newman/phase22-final-e2e-collection.postman_collection.json` (collection `Phase 22 - Final Appliance commerce E2E`)
- `claude/newman/phase22-final-e2e.postman_environment.json` (environment `Phase 22 - Final E2E (local)`; variable names only)

The data in this document was extracted programmatically from the collection JSON and cross-checked against the route and controller files. Nothing was sent to the API.

---

## 1. Summary

| Item | Value |
|---|---|
| Folders | **7** |
| Requests | **31**: 6 POST, 24 GET, 1 PUT |
| Automated assertions | **128**: 31 test scripts; each includes the shared `No 5xx server error` check |
| Pre-request scripts | 5 (A01 resets the run state; C01, E01, E02, F01 are gates) |
| Expected status codes | 29 × 200, 2 × 201 (C01, F01) |
| Base URL | Hard-coded `http://localhost:5000` in every request (no `{{baseUrl}}` variable) |
| Collection-level auth | None. Each request sets its own: No Auth, seller bearer `{{token}}` or customer bearer `{{userToken}}`. |
| Collection variable | `helpers`: shared test helper code, loaded by every test script with `eval(pm.collectionVariables.get('helpers'))`. It provides `check`, `stop` (stops the run on the first failure), `env` and `fingerprint`. |
| Data-changing requests | 7: A02, A03 (OTP fields), C01, D04, E01, E02, F01 |
| Single-use | Yes. B02 blocks every rerun once `Phase 22 E2E Washing Machine` exists. |

## 2. Folders

| # | Folder | Requests | Assertions | Changes data |
|---|---|---|---|---|
| 0 | Authentication and discovery | 7 | 22 | OTP fields on the customer (A02/A03) |
| 1 | Guards and baselines (no catalog, cart or order change) | 6 | 21 | No |
| 2 | Create the dedicated product | 1 | 6 | **Product created** |
| 3 | Public discovery and guest detail | 4 | 15 | **viewCount +1** (D04) |
| 4 | Cart | 3 | 12 | **Cart item** |
| 5 | Checkout | 2 | 11 | **Order, payment, stock −2, cart emptied** |
| 6 | Final read-only verification | 8 | 41 | No |
| | **Total** | **31** | **128** | |

## 3. Requests (existing execution order)

| # | ID | Request | Method | Endpoint | Auth | Body | Expected | Assertions | Changes DB |
|---|---|---|---|---|---|---|---|---|---|
| 1 | A01 | Seller login | POST | `/api/seller/login` | None | JSON | 200 | 3 | No |
| 2 | A02 | Customer login - request OTP | POST | `/api/user/login/request-otp` | None | JSON | 200 | 3 | Yes (minor) |
| 3 | A03 | Customer login - verify OTP | POST | `/api/user/login/verify-otp` | None | JSON | 200 | 3 | Yes (minor) |
| 4 | A04 | Discover the customer's delivery address | GET | `/api/user/addresses` | Customer | — | 200 | 4 | No |
| 5 | A05 | Discover Appliance | GET | `/api/categories` | None | — | 200 | 3 | No |
| 6 | A06 | Discover Large Appliances | GET | `/api/subcategories?categoryId={{applianceId}}` | None | — | 200 | 3 | No |
| 7 | A07 | Discover Washing machine | GET | `/api/subsubcategories?subcategoryId={{largeSubId}}` | None | — | 200 | 3 | No |
| 8 | B01 | PRECONDITION - customer cart has no active items | GET | `/api/user/cart` | Customer | — | 200 | 3 | No |
| 9 | B02 | RERUN GUARD + fingerprint of every existing product | GET | `/api/products/my` | Seller | — | 200 | 4 | No |
| 10 | B03 | PRECONDITION - the Washing machine leaf lists no product yet | GET | `/api/products?subSubCategoryId={{washingLeafId}}` | None | — | 200 | 3 | No |
| 11 | B04 | Baseline - customer order history | GET | `/api/user/orders` | Customer | — | 200 | 3 | No |
| 12 | B05 | Baseline - seller sales-report total | GET | `/api/seller/dashboard/sales-report?limit=1` | Seller | — | 200 | 3 | No |
| 13 | B06 | Baseline - seller dashboard; opens the create gate | GET | `/api/seller/dashboard/overview` | Seller | — | 200 | 5 | No |
| 14 | C01 | CREATE the dedicated product - Phase 22 E2E Washing Machine | POST | `/api/products` | Seller | JSON | 201 | 6 | YES |
| 15 | D01 | Browse by Washing machine leaf - exactly the E2E product | GET | `/api/products?subSubCategoryId={{washingLeafId}}` | None | — | 200 | 3 | No |
| 16 | D02 | Browse by Appliance category - contains the E2E product once | GET | `/api/products?categoryId={{applianceId}}` | None | — | 200 | 3 | No |
| 17 | D03 | Composite filter - Appliance + brand + effective price 35999..36001 + hasDiscount + excludeOutOfStock + discountDesc | GET | `/api/products?categoryId={{applianceId}}&brand=Bosch&minPrice=35999&maxPrice=36001&hasDiscount=true&excludeOutOfStock=true&sort=discountDesc` | None | — | 200 | 4 | No |
| 18 | D04 | GUEST product detail - specifications null, viewCount 1; opens the cart gate | GET | `/api/products/view/{{e2eProductId}}` | None | — | 200 | 5 | YES |
| 19 | E01 | Add quantity 1 to the customer cart | POST | `/api/user/cart/items` | Customer | JSON | 200 | 4 | YES |
| 20 | E02 | Update the cart item to quantity 2 | PUT | `/api/user/cart/items/{{gCartItemId}}` | Customer | JSON | 200 | 3 | YES |
| 21 | E03 | GATE - cart holds only the E2E product at quantity 2; opens the checkout gate | GET | `/api/user/cart` | Customer | — | 200 | 5 | No |
| 22 | F01 | CHECKOUT (COD) | POST | `/api/user/checkout` | Customer | JSON | 201 | 8 | YES |
| 23 | F02 | Cart is emptied after checkout | GET | `/api/user/cart` | Customer | — | 200 | 3 | No |
| 24 | G01 | Seller product read - stock 5 -> 3 | GET | `/api/products/{{e2eProductId}}` | Seller | — | 200 | 4 | No |
| 25 | G02 | Customer reads the order | GET | `/api/user/orders/{{e2eOrderId}}` | Customer | — | 200 | 5 | No |
| 26 | G03 | Customer order list - exactly one new order, newest first | GET | `/api/user/orders` | Customer | — | 200 | 4 | No |
| 27 | G04 | Seller reads the order | GET | `/api/orders/{{e2eOrderId}}` | Seller | — | 200 | 3 | No |
| 28 | G05 | Seller sales report (no filter) - the new order is the newest row | GET | `/api/seller/dashboard/sales-report` | Seller | — | 200 | 6 | No |
| 29 | G06 | Seller sales report filter=pending & paymentMode=cod - contains the order | GET | `/api/seller/dashboard/sales-report?filter=pending&paymentMode=cod` | Seller | — | 200 | 4 | No |
| 30 | G07 | Seller dashboard accounting relative to the pre-creation baseline | GET | `/api/seller/dashboard/overview` | Seller | — | 200 | 10 | No |
| 31 | G08 | Final - every pre-existing product unchanged; the E2E product is the only new one | GET | `/api/products/my` | Seller | — | 200 | 5 | No (environment only) |

## 4. Authentication requirements

| Auth | How it is obtained | Used by |
|---|---|---|
| None (public) | — | A01, A02, A03 (logins), A05–A07, B03, D01–D04 |
| Seller JWT `{{token}}` | A01 `POST /api/seller/login` with `sellerLoginEmail` / `sellerLoginPassword` | B02, B05, B06, C01, G01, G04, G05, G06, G07, G08 |
| Customer JWT `{{userToken}}` | A02 request-otp → A03 verify-otp with `customerIdentifier` (the OTP is returned by the development API) | A04, B01, B04, E01, E02, E03, F01, F02, G02, G03 |

Seller routes use `seller/middleware/authMiddleware.js` (`protect`). Customer routes use `user/middleware/userAuthMiddleware.js` (`protect`). `GET /api/products/view/:id` uses `optionalUserAuth`: D04 is sent with **No Auth** so that it records no Recently Viewed entry.

## 5. Environment variables (names only)

**26 variables.** At rest only the 3 inputs are filled; all 23 runtime variables are blank, and A01 blanks them again at the start of every run.

| Variable | Kind | Filled at rest | Set by | Read by |
|---|---|---|---|---|
| `sellerLoginEmail` | Input (secret-adjacent) | yes | environment file | A01 |
| `sellerLoginPassword` | Input (**secret**) | yes | environment file | A01 |
| `customerIdentifier` | Input (**secret**, personal data) | yes | environment file | A02, A03 |
| `token` | Runtime (**secret**: seller JWT) | no | A01 | B02, B05, B06, C01, G01, G04, G05, G06, G07, G08 |
| `userToken` | Runtime (**secret**: customer JWT) | no | A03 | A04, B01, B04, E01, E02, E03, F01, F02, G02, G03 |
| `customerOtp` | Runtime (**secret**: OTP) | no | A02 | A03 |
| `customerId` | Runtime: discovered id / data | no | A03 | G02, G04 |
| `customerName` | Runtime: discovered id / data | no | A03 | G05 |
| `addressId` | Runtime: discovered id / data | no | A04 | E03 |
| `addressSnapshot` | Runtime: discovered id / data | no | A04 | F01 |
| `applianceId` | Runtime: discovered id / data | no | A05 | A06, B06, C01, D02, D03 |
| `largeSubId` | Runtime: discovered id / data | no | A06 | A07, C01 |
| `washingLeafId` | Runtime: discovered id / data | no | A07 | B03, C01, D01 |
| `sellerId` | Runtime: discovered id / data | no | B02 | B04, C01, F01, G02, G04 |
| `baselineFingerprints` | Runtime: baseline | no | B02 | C01, G08 |
| `baselineProductCount` | Runtime: baseline | no | B02 | B06, G08 |
| `baselineCustomerOrderCount` | Runtime: baseline | no | B04 | G03 |
| `expectedCustomerDelta` | Runtime: baseline | no | B04 | G07 |
| `baselineSalesTotal` | Runtime: baseline | no | B05 | G05 |
| `baselineOverview` | Runtime: baseline | no | B06 | G07 |
| `gApplianceId` | Runtime: gate | no | B06 | C01 |
| `e2eProductId` | Runtime: discovered id / data | no | C01 | D01, D02, D03, D04, E01, E02, E03, F01, G01, G02, G04, G05, G07, G08 |
| `gCartProductId` | Runtime: gate | no | D04 | E01 |
| `gCartItemId` | Runtime: gate | no | E01 | E02, E03 |
| `gCheckoutAddressId` | Runtime: gate | no | E03 | F01 |
| `e2eOrderId` | Runtime: discovered id / data | no | F01 | G02, G03, G04, G05, G06 |

A01 clears all 23 runtime variables. G08 clears `token`, `userToken`, `customerOtp`, `customerName` and `addressSnapshot` at the end. A03 clears `customerOtp` after use.

## 6. Request dependencies

```
A01 seller login ──► token ──────────────────────────────────────────────┐
A02 request OTP ──► customerOtp ──► A03 verify ──► userToken, customerId  │
A03 ──► A04 addresses ──► addressId, addressSnapshot                     │
A05 Appliance ──► applianceId ──► A06 ──► largeSubId ──► A07 ──► washingLeafId
                                                                         │
B01 cart empty?   B02 RERUN GUARD + fingerprints ──► sellerId, baseline* ◄┘
B03 leaf empty?   B04 orders baseline   B05 sales baseline
B06 dashboard baseline ──► gApplianceId  (CREATE GATE)
        │
C01 create product ──► e2eProductId
        │
D01 leaf browse   D02 category browse   D03 composite filter
D04 guest detail ──► gCartProductId  (CART GATE)
        │
E01 add qty 1 ──► gCartItemId ──► E02 qty 2 ──► E03 cart gate ──► gCheckoutAddressId  (CHECKOUT GATE)
        │
F01 checkout COD ──► e2eOrderId ──► F02 cart empty
        │
G01 stock 3 · G02/G03 customer order · G04 seller order · G05/G06 sales report · G07 dashboard · G08 fingerprints
```

## 7. Existing automated assertions

**A01 Seller login**: expects **200**

- No 5xx server error
- Status code is 200
- seller token received

**A02 Customer login - request OTP**: expects **200**

- No 5xx server error
- Status code is 200
- OTP returned by the development API

**A03 Customer login - verify OTP**: expects **200**

- No 5xx server error
- Status code is 200
- customer token received

**A04 Discover the customer's delivery address**: expects **200**

- No 5xx server error
- Status code is 200
- customer has at least one saved address
- first address (default first) has the fields checkout snapshots

**A05 Discover Appliance**: expects **200**

- No 5xx server error
- Status code is 200
- exactly one Appliance category

**A06 Discover Large Appliances**: expects **200**

- No 5xx server error
- Status code is 200
- exactly one Large Appliances under Appliance

**A07 Discover Washing machine**: expects **200**

- No 5xx server error
- Status code is 200
- exactly one Washing machine under Large Appliances

**B01 PRECONDITION - customer cart has no active items**: expects **200**

- No 5xx server error
- Status code is 200
- PRECONDITION: no active cart item (checkout orders every active item). Nothing is removed; the run stops here if this fails.

**B02 RERUN GUARD + fingerprint of every existing product**: expects **200**

- No 5xx server error
- Status code is 200
- RERUN GUARD: no product named exactly "Phase 22 E2E Washing Machine" exists. Nothing is deleted; the run stops here if this fails.
- the seller has existing products to fingerprint

**B03 PRECONDITION - the Washing machine leaf lists no product yet**: expects **200**

- No 5xx server error
- Status code is 200
- no active product is listed under Washing machine, so the E2E product will be the only one there

**B04 Baseline - customer order history**: expects **200**

- No 5xx server error
- Status code is 200
- order list is an array

**B05 Baseline - seller sales-report total**: expects **200**

- No 5xx server error
- Status code is 200
- pagination total is a number

**B06 Baseline - seller dashboard; opens the create gate**: expects **200**

- No 5xx server error
- Status code is 200
- dashboard statistics are numbers
- dashboard product count equals the seller product list (same moment, before any change)
- every value needed by the run is present

**C01 CREATE the dedicated product - Phase 22 E2E Washing Machine**: expects **201**

- No 5xx server error
- Status code is 201
- name, brand, leaf level
- path = Appliance / Large Appliances / Washing machine
- stock 5, actualPrice 40000, discountPrice 36000
- active, viewCount 0, owned by the logged-in seller, a new id

**D01 Browse by Washing machine leaf - exactly the E2E product**: expects **200**

- No 5xx server error
- Status code is 200
- exactly one row and it is the E2E product

**D02 Browse by Appliance category - contains the E2E product once**: expects **200**

- No 5xx server error
- Status code is 200
- listed exactly once; no duplicate ids; all rows active

**D03 Composite filter - Appliance + brand + effective price 35999..36001 + hasDiscount + excludeOutOfStock + discountDesc**: expects **200**

- No 5xx server error
- Status code is 200
- the E2E product is returned exactly once
- every returned row satisfies all the filters (real discount, in stock, brand Bosch, discount price inside the window)

**D04 GUEST product detail - specifications null, viewCount 1; opens the cart gate**: expects **200**

- No 5xx server error
- Status code is 200
- detail matches the E2E product
- specifications exists and is exactly null (Stage 3 behaviour; also proves the current backend is running)
- viewCount is exactly 1 after this first view

**E01 Add quantity 1 to the customer cart**: expects **200**

- No 5xx server error
- Status code is 200
- cart holds exactly one active item: the E2E product, quantity 1
- unit price is the discount price 36000

**E02 Update the cart item to quantity 2**: expects **200**

- No 5xx server error
- Status code is 200
- still one item; quantity 2; line total 72000

**E03 GATE - cart holds only the E2E product at quantity 2; opens the checkout gate**: expects **200**

- No 5xx server error
- Status code is 200
- GATE: exactly one active cart item and it is the E2E product
- quantity 2, unit price 36000 (effective price), line total 72000, available, stock still 5
- summary: subtotal 80000, discount 8000, totalAmount 72000, 1 active item

**F01 CHECKOUT (COD)**: expects **201**

- No 5xx server error
- Status code is 201
- message and exactly one order
- order pending; payment COD and pending (current behaviour - there is no payment-completion flow)
- order belongs to the product's seller
- exactly one item: the E2E product, quantity 2, snapshotted price 36000
- totalAmount 72000, platformFee 0
- delivery address is a snapshot of the discovered address

**F02 Cart is emptied after checkout**: expects **200**

- No 5xx server error
- Status code is 200
- no active cart items remain

**G01 Seller product read - stock 5 -> 3**: expects **200**

- No 5xx server error
- Status code is 200
- stock is exactly 3 (was 5, 2 purchased)
- still active, viewCount still 1, prices unchanged, no specifications key on the seller shape

**G02 Customer reads the order**: expects **200**

- No 5xx server error
- Status code is 200
- order id, customer and seller
- item: E2E product, quantity 2, price 36000; totalAmount 72000
- orderStatus pending, paymentMethod cod, paymentStatus pending

**G03 Customer order list - exactly one new order, newest first**: expects **200**

- No 5xx server error
- Status code is 200
- order count is baseline + 1
- the new order is first and appears exactly once

**G04 Seller reads the order**: expects **200**

- No 5xx server error
- Status code is 200
- seller sees the order: ids, item, total 72000, pending

**G05 Seller sales report (no filter) - the new order is the newest row**: expects **200**

- No 5xx server error
- Status code is 200
- the order row is present and is the newest row
- productDetails: E2E product, quantity 2, price 36000
- totalAmount 72000; paymentMode COD; paymentStatus pending; orderStatus pending; customerName
- report total increased by exactly 1

**G06 Seller sales report filter=pending & paymentMode=cod - contains the order**: expects **200**

- No 5xx server error
- Status code is 200
- the order row is present
- every row is pending and COD

**G07 Seller dashboard accounting relative to the pre-creation baseline**: expects **200**

- No 5xx server error
- Status code is 200
- orders: totalOrders = baseline + 1
- customers: totalCustomers changes only if this customer had no earlier order with this seller
- products: totalProducts + 1 and activeProducts + 1; inactiveProducts unchanged
- stock buckets: lowStockProducts + 1 (the new product, stock 3); inStock and noStock unchanged
- stockAlerts.lowStock lists the E2E product exactly once with quantity 3; it was not there before
- stockAlerts: every earlier low-stock and no-stock entry is still listed; one new low-stock entry; no-stock list unchanged
- REVENUE UNCHANGED: totalRevenue and totalCompletedPayments equal the baseline (the payment is pending; nothing completes it)
- product views: totalViews = baseline + 1 (the one guest detail call)

**G08 Final - every pre-existing product unchanged; the E2E product is the only new one**: expects **200**

- No 5xx server error
- Status code is 200
- product count is baseline + 1
- every product that existed before the run is present and unchanged (stock, prices, status, viewCount, path, updatedAt)
- the only new product is the E2E product: exactly one with that name, and it is the single id not in the baseline

## 8. Database-changing vs read-only requests

| Changes database | Request | Effect |
|---|---|---|
| Yes | A02 Customer login - request OTP | Yes (minor): writes `otp` and `otpExpiry` on the customer's user document |
| Yes | A03 Customer login - verify OTP | Yes (minor): clears `otp` and `otpExpiry` |
| Yes | C01 CREATE the dedicated product - Phase 22 E2E Washing Machine | YES: inserts 1 product |
| Yes | D04 GUEST product detail - specifications null, viewCount 1; opens the cart gate | YES: `viewCount` +1 (and a Recently Viewed write if a customer token is sent) |
| Yes | E01 Add quantity 1 to the customer cart | YES: creates a cart item |
| Yes | E02 Update the cart item to quantity 2 | YES: updates the cart item |
| Yes | F01 CHECKOUT (COD) | YES: inserts 1 order + 1 payment (cod, pending), stock −2, cart emptied |

**Read-only (24):** A01, A04, A05, A06, A07, B01, B02, B03, B04, B05, B06, D01, D02, D03, E03, F02, G01, G02, G03, G04, G05, G06, G07, G08. A01 writes nothing to the database; it only resets environment variables.

Expected persistent effect of one complete run:
- +1 product (`Phase 22 E2E Washing Machine`, stock 3, viewCount 1)
- +1 order (pending, COD, 2 × 36000 = 72000)
- +1 payment (cod, pending)
- the customer's cart has no active items
- revenue unchanged

## 9. Preconditions, rerun guards and gates

| Kind | Request | Rule | If it fails |
|---|---|---|---|
| Data precondition | A04 | Customer has ≥ 1 saved address with all checkout fields | Run stops; nothing changed |
| Data precondition | A05–A07 | Exactly one Appliance → Large Appliances → Washing machine path | Run stops; nothing changed |
| Precondition | B01 | Customer cart has **no active items** (checkout orders every active item) | Run stops; nothing removed |
| **Rerun guard** | B02 | No product named exactly `Phase 22 E2E Washing Machine` | Run stops; nothing deleted |
| Precondition | B03 | Washing machine leaf lists no active product | Run stops |
| Consistency | B06 | Dashboard product count equals the B02 product list; all 15 required variables set | Run stops |
| **Create gate** | C01 pre-request | `gApplianceId` must be set (only B06 sets it) | Request skipped, or the API rejects it with 400 |
| **Cart gate** | E01 pre-request | `gCartProductId` (set only by a passing D04) | Skipped / 400 |
| **Cart gate** | E02 pre-request | `gCartItemId` (set only by a passing E01) | Skipped, or 404 (the URL `…/items/` matches no route) |
| **Checkout gate** | F01 pre-request | `gCheckoutAddressId` (set only by a passing E03) | Skipped / 400 |
| Stop on failure | every request | `H.stop()` calls `setNextRequest(null)` after any failed check | The rest of the run is not sent (Collection Runner/Newman only) |

The original command adds `--bail` as well. `setNextRequest(null)` only takes effect in the Collection Runner or Newman. Whether `pm.execution.skipRequest()` also skips a request you send by hand depends on your Postman version, so do not rely on it. When you send requests one by one, **you** are the gate (see the checklist).
