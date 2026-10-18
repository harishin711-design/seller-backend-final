# Senior Developer Presentation Guide

**Project:** `seller-backend-final` (multi-vendor e-commerce backend + Travel catalogue)
**Presenter:** Harish · **Audience:** Boopalan (senior developer)
**Prepared:** 2026-10-18
**Sources:**

- `project-guide/01-ecommerce/ECOMMERCE-MODULE-OVERVIEW.md`
- `project-guide/02-travel/TRAVEL-MODULE-OVERVIEW.md`
- `project-guide/04-postman-testing/POSTMAN-ORGANIZATION-PLAN.md`
- `app.js`, together with the route, controller and model files
- the phase documents in `claude/`

---

## How to read this guide: status labels

Every feature below carries one of these labels. Use them when you speak, so you never over-claim.

| Label | Meaning | Evidence required |
|---|---|---|
| **IMPLEMENTED** | The code exists and is mounted in `app.js` | Route, controller and model files |
| **TESTED (live)** | Run against the real backend and MongoDB, with results recorded in the project documents | A phase document records the real run |
| **TESTED (offline)** | Validated in a sandbox (real code, in-memory database, real Newman), not against your MongoDB | A phase document records the offline run |
| **REQUESTS PREPARED** | Postman/Newman requests exist, but no recorded result | Collection exists; no run documented |
| **PLANNED** | Recommended or designed, not built | Planning documents only |
| **LIMITATION** | Known gap in current behaviour | Confirmed in code |

### Test evidence summary (from the project documents)

| Area | Status | Evidence |
|---|---|---|
| Phase 15–19 features: cart, address, checkout, orders, returns, buyer landing | IMPLEMENTED · REQUESTS PREPARED | Requests exist in the Postman account collection "My Collection". The Phase 17 document states that no live run was recorded at that time. |
| Phase 20 Advertisements | IMPLEMENTED · TESTED (live, Newman runs) | Newman run collections and reports exist (`claude/newman/phase20-*`, `run3*-report.json`, `claude/test-reports/`). This guide does not restate their pass counts. |
| Phase 21 Electronics, Stages 1–6 | IMPLEMENTED · **TESTED (live)** | `phase21-post-stage6-completion-audit.md`: "fully implemented and real-API verified" (the counts are the ones you reported after each real run) |
| Phase 21 E2E commerce (Electronics product → cart → checkout → order → report) | **TESTED (live)** | `phase22-final-e2e-audit.md`: the commerce code is "unchanged since the Phase 21 E2E passed on them" |
| Phase 22 Appliance, Stages 2 and 3 | IMPLEMENTED · **TESTED (live)** | `phase22-final-e2e-preparation.md` refers to the Stage 2 and Stage 3 suites "which ran for real". A Stage 3 rerun report exists. |
| Phase 22 Final E2E (Appliance) | IMPLEMENTED · **run started; completion not confirmed** | The product `Phase 22 E2E Washing Machine` exists, so an earlier run reached at least C01. A later run stopped at the B02 rerun guard (by design). Whether the full flow completed has **not** been confirmed (`organization-review/phase22-testing-safety-review.md`). |
| Travel Stages 1–2 (taxonomy, landing, flights) | IMPLEMENTED · **TESTED (live)** | Completed and live-tested before Stages 3–10 began (session record) |
| Travel Stages 3–10 | IMPLEMENTED · **TESTED (offline)** | `travel-stages3-10-implementation.md`: 481 requests, 2,349 assertions, 0 failures offline. All six fixture dry runs in MongoDB Compass passed. A live consolidated report file exists (2026-10-12), but **no live result is recorded** in the documents. |

> If Boopalan asks "has this passed?", answer with the label above, not a stronger one.

---

## 1. Project introduction

**One line:** a Node.js/Express REST API on MongoDB that powers a **multi-vendor e-commerce platform**. Sellers run their store, customers shop. The same server also hosts a separate, **read-only Travel catalogue** API.

