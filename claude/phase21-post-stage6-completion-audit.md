# Phase 21 — Post-Stage-6 Completion Audit

**Read/analyze only.** No backend code, MongoDB data, API call, Newman run, or Postman item was changed or executed for this audit. The only file written is this report.

**How this was produced:** every backend file listed in Section 10 was re-staged from `D:\e-com\seller-backend-final` and re-read on 2026-10-02. The live Postman collection ("My Collection") and its cloud environment were read through the Postman connector. Newman report files were not opened (they can contain tokens); the Stage 1–6 request/assertion counts are the ones you reported after each real run.

---

## 1. Overall status

- **The Phase 21 backend scope you approved (Stages 1–6, decisions D1–D10) is fully implemented and real-API verified.** Fresh code inspection found no discrepancy with the verified state.
- **Nothing in cart, checkout, order, payment or sales-report code needs a Phase 21 change.** None of it reads category fields. The iPhone end-to-end flow is supported by existing code and only needs to be run.
- **Folder 09 is not runnable as it stands.** The blockers are test-asset blockers (no customer token, no address id, blank category ids, no discovery or login step), not backend gaps.
- **One original Figma requirement is still genuinely missing:** public (shopper) read access to product specifications. It was in the earlier Figma mapping but was never part of the approved D1–D10 plan.
- **Two filters stay deferred** (Delivery Dates, Pay on Delivery) because the data to support them does not exist.
- **The payment/revenue limitation is still present** and is unrelated to Electronics.

---

## 2. Requirement matrix

Classes: **A** implemented + real-API verified · **B** implemented, partially verified · **C** deferred, domain data does not exist · **D** genuinely missing · **E** frontend-only · **F** pre-existing backend, needs only E2E verification.

### Electronics hierarchy

| Requirement | Class | Evidence |
|---|---|---|
| Electronics root category | A | Resolved by name through `GET /api/categories` in every stage |
| Mobile & Accessories | A | Stages 1–6 discovery |
| Laptops & Accessories | A | Stages 1, 2, 3, 5, 6 |
| TV & Home Entertainment | A | Stage 5 (F6) |
| Audio | A | Stages 1, 3, 4, 5, 6 |
| Cameras | A | Stages 1, 2, 3, 5, 6 |
| Wearables | A | Stages 1–6 |
| Batteries & chargers | A | Stage 3 |
| 9 leaves read through the real API: Mobile Phone, Chargers, Power Bank, Laptop Bags, Camera Lens, Wireless Head Phone, Smart Watches, Neck bands, Health Tracker | A | Stage discovery requests |
| The other 26 leaves (all 5 under TV & Home Entertainment, all 5 under Batteries & chargers, and 16 across the other five groups) | B | Present in MongoDB per your verified seed APPLY (1 / 7 / 35). No Newman request ever read them, and no Newman assertion checks "exactly 7" or "exactly 35". |

### Product placement

| Requirement | Class | Evidence |
|---|---|---|
| Leaf-level products | A | Stage 1 C1, C2 |
| Direct Laptops & Accessories products | A | Stage 1 C3; browse in Stage 5 E1 |
| Direct Cameras products | A | Stage 1 C4; browse in Stage 5 E2 |

### Multi-category

| Requirement | Class | Evidence |
|---|---|---|
| Primary category path | A | Stage 1 |
| Secondary category paths (both levels) | A | Stage 3 K1–K4 |
| Browsing through secondary paths, deduplicated | A | Stage 5 B1, C1, C2, D1, F1–F4 |
| Advertisements on primary paths (both levels) | A | Stage 2 A1–A3, Stage 4 A1 |
| Advertisements on secondary paths (both levels) | A | Stage 4 B1, C1, D1–D3 |
| Path-change protection (D2) | A | Stage 1 D2–D10, Stage 4 G1–H3 |
| Product-delete protection (D3) and link cascade | A | Stage 3 D1–D13, Stage 4 M4–M10 |
| Link-delete protection while an ad uses it | A | Stage 4 I1–L3 |
| Cross-seller ownership on links and ads | B | Only proven with nonexistent ids (same 404 code path). No second seller exists, so no real "other seller's product" request was ever sent. |