| | E-commerce | Travel |
|---|---|---|
| Users | **Sellers** (password login) and **customers** (OTP login) | Public: no login |
| What it does | Seller onboarding, catalogue, inventory, ads, dashboard; customer browsing, cart, checkout, orders, returns | Browse, search, filter and page fictional travel inventory across 9 categories |
| Size | **93 endpoints**, 21 routers, 18 models | **32 GET endpoints**, 10 routers, 8 models |
| Writes data | Yes | No |

**Total: 125 endpoints**, plus a `GET /` health check, on port 5000.

---

## 2. Technology stack · IMPLEMENTED

| Layer | Technology |
|---|---|
| Runtime | Node.js (CommonJS) |
| Web framework | Express ^4.19.2 |
| Database | MongoDB through Mongoose ^8.5.0 |
| Auth | jsonwebtoken ^9.0.2 (typed JWTs), bcryptjs ^2.4.3 (seller passwords) |
| Uploads | multer ^1.4.5-lts.1 (product images, KYC documents, ad media) stored in `uploads/` |
| Configuration | dotenv (`MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`, `OTP_EXPIRES_MINUTES`) |
| Other | cors |
| Dev tooling | nodemon, Newman 6, mongodb-memory-server |

---

## 3. Complete backend architecture · IMPLEMENTED

```
                     ┌────────────────────────── app.js ──────────────────────────┐
HTTP request ──▶     │ dotenv → connectDB() → cors → express.json → /uploads static │
                     │ GET /  (health)                                              │
                     │ 21 e-commerce routers  /api/seller…, /api/user…, /api/products…
                     │ 10 travel routers      /api/travel…                          │
                     │ 404 handler                                                  │
                     └──────────────────────────────────────────────────────────────┘
                                   │
           routes/  ──▶  middleware (protect / optionalUserAuth / multer)  ──▶  controllers/  ──▶  models/ (Mongoose)  ──▶  MongoDB
```

- **Module pattern:** each business area is its own folder (`routes/`, `controllers/`, `models/`, optional `middleware/`). There are 20 e-commerce folders, plus `travel/`.
- **Shared code:**
  - `config/db.js` — one database connection;
  - `shared/utils/` — `generateToken`, `generateOTP`, `slugify`, `categoryPath`.
- **Response contract:** `{ success, message, data }`, with 400, 401, 404, 409 and 500 for errors.
- **Startup:** if MongoDB is unreachable, the process exits.

---

## 4. E-commerce module overview · IMPLEMENTED

| Area | Folder(s) | Responsibility |
|---|---|---|
| Seller auth and profile | `seller/` | Register, login, forgot/verify/reset password, profile |
| Customer auth | `user/` | OTP login, profile |
| Category tree | `category/`, `subcategory/`, `subsubcategory/` | Three levels: public reads, seller writes |
| Products and inventory | `product/` | CRUD, images, stock, prices, public browse, filters, search, detail with view count |
| Secondary category paths | `productCategoryLink/` | A product can appear under extra paths (Phase 21) |
| Specifications | `specification/` | One per product, shown in public detail (Phase 22 Stage 3) |
| Seller onboarding | `business/`, `kyc/`, `bank/` | One record each per seller |
| Seller dashboard | `dashboard/` | Overview, inventory, statistics, sales report, settings, product edit and status |
| Advertisements | `advertisement/` | Seller ads (image or video) on a category path |
| Cart, address, checkout | `cart/`, `address/`, `checkout/` | Customer purchase flow |
| Orders, payments | `order/`, `payment/` | One order and one payment per seller per checkout |
| Returns and refunds | `refund/` | Customer return/exchange requests; seller review |
| Buyer landing | `recentlyViewed/` (+ product view) | Recently viewed products |

**Phase 21 (Electronics) and Phase 22 (Appliance)** are category trees and features built on these same modules. They are not separate code folders.

---

## 5. Travel stages 1–10 · IMPLEMENTED (status per stage above)

| Stage | Vertical | Endpoints | Data |
|---|---|---|---|
| 1 | Taxonomy + landing feed | 3 | `travellistings` + static taxonomy |
| 2 | Flights (one-way search, cheapest per route) | 4 | `travelflights` |
| 3 | Hotels (stay search, trending) | 4 | `travelhotels` |
| 4 | Holiday packages (search, trending) | 4 | `travelpackages` |
| 5 | Buses (search, popular routes) | 4 | `travelbuses` |
| 6 | Trains (station search, class and quota) | 3 | `traveltrains` |
| 7 | Car rentals (per day / per trip) | 3 | `travelcars` |
| 8 | Activities: **information only** | 2 | Static |
| 9 | Visa: **information only** | 2 | Static |
| 10 | Insurance: **indicative demo plans** | 3 | `travelinsuranceplans` |

**Not implemented in Travel:**

- booking, reservation or ticketing;
- PNR;
- payment, cancellation or refund;
- real-time availability;
- provider integration;
- visa applications;
- insurance policy issue.

The API says so explicitly in its responses: `bookingAvailable: false`, `pnrSupported: false`, `policyIssued: false`, and a disclaimer on every insurance response.

---

## 6. Seller authentication flow · IMPLEMENTED

```
POST /api/seller/register  {name,email,username,password,confirmPassword,phone}
      → password hashed (bcrypt, 10 rounds) → Seller saved → JWT {id, type:"seller"}
POST /api/seller/login     {email,password}
      → bcrypt.compare → JWT {id, type:"seller"} (expires JWT_EXPIRES_IN, default 7d)
Protected seller route     Authorization: Bearer <token>
      → seller/middleware/authMiddleware.protect
        verify signature → require type === "seller" → load Seller → req.seller
Forgot password            POST /forgot-password → OTP (returned in dev) → POST /verify-otp → POST /reset-password
```

**Key points:**

- The `password`, `otp` and `otpExpiry` fields are `select: false`, so queries never return them unless asked.
- Any failure returns **401**, with one of these messages: "no token", "token failed or expired", "Not authorized as a seller", or "Seller belonging to this token no longer exists".

---

## 7. Customer authentication flow · IMPLEMENTED

```
POST /api/user/login/request-otp {identifier: username | email | phone}
      → 6-digit OTP saved with expiry (10 min default) → returned in the response (development only)
POST /api/user/login/verify-otp  {identifier, otp}
      → OTP checked and cleared → JWT {id, type:"user"}
Protected customer route  Authorization: Bearer <userToken>
      → user/middleware/userAuthMiddleware.protect → require type === "user" → req.user
Optional auth             GET /api/products/view/:id uses optionalUserAuth:
      guest = view only; a valid customer token also records Recently Viewed
```

**Key point:** both token types are signed with the same secret. The **`type` claim** plus **separate middleware** guarantee that a seller token can never call customer routes, and a customer token can never call seller routes.

---

## 8. Product management flow · IMPLEMENTED · TESTED (live, Phase 21 and Phase 22 suites)

1. The seller reads the category tree: `GET /api/categories` → `/api/subcategories?categoryId=` → `/api/subsubcategories?subcategoryId=`.
2. `POST /api/products`. The path is validated (category → subcategory → sub-subcategory); `categoryLevel` is either `subSubCategory` or `subcategory`.
3. Optional:
   - `POST /api/products/:id/images` (multer);
   - `POST /api/specification/:productId`;
   - `POST /api/products/:id/category-links` (secondary path).
4. Manage the product:
   - `GET /api/products/my`, `GET`/`PUT`/`DELETE /api/products/:id`;
   - `PUT /api/seller/dashboard/product/:productId[/status]`.
5. Public discovery: `GET /api/products`, with these filters:
   - category, subcategory, sub-subcategory (including secondary paths);
   - `brand`;
   - effective-price range (`minPrice`, `maxPrice`);
   - `hasDiscount`, `excludeOutOfStock`;
   - sort, for example `discountDesc` or `viewCountDesc`.
6. `GET /api/products/view/:id` returns the public detail plus the `specifications` object. It **increments `viewCount`**.