### Filters

| Requirement | Class | Evidence / reason |
|---|---|---|
| Brands | A | Stage 6 B1–B11 |
| Prices | B | Stage 6 P1–P19 prove bounds and validation on undiscounted products. No fixture has a `discountPrice`, so "discounted product is filtered by its discount price" is offline-only. |
| Availability / exclude out-of-stock | B | Stage 6 A1–A6 prove the parameter and validation. No zero-stock fixture exists, so real exclusion is offline-only. |
| Discounts (`hasDiscount`, `sort=discountDesc`) | B | Pre-existing Phase 19 behaviour, preserved. On current data both return or sort undiscounted products only, so the checks pass without a real discounted row. No discount-percent bands exist; whether Figma wants bands was flagged earlier and never decided. |
| Delivery Dates | C | See Section 4 |
| Pay on Delivery | C | See Section 4 |

### Commerce (iPhone flow)

| Requirement | Class | Evidence |
|---|---|---|
| Browse product by Electronics category / leaf | A | Stage 5 A2, A3 |
| Product detail (`GET /api/products/view/:id`) | F | Category-agnostic; not run on an Electronics product |
| Cart | F | `cartController.js` never reads category fields |
| Checkout | F | `checkoutController.js` unchanged since Phase 17 |
| Order creation and customer order read | F | Same |
| Payment behaviour | F (with limitation) | A Payment is created as `pending` for every method. See Section 6. |
| Stock decrement | F | Guarded atomic `$inc` in checkout, with rollback |
| Seller sales-report visibility | F | `getSalesReport` reads `Order` by `sellerId` |

### Other items from the original Figma mapping

| Requirement | Class | Note |
|---|---|---|
| Public read of product specifications ("show specifications" panel) | **D** | All four routes in `specification/routes/specificationRoutes.js` still use seller `protect`. `viewProduct` does not return specifications. Identified in the Figma mapping, placed in Postman Folder 06, never included in the approved backend plan. |
| List of brands to show in the sidebar | Needs decision | No endpoint returns distinct brands for a category. The frontend can derive them from the product list, or an endpoint could be added. Not invented here. |
| Product image thumbnails | E | `Product.images` is already an array |
| Colour/storage variant switcher | E / undecided | Earlier assessment: each variant is its own product. Never confirmed against the Figma source. |
| Top navigation bar, sidebar layout | E | |

---

## 3. Stage 1–6 real-API verification matrix

| Stage | Requests | Assertions | Failures | Proven against the real backend | Not proven with a real fixture |
|---|---|---|---|---|---|
| 1 | 49 | 170 | 0 | `categoryLevel` on create / update / dashboard edit; chain validation; D2 with active, paused, removed primary ad | Schema-level backstop validators (controllers reject first) |
| 2 | 40 | 158 | 0 | Subcategory-level primary ads; legacy request shape; server-derived `sourceLink`; former 500 now 400 | Another seller's product (only nonexistent id); legacy ad documents without `sourceLink` (none exist after the reset) |
| 3 | 60 | 226 | 0 | Link create / list / delete; primary-vs-link 409s; D3; D10 inactive product 404; cascade | Another seller's product or link; duplicate-key race backstop |
| 4 | 59 | 249 | 0 | Secondary ads at both levels; spoofed fields ignored; narrowed D2; link delete blocked by active and paused ads | Another seller's link; D2 query against legacy ads with no `sourceLink` |
| 5 | 42 | 228 | 0 | Primary + secondary browse; `subcategoryId`; direct products; dedupe; same-path rule; both sort paths | Inactive product excluded from browse (no inactive fixture at run time); real ordering by discount; `hasDiscount` with a real discounted row; products from more than one seller |
| 6 | 63 | 482 | 0 | Brand, price bounds, `excludeOutOfStock`, composition with scope and sorts, all 400 validations | Zero-stock exclusion; discount price used as effective price; a product whose `discountPrice` ≥ `actualPrice` |
| **Total** | **313** | **1,513** | **0** | | |