---

## 9. Cart and checkout flow · IMPLEMENTED · TESTED (live, Phase 21 E2E)

```
POST /api/user/cart/items {productId, quantity}        → validates active product and stock
PUT  /api/user/cart/items/:itemId {quantity}           → recalculates; unit price = discountPrice ?? actualPrice
GET  /api/user/cart                                    → items, savedForLater, summary {subtotal, discount, totalAmount}
POST /api/user/checkout {addressId, paymentMethod: cod|upi|card}
   1. re-read every product live (price, status, stock, seller)
   2. group items by seller
   3. guarded atomic stock decrement: findOneAndUpdate({stock ≥ qty}) → 409 on a race, with stock restored
   4. one Order + one Payment (status "pending") per seller; on failure, delete the ones created and restore stock
   5. remove only the ACTIVE cart items (saved-for-later items stay)
   → 201 {orders:[…]}
```

**Limitation:** no payment gateway is integrated. Every payment stays `pending`, so dashboard revenue does not increase.

---

## 10. Orders and refunds flow

| Step | Endpoint | Status |
|---|---|---|
| Customer order list and detail | `GET /api/user/orders`, `/api/user/orders/:orderId` | IMPLEMENTED · TESTED (live, E2E suites) |
| Seller order detail | `GET /api/orders/:orderId` | IMPLEMENTED · TESTED (live, E2E) |
| Seller order list | `GET /api/orders` | IMPLEMENTED · requests in "My Collection" |
| Sales report | `GET /api/seller/dashboard/sales-report` (filters `filter`, `paymentMode`, paging) | IMPLEMENTED · TESTED (live, E2E) |
| Return eligibility | `GET /api/user/returns/eligibility/:orderId/:orderItemId` | IMPLEMENTED · REQUESTS PREPARED |
| Create return or exchange | `POST /api/user/returns` | IMPLEMENTED · REQUESTS PREPARED |
| Seller review (`pending` → `approved` / `rejected` / `processed`) | `GET` / `PUT /api/seller/dashboard/refunds/:refundId` | IMPLEMENTED · REQUESTS PREPARED |
| Order status changes (confirmed, delivered, cancelled) | — | **LIMITATION:** the model supports them, but no route changes them |
| Actual money refund | — | **LIMITATION:** there is no payment gateway |

**Design point:** orders store **snapshots** of the product name, price and delivery address, so later edits never change order history.

---

## 11. Advertisement module · IMPLEMENTED · TESTED (live: Phase 20 runs, Phase 21 Stages 2 and 4, Phase 22 Stage 2)

| Endpoint | Purpose |
|---|---|
| `POST /api/seller/advertisements` (multipart) | Create an ad: image or video (with a size limit); type `weekend_sale`, `monthly_sale` or `seasonal_sale`; tied to the seller's own product and a category path |
| `GET /api/seller/advertisements` | List the seller's ads; removed ads are excluded |
| `PUT /api/seller/advertisements/:id/status` | Pause or resume |
| `DELETE /api/seller/advertisements/:id` | Remove (soft: `status` becomes `removed`) |

**Rules:**

- The category path must be a valid hierarchy.
- The product must belong to the seller and match the path.
- `sourceLink` is `primary` (the product's own path) or `secondary` (through a `ProductCategoryLink`).
- Protections stop a product's path change or deletion from silently orphaning its ads (Phase 21 decisions D2 and D3).

**Limitation:** there is no public endpoint that serves ads to shoppers. Public ad discovery is **PLANNED**.

---

## 12. MongoDB models and relationships · IMPLEMENTED

```
Seller ─┬─< Product >── Category ─< Subcategory ─< SubSubcategory
        │      ├─< ProductCategoryLink (secondary paths, unique per path)
        │      ├── Specification (1 per product)
        │      └─< Advertisement (primary | secondary → ProductCategoryLink)
        ├── BusinessInfo / Kyc / BankDetails (1 each per seller)
        ├─< Order >── User          (items + delivery address = snapshots)
        │     └── Payment (1 per order: method, status "pending")
        └─< Refund >── Order, Product, User
User ─┬── Cart (1 per user; items → Product, active | saved)
      ├─< Address
      └─< RecentlyViewed (unique user + product)
Travel: 8 independent collections (travellistings, travelflights, travelhotels, travelpackages,
        travelbuses, traveltrains, travelcars, travelinsuranceplans); optional ownerId → Seller (unused)
```

- **18 e-commerce models + 8 travel models.**
- **Uniqueness is enforced by indexes:**
  - one cart per user;
  - one specification per product;
  - one onboarding record of each kind per seller;
  - no duplicate category links;
  - no duplicate recently-viewed rows.

---

## 13. API route organization · IMPLEMENTED

| Prefix family | Who | Examples |
|---|---|---|
| `/api/seller/*`, `/api/profile`, `/api/onboarding/*`, `/api/orders`, `/api/specification`, `/api/seller/advertisements`, `/api/seller/dashboard/*` | Seller JWT | dashboard, sales report, ads, refunds |
| `/api/user/*` | Customer JWT (except the login routes) | cart, addresses, checkout, orders, returns, recently viewed |
| `/api/categories`, `/api/subcategories`, `/api/subsubcategories`, `/api/products` (GET) | Public reads; seller writes | catalogue and browse |
| `/api/travel/*` | Public, GET only | 10 routers, 32 endpoints |

In total: 125 endpoints, 31 routers, and one 404 handler.

---

## 14. Postman collection organization

**Current, on disk (`claude/newman/`):**

- 26 collections: 15 e-commerce (Phases 20–22) and 11 travel;
- 25 environments (gitignored, with secrets);
- 4 identical duplicates in `Claude outputs/`.

**Planned** (`POSTMAN-ORGANIZATION-PLAN.md`, not yet carried out):

| Workspace | Collections |
|---|---|
| E-commerce Backend APIs | EC-REF (new reference collection, one clean request per endpoint) · EC-REG (historical phase suites, imported unchanged) · EC-E2E (single-use end-to-end suites) · EC-ARCHIVE (the Phase 20 cleanup collection; better not imported at all) |
| Travel Backend APIs | TR-REF (32 GETs) · TR-REG (10 stage suites) · TR-ALL (consolidated regression suite, 481 requests) |

**Secrets:** keep them in *Current value* only. Every environment has a seller password, and the E2E environments also hold a customer identifier.

---

## 15. Safe manual API demonstration (read-only)

**Do not run:**

- Phase 22 Final E2E;
- `phase20-run3-cleanup`;
- any Phase 21 Stage 1–4 or Phase 22 Stage 2–3 suite;
- any POST, PUT or DELETE that changes data;
- the Collection Runner on any mutating suite.

**Before the meeting:**

- start the backend (`npm run dev`) and confirm that exactly one process is on port 5000;
- create a small demo environment with `baseUrl`, the seller login (as *Current value*) and an empty `token`;
- have the travel fixtures applied.

| # | Request | Auth | Changes data? | What to point out |
|---|---|---|---|---|
| 1 | `GET /` | None | No | Health check: "Seller Dashboard Backend API is running" |
| 2 | `POST /api/seller/login` | None | **No** (it only reads the seller) | Returns a JWT. Save it as `token`. |
| 3 | `GET /api/categories` → `GET /api/subcategories?categoryId=<Appliance>` → `GET /api/subsubcategories?subcategoryId=<Large Appliances>` | None | No | Three-level catalogue tree |
| 4 | `GET /api/products?categoryId=<Appliance>&brand=Bosch&minPrice=30000&maxPrice=40000&hasDiscount=true&excludeOutOfStock=true&sort=discountDesc` | None | No | Rich public filtering on effective price |
| 5 | `GET /api/products/my` | Seller | No | Ownership scoping: only this seller's products |
| 6 | `GET /api/seller/dashboard/overview` and `GET /api/seller/dashboard/sales-report?limit=5` | Seller | No | Stock buckets, orders and the revenue limitation (pending payments) |
| 7 | `GET /api/seller/advertisements` | Seller | No | Ads with `sourceLink` primary or secondary |
| 8 | **Auth separation:** `GET /api/user/orders` with the **seller** token | Seller token on a customer route | No | **401 "Not authorized as a user"**: typed JWTs work |
| 9 | `GET /api/travel/taxonomy` | None | No | 9 travel groups |
| 10 | `GET /api/travel/flights/options` → `GET /api/travel/flights/cheapest` → `GET /api/travel/flights/search?from=<code>&to=<code>&departureDate=<date>`, using a route and date taken from the `/cheapest` response | None | No | Options → search with real catalogue data, pagination and `dataSource: "internal-catalog"` |
| 11 | `GET /api/travel/hotels/search?city=Goa&checkIn=2020-01-01&checkOut=2020-01-02` | None | No | **400 "checkIn must not be in the past (today is … Asia/Kolkata)"**: strict validation |
| 12 | `GET /api/travel/insurance/options` | None | No | Disclaimer and `policyIssued: false`: honest scope |

**Avoid during the demo, because these change data:**

| Request | What it writes |
|---|---|
| `GET /api/products/view/:id` | +1 `viewCount` |
| `GET /api/user/cart` | Creates an empty cart if the customer has none |
| Customer OTP login (`request-otp` / `verify-otp`) | Writes and clears the OTP fields |

If you want the customer side or the guard demonstration, use the **read-only Session plan A** in `claude/organization-review/phase22-manual-testing-checklist.md`. B02 fails on purpose and the create gate stays closed, so nothing is created.

---

## 16. Important technical decisions

| Decision | Why |
|---|---|
| Typed JWT claim (`type`) plus separate seller and customer middleware | One shared secret, with no cross-role access |
| Customers log in by OTP only; sellers by password | Matches the Figma flows; customers have no password to manage |
| Order and refund **snapshots** | Order history never changes when products or addresses are edited |
| Checkout: guarded atomic stock decrement + compensating rollback; one order per seller | Prevents overselling without needing replica-set transactions; supports multi-vendor carts |
| Uniqueness enforced by database indexes | The database refuses duplicates even if application code has a bug |
| Secondary category paths (`ProductCategoryLink`) instead of multiple `categoryId` fields | The product keeps a single primary path; extra visibility is explicit and auditable |
| Travel as an isolated, read-only module with its own collections | No risk to verified e-commerce totals; booking can be designed separately later |
| Strict query validation in Travel (unknown or repeated parameters → 400; dates checked in Asia/Kolkata) | Predictable, safe filters; clear errors for the frontend |
| Test suites with rerun guards, gates and stop-on-first-failure | Tests that change data can never silently run twice or continue after a failure |
| Insert-only, dry-run-first fixture scripts | Demo data loads safely and repeatably into a shared database |

---

## 17. Current limitations · LIMITATION

**E-commerce:**

1. **No payment gateway.** Every payment is `pending`, `paidAt` stays null, and dashboard revenue stays at 0 for completed payments.
2. **No order-status workflow.** Orders stay `pending`; there is no confirm, deliver or cancel endpoint.
3. **Refunds:** the request and review flow exists, but no money moves.
4. **OTP in the response:** in development, OTPs are returned in API responses and logged to the console. This must be removed before production.
5. **Local storage:** uploads are kept on local disk (`uploads/`).
6. **No public advertisement endpoint** for shoppers.
7. **Not supported:** ratings and reviews, delivery dates, COD eligibility, Top Brands and bestsellers.
8. **Every 500 response includes `error.message`.**
9. **Git:** the last commit is Phase 17. Phases 18–22 and Travel exist only in the working folder, and an unfinished `git add -p` was left open.

**Travel:**

10. **No transactions:** no booking, reservation, ticketing, PNR, payment, cancellation or refund.
11. **Static counts:** seat, room and unit counts are fixed numbers used only for filtering; there is no real availability.
12. **Data:** fictional demo data, no providers, and no admin API to manage it.
13. **Feature gaps:** flights are one-way only; Tatkal is a label only; insurance prices are indicative only.
14. **Test expiry:** the travel test suites stop passing after 2027-12-15.

**Testing:**

15. **Phase 22 Final E2E:** completion is unconfirmed, and it cannot be rerun (the B02 guard).
16. **Travel Stages 3–10:** the live result is not recorded; they were validated offline.
17. **Phase 15–19 features:** no recorded live run results in the documents.

---

## 18. Future development opportunities · PLANNED

| Priority | Item |
|---|---|
| 1 | Commit Phases 18–22 and Travel to Git (full snapshot), then tag |
| 2 | Payment gateway integration, plus payment-status updates, `paidAt` and revenue |
| 3 | Order-status workflow (confirm, ship, deliver, cancel) with stock restore on cancel |
| 4 | Real refund settlement linked to the payment gateway |
| 5 | Public advertisement banners; Top Brands and bestsellers; ratings and reviews |
| 6 | Remove OTPs from responses; integrate email or SMS delivery |
| 7 | Hide `error.message` in production; add rate limiting; add a security-headers middleware |
| 8 | Cloud file storage for uploads |
| 9 | Travel: admin API for data; round-trip flights; real availability; later a separate `TravelBooking` model and payment (as designed in `travel-booking-backend-compatibility-audit.md`) |
| 10 | Postman: build the EC-REF and TR-REF reference collections; add coverage for onboarding, returns and recently viewed |

---

## 19–20. Common questions Boopalan might ask, with answers from the code

| # | Question | Answer (based on the actual implementation) |
|---|---|---|
| 1 | How do you stop a customer token from calling seller APIs? | Every JWT carries `type: "seller"` or `"user"`. Each `protect` middleware rejects the wrong type with 401 ("Not authorized as a seller" or "…as a user") **before** loading the account. |
| 2 | Why OTP for customers but a password for sellers? | That is the Figma flow: customers have no password field at all. Sellers use bcrypt-hashed passwords, with OTP only for password reset. |
| 3 | What happens if two customers buy the last unit at the same time? | Checkout decrements stock with a guarded `findOneAndUpdate({ stock ≥ quantity })`. The loser gets **409**, and any stock it already took is restored. |
| 4 | Do you use MongoDB transactions? | No. Checkout uses guarded updates with **compensating rollback**: created orders and payments are deleted and stock restored if a later step fails. Transactions are a possible future upgrade (they need a replica set). |
| 5 | A cart has products from 3 sellers. What happens? | Checkout creates **3 orders and 3 payments**, one per seller. Each seller sees only their own order. |
| 6 | Is payment integrated? | **No.** The `cod`, `upi` and `card` methods are recorded, but every payment is `pending`. Nothing completes it, so dashboard revenue does not increase. This is documented and asserted in the tests. |
| 7 | If a seller changes a product price, does an old order change? | No. Order items store a snapshot of the name and price, and the delivery address is a snapshot too. |
| 8 | How is a product placed in more than one category? | It has one primary path on the product, plus `ProductCategoryLink` documents for secondary paths. A unique index blocks duplicate links, and browse returns each product once. |
| 9 | How do you prevent duplicate onboarding records? | Unique indexes on `sellerId` in BusinessInfo, Kyc and BankDetails. |
| 10 | Can Travel break e-commerce? | Its code is isolated: own folder, prefix and collections, GET only, no auth. It shares only the server, the database connection and the `slugify` utility. Every travel test suite checks that seller products, dashboard figures and categories are unchanged. |
| 11 | Can I book a flight? | **No.** Travel is catalogue search only. Responses state `bookingAvailable: false` or `pnrSupported: false`. Booking is planned as a separate design. |
| 12 | Where does travel data come from? | Fictional internal demo rows, loaded by insert-only fixture scripts that default to a dry run. Every response says `dataSource: "internal-catalog"`. |
| 13 | How is travel search validated? | Unknown, repeated or nested parameters → 400. Dates must be real and not in the past, using Asia/Kolkata. Party sizes have limits. Sorts always end with `_id`. Total and page come from one `$facet` query. |
| 14 | How did you test all this? | Phase-wise Postman/Newman suites. Phase 21 and Phase 22 Stage 2/3 were run live. Travel 1–2 were run live; Travel 3–10 were validated offline (481 requests, 2,349 assertions). Use the labels in the evidence table; do not over-claim. |
| 15 | Why can't you rerun Phase 22 Final E2E? | It creates a product, an order and a payment. Its B02 rerun guard stops it because `Phase 22 E2E Washing Machine` already exists. That is the safety design working. |
| 16 | What is your biggest risk right now? | Git: Phases 18–22 and Travel are not committed. Next is the missing payment and order-status workflow. |
| 17 | What does a 500 response look like? | `{ success: false, message, error }`. `error` holds `error.message`, which should be hidden in production. |
| 18 | How are images uploaded? | With multer, to `uploads/` on local disk, served at `/uploads`. Each module has its own upload middleware; the advertisement one checks MIME type and size. |

---

## 21. Five-minute presentation script

**0:00–0:30 · Introduction**

> "This is my backend for a multi-vendor e-commerce platform, built with Node.js, Express and MongoDB through Mongoose. It has 93 e-commerce endpoints for sellers and customers. Inside the same server there is a separate, read-only Travel catalogue with 32 endpoints. Everything follows one module pattern: routes, controllers, models, and a common `{success, message, data}` response."

**0:30–1:15 · Architecture and authentication**

> "`app.js` loads the environment, connects to MongoDB, and mounts 31 routers before a 404 handler. There are two kinds of users. Sellers log in with a bcrypt password; customers log in with an OTP. Both get JWTs, but each token carries a `type` claim and each role has its own middleware. So a seller token can never call customer routes, and the other way round. I'll show that live as a 401."

**1:15–2:15 · Commerce flow**

> "Sellers onboard (business info, KYC, bank details) and manage products in a three-level category tree, with optional secondary paths, specifications and advertisements. Customers browse with filters on brand, effective price, discount and stock. Then cart and checkout. Checkout re-reads every product, decrements stock atomically so we never oversell, and creates one order and one payment per seller. If anything fails it rolls back. Orders keep snapshots of price and address, so history never changes."

**2:15–3:00 · Travel**

> "Travel covers ten stages: taxonomy and landing, flights, hotels, packages, buses, trains, car rentals, activities, visa, and insurance. Each catalogue vertical has the same pattern: options, search and detail, with strict validation and paging. To be clear: it is search only. There is no booking or payment, and the API itself says so in its responses."

**3:00–4:00 · Live demo (read-only)**

> Show these requests from section 15:
>
> - #1 health check;
> - #2 seller login;
> - #4 filtered product browse;
> - #6 dashboard;
> - #8 seller token on a customer route → 401;
> - #10 flight search;
> - #11 past date → 400.
>
> "Everything I'm showing is read-only. The test suites that change data have rerun guards, so they can't run twice by accident."

**4:00–4:40 · Testing and honesty**

> "Each phase has Postman and Newman suites. Phase 21 and Phase 22 Stages 2 and 3 were run against the live backend. Travel Stages 1 and 2 were live-tested; Stages 3 to 10 were validated offline, with 481 requests and 2,349 assertions. The Phase 22 final end-to-end run is guarded: it stopped at its rerun guard because its product already exists, which is the protection working."

**4:40–5:00 · Limitations and next steps**

> "Known limitations: no payment gateway, so payments stay pending; no order-status workflow; Travel has no booking; and Phases 18 to 22 still need to be committed to Git. My next steps are the Git snapshot, then payment and order status, then the Postman reference collections. I'd value your advice on the payment gateway choice."

---

*This guide is documentation only. No backend code, Postman file, database record or Git state was changed to produce it, and no API or Newman request was executed.*