All "not proven" items are covered by the offline harnesses. The recurring causes are three missing fixtures: a second seller, a discounted product, and a zero-stock product.

---

## 4. Deferred requirements

### Delivery Dates
- **Backend data today:** none. No delivery estimate, dispatch time, pincode serviceability or logistics field exists on Product, Seller, Order or Address. Order stores only a delivery-address snapshot.
- **Remain deferred:** yes.
- **Needed first:** a decision on the source of a delivery estimate (per product, per seller, or a logistics rule), what buyer location input drives it, and what the filter options mean.

### Pay on Delivery
- **Backend data today:** none as a product or seller property. `Payment.paymentMethod` is chosen per order at checkout, and checkout accepts `cod` for every product.
- **Remain deferred:** yes.
- **Needed first:** a decision on whether COD eligibility is per product, per seller, or universal. If universal, the filter is a frontend no-op and needs no backend work.

---

## 5. Folder 09 E2E readiness

**Not runnable as it stands. No backend change is needed to make it runnable.**

### Blockers

1. **Customer token.** `{{userToken}}` is blank in the Postman cloud environment (your local current value is not visible to me). Folder 09 has no login step. The collection's `login/request-otp` → `login/verify-otp` pair sets `userToken`, but it is manual: the OTP is typed into the verify request body by hand, and the saved OTP is a stale single-use value. The API returns the OTP in the `request-otp` response, so a dedicated suite could chain the two automatically.
2. **Customer identifier.** No environment file prepared for Stages 1–6 holds a customer identifier. One user was preserved by the reset; I cannot confirm that the identifier saved in the collection still matches it.
3. **`{{addressId}}`** is blank. One address was preserved; its id must be read from `GET /api/user/addresses` with the customer token.
4. **`{{electronicsCategoryId}}`, `{{mobileAccessoriesSubcategoryId}}`, `{{mobilePhoneSubSubCategoryId}}`** are blank and Folder 09 has no discovery step.
5. **`{{token}}`** (seller) is blank in the cloud environment; needs the seller login first.
6. **Cart precondition.** Checkout orders every active cart item. Carts were cleared by the reset, so this should hold, but Folder 09 does not check it.
7. **Fixture decision.** Request 1 creates a second product named "iPhone 15 Plus" (stock 10, discount price 84900). The Stage 1 fixture "iPhone 15 Plus (Phase 21 S1)" (stock 25, 74999, no discount, with a link and two ads) already exists. Later assertions (stock 10 → 9, price 84900) are only valid for the newly created product.

Security note: the seller login request in the cloud collection has its credentials saved in the request body in plain text. Not printed here.

### Per-request table

| # | Request | Method + endpoint | Auth | Prerequisites | Satisfied now | Mutates DB | Assertions correct vs current code |
|---|---|---|---|---|---|---|---|
| 1 | Create iPhone 15 Plus | `POST /api/products` | Seller | seller token, 3 category ids | No (blank) | Yes: new Product | Yes |
| 2 | Verify by Electronics category | `GET /api/products?categoryId=` | Public | category id, product id from #1 | No | No | Yes |
| 3 | Verify by Mobile Phone leaf | `GET /api/products?subSubCategoryId=` | Public | leaf id, product id | No | No | Yes |
| 4 | Get product detail | `GET /api/products/view/:id` | Public | product id | No | Yes: `viewCount` +1 | Yes |
| 5 | Add to cart | `POST /api/user/cart/items` | Customer | customer token, product id | No | Yes: Cart item (Cart created if absent) | Yes |
| 6 | Verify cart | `GET /api/user/cart` | Customer | #5 | No | Creates an empty Cart if none exists | Yes (`unitPrice` 84900 only for the #1 product) |
| 7 | Checkout | `POST /api/user/checkout` | Customer | customer token, address id, cart holds only this item | No | Yes: Order, Payment (pending), stock −1, cart emptied | Yes |
| 8 | Verify stock decrement | `GET /api/products/:id` | Seller | #7 | No | No | Yes (9 only for the #1 product) |
| 9 | Verify customer order | `GET /api/user/orders/:orderId` | Customer | order id from #7 | No | No | Yes |
| 10 | Verify seller sales report | `GET /api/seller/dashboard/sales-report` | Seller | order id; same seller as #1 | No | No | Yes. Default page is 10 newest orders, so the new order is on page 1. It correctly does not assert `totalRevenue`. |

### Side effects and cleanup

- **Persistent after a run:** 1 Product (if #1 is kept), 1 Order, 1 Payment, stock reduced by 1, `viewCount` +1, the customer's cart document, and higher seller dashboard order/customer counts.
- **Cleanup through the API:** only the product can be deleted (it has no ads). There is no endpoint to delete or cancel an Order or Payment. Removing them needs a direct MongoDB change, which needs your separate authorization.
- **Rerun:** each rerun creates another product and another order. Assertions still pass, but data accumulates.
- **Effect on earlier suites:** none are being rerun. For reference, a new active Apple product would not break Stage 5 or 6 assertions, which key on the four "(Phase 21 S1)" fixture ids.

---

## 6. Payment / revenue finding

**Still true in current code.**

- `checkoutController.js` creates every Payment with `paymentStatus: "pending"` and `paidAt: null`, for all methods including COD.
- No code anywhere sets `paymentStatus` to `completed`, `failed` or `refunded`. The only write to Payment is that one `create`. There is no payment controller or route.
- No code changes `orderStatus` after checkout; orders stay `pending`.
- `getDashboardOverview` sums only Payments with `paymentStatus: "completed"`, so `revenueStatistics.totalRevenue` and `totalCompletedPayments` stay 0.
- `getSalesReport` with `paymentMode=prepaid` also requires `completed`, so it returns no rows.

**A. Safe to assert in an E2E run**
- Checkout returns 201 with one order, `orderStatus: "pending"`, `paymentMethod: "cod"`, `paymentStatus: "pending"`.
- Order item name, quantity and snapshotted price; `totalAmount`.
- Stock reduced by the ordered quantity; cart emptied.
- Customer order read shows the item and `sellerId`.
- Sales report (no filter, or `filter=pending`, `today`, `paymentMode=cod`) contains the order row with correct `productDetails` and `totalAmount`.
- Dashboard overview `customerStatistics.totalOrders` increases by 1.

**B. Invalid today, or needs a separate design/fix**
- Any assertion that `totalRevenue` or `totalCompletedPayments` increases.
- Any assertion that `paymentStatus` becomes `completed` or that `paidAt` is set.
- `paymentMode=prepaid` returning the order.
- Any order status beyond `pending` (confirmed, delivered, cancelled).

---

## 7. Postman completeness

- **Whole collection:** 416 requests.
- **Phase 21 top-level folder:** 63 requests in 10 folders.
- **Executed:** I have no record of any of the 63 being run. Stages 1–6 were verified through the separate Newman suites in `claude/newman/`, not through this folder.

| Folder | Requests | Read-only / mutating | Auth | Covered by Stage suites | State against current code and data |
|---|---|---|---|---|---|
| 00 Pre-Migration Baseline | 8 | 8 read | Public | n/a | Obsolete. Describes the pre-reset tree; 6 requests have an empty id in the URL. |
| 01 Seeding Verification | 9 | 9 read | Public | Partly (discovery in every stage) | 5 requests have an empty id; the regression request points at the deleted Fashion id. The "exactly 7" check has never run. |
| 02 Direct-Subcategory Assignment | 7 | 5 write, 2 read | Seller | Stage 1, Stage 5 | 2 requests depend on deleted Fashion ids and would fail. |
| 03 ProductCategoryLink | 12 | 9 write, 3 read | Seller | Stages 3, 4, 5 | Leaf-link requests send `subSubCategoryId`; the API expects `subsubcategoryId` (D4), so the happy path would return 400. One request needs a second seller's product (no such fixture). |
| 04 Advertisement paths | 4 | 4 write (multipart, need a media file) | Seller | Stages 2, 4 | Regression request depends on deleted Fashion ids. |
| 05 Smart Watch Migration | 3 | 3 read | Public | n/a | Obsolete. The clean reset replaced the migration. |
| 06 Specification Public Read | 2 | 2 read | Feature is seller-protected | None | Feature not implemented (Section 2, class D). |
| 07 Listing Filters | 4 | 4 read | Public | Stage 6 | Uses `inStockOnly`, which is not the implemented name (`excludeOutOfStock`); that request would return 400. The others use Fashion data and pass with empty results. |
| 08 Regression & Final Verification | 4 | 4 read | n/a | n/a | Placeholders: `GET /` with no tests. |
| 09 E2E Commerce Flow | 10 | 4 write, 6 read (one increments `viewCount`) | 2 seller write/read + 1 seller read, 4 customer, 3 public | None | Section 5 |

Remaining unexecuted work that still has value: Folder 09 (10 requests). Folders 01–04 and 07 are superseded by the Stage suites and would need corrections before they could run. Folders 00, 05 and 08 have no remaining purpose.

---

## 8. Genuine remaining blockers and gaps

1. **E2E not yet run.** Blocked by test assets only (Section 5).
2. **Public specification read is missing** (class D). Needs your decision: separate public route, or folded into product detail.
3. **Three missing fixtures** limit real verification: a discounted product, a zero-stock product, a second seller.
4. **Payment never completes** (Section 6). Pre-existing, outside Electronics scope.
5. **Live Postman Phase 21 folder is out of date** in the places listed in Section 7.
6. **Deferred by design:** Delivery Dates, Pay on Delivery.
7. **Undecided:** discount bands, a brand-list endpoint, variant switcher.

No backend gap blocks the E2E flow.

---

## 9. Recommended next unit of work

**Phase 21 implementation is complete for the approved scope; the smallest legitimate next unit is the iPhone E2E verification, prepared as a dedicated Newman suite** (same pattern as Stages 1–6), leaving the live Folder 09 untouched. No backend change.

It needs three decisions from you first:

1. **Which product.** Create a dedicated E2E product (as Folder 09 does; this also gives the first real discounted fixture), or buy the existing Stage 1 iPhone fixture (no new product, but its stock changes from 25).
2. **Customer login.** Approve chaining `request-otp` → `verify-otp` in the suite, with the preserved test user's identifier stored only in the gitignored environment file. You would supply or confirm that identifier locally; I would not create a customer account.
3. **Persistence.** Accept that the Order, Payment and stock change remain afterwards, since there is no API cleanup.

Separate items, each needing its own approval and not part of the E2E unit:
- Public specification read access.
- Payment completion / revenue design.
- Correcting or retiring the out-of-date live Postman Phase 21 folders.

---

## 10. Files inspected

**Backend (re-staged 2026-10-02):** `app.js`, `package.json`; `product/` model, controller, routes; `productCategoryLink/` model, controller; `advertisement/` model, controller, routes; `category/`, `subcategory/`, `subsubcategory/` models, controllers, routes; `cart/` model, controller, routes; `checkout/` controller, routes; `order/` model, both controllers, both routes; `payment/models/payment.js`; `refund/` model, both controllers, both routes; `dashboard/` controller, routes; `user/` model, controller, middleware, routes; `seller/` model, controller, auth middleware; `address/` model, controller, routes; `specification/` model, controller, routes; `shared/utils/categoryPath.js`, `generateToken.js`.

**Phase 21 documents and assets:** `claude/phase21-backend-implementation-plan.md`, `phase21-controlled-reset-and-reseed-plan.md`, `phase21-electronics-category-seed.js`, `phase21-stage1..6-changes.diff`, `claude/newman/phase21-stage1..6-collection.postman_collection.json`. Project documents: `phase21-mentor-e2e-commerce-flow-inspection.md`, `phase21-electronics-figma-mapping-and-revised-plan.md`, `phase21-stage05-final-technical-design.md`.

**Postman (read through the connector):** collection structure (416 requests), the full Phase 21 folder (63 requests with scripts), the "Login to get a token" folder, and the cloud environment.

**Not opened:** Newman report JSON files and the local `*.postman_environment.json` files.

---

## 11. Confirmation

No backend code, MongoDB data, API, Newman run, Postman collection, folder, request or environment was modified or executed. No git command was run. The only write is this report file.
