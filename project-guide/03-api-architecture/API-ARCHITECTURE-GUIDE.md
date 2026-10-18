# Backend API Architecture Guide: E-commerce + Travel

**Project:** `D:\e-com\seller-backend-final`
**Audience:** developers on the project and Boopalan (senior developer)
**Prepared:** 2026-10-18
**Authority:** the source code. Read for this guide:

- `app.js`, `config/db.js`, `package.json`, `.env.example` (key names only);
- all 31 route files;
- both authentication middleware files and the 3 upload middleware files;
- `shared/utils/*`;
- the seller, customer, checkout and travel controllers;
- all 26 models.

Companion documents: `01-ecommerce/ECOMMERCE-MODULE-OVERVIEW.md`, `02-travel/TRAVEL-MODULE-OVERVIEW.md`, `05-senior-demo/SENIOR-PRESENTATION-GUIDE.md`.

### Labels used in this guide

| Label | Meaning |
|---|---|
| ✅ **VERIFIED** | Read directly in the current source code |
| ⚠️ **FINDING** | A verified behaviour that is a risk or gap |
| 💡 **RECOMMENDATION** | A suggested improvement. **Not implemented.** |

---

## 1. Complete project architecture ✅ VERIFIED

```
                               ┌──────────────────────────────────────────────┐
  Clients                      │            Node.js process (app.js)           │
  ───────                      │                                              │
  Seller dashboard  ──┐        │  dotenv ─► connectDB() ─► Express app        │
  Customer web/app  ──┼──HTTP─►│   cors() · express.json() · /uploads static  │
  Travel frontend   ──┤        │                                              │
  Postman / Newman  ──┘        │  ┌──────────── E-commerce (21 routers) ────┐ │
                               │  │ seller · profile · user · categories …  │ │
                               │  │ products · onboarding · dashboard · ads │ │
                               │  │ cart · addresses · checkout · orders …  │ │
                               │  └─────────────────────────────────────────┘ │
                               │  ┌──────────── Travel (10 routers) ────────┐ │
                               │  │ /api/travel + 9 vertical routers (GET)  │ │
                               │  └─────────────────────────────────────────┘ │
                               │  404 handler                                 │
                               └──────────────┬───────────────────────────────┘
                                              │ Mongoose (one connection)
                                              ▼
                               ┌──────────────────────────────────────────────┐
                               │ MongoDB (MONGO_URI)                          │
                               │  18 e-commerce collections + 8 travel ones   │
                               └──────────────────────────────────────────────┘
                               Local disk: uploads/{products,kyc,advertisements}
```

| Fact | Value |
|---|---|
| Style | **Modular monolith.** One Express app and one process. Each business area is a folder with `routes/`, `controllers/`, `models/` and an optional `middleware/`. |
| Modules | 20 e-commerce folders + `travel/` + shared `config/`, `shared/utils/` |
| Routers mounted | 31: 21 e-commerce, 10 travel |
| Endpoints | **125**: 93 e-commerce, 32 travel; plus `GET /` (health) and static `/uploads/*` |
| Database | One MongoDB database through one Mongoose connection; 26 models |
| Runtime dependencies | express ^4.19.2, mongoose ^8.5.0, jsonwebtoken ^9.0.2, bcryptjs ^2.4.3, multer ^1.4.5-lts.1, dotenv ^16.4.5, cors ^2.8.5 |
| Development dependencies | nodemon, newman, mongodb-memory-server |
| Configuration (`.env.example` keys) | `PORT`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `OTP_EXPIRES_MINUTES` |

---

## 2. Express application startup flow ✅ VERIFIED (`app.js`, `config/db.js`)

| # | Step | Code |
|---|---|---|
| 1 | Load the environment | `require("dotenv").config()` |
| 2 | Require 31 route modules | Every route file is required at the top. Requiring a route also loads its controllers and models (which registers the Mongoose schemas). The upload middlewares create their `uploads/...` folders if missing. |
| 3 | Connect to MongoDB | `connectDB()` → `mongoose.connect(process.env.MONGO_URI)`. On failure it logs the error and calls `process.exit(1)`. **It is not awaited**: `app.listen` runs straight after, while Mongoose buffers queries until connected. |
| 4 | Create the app | `const app = express()` |
| 5 | Global middleware | `app.use(cors())` (all origins) · `app.use(express.json())` (default 100 kb limit) · `app.use("/uploads", express.static(...))` |
| 6 | Health route | `GET /` → `{ success: true, message: "Seller Dashboard Backend API is running" }` |
| 7 | Mount routers | The 21 e-commerce `app.use(prefix, router)` lines, then the 10 travel ones |
| 8 | 404 handler | `app.use((req,res) => 404 { success:false, message:"Route <url> not found" })` |
| 9 | Listen | `app.listen(process.env.PORT \|\| 5000)` |

Mongoose builds each model's indexes, and creates its collection, when the model is first used after connecting. This is Mongoose's default `autoIndex` behaviour; there is no migration tool.

---

## 3. API request lifecycle ✅ VERIFIED

```
Request
  │
  ├─1─ cors()                      adds CORS headers (any origin)
  ├─2─ express.json()              parses a JSON body into req.body (malformed JSON → Express default error, see §10)
  ├─3─ /uploads static?            serves the file and stops
  ├─4─ router matched by prefix    e.g. /api/user/cart → cartRoutes
  │     ├─ route middleware        protect / optionalUserAuth / multer upload (only where declared)
  │     └─ controller              validate → query models → shape JSON → res.status(..).json(..)
  ├─5─ no router matched           → 404 JSON handler
  └─   (no global error-handling middleware is registered)
```

Each controller wraps its work in `try { … } catch (error) { 500 }`, so database exceptions return JSON.

---

## 4. Route → middleware → controller → model flow ✅ VERIFIED

| Layer | Responsibility | Example (add to cart) |
|---|---|---|
| **Route** (`cart/routes/cartRoutes.js`) | Maps method + path to middleware and controller | `router.post("/items", protect, addToCart)` |
| **Middleware** | Authentication (`protect`, `optionalUserAuth`) and file uploads (multer) | `user/middleware/userAuthMiddleware.protect` → sets `req.user` |
| **Controller** (`cart/controllers/cartController.js`) | Input validation, ownership scoping (`req.user._id` / `req.seller._id`), business rules, response shaping | Validates `productId` and `quantity`; checks the product is active and in stock; updates the cart |
| **Model** (`cart/models/cart.js`, `product/models/product.js`) | Schema, validation, references, indexes | `Cart { userId (unique), items[{ productId → Product, quantity, status }] }` |

**Mounting patterns** (all verified):

- A **sub-resource route lives in a parent router.** For example, `POST /api/products/:id/category-links` is declared in `productRoutes.js` but handled by `productCategoryLink/controllers/...`.
- A **cross-module controller can be reused.** `dashboardRoutes.js` mounts `bankDetailsController.updateBankDetails` and `sellerController.changePassword`.
- **Upload wrappers turn multer errors into JSON 400** for products (`handleImageUpload`) and advertisements (`handleMediaUpload`). ⚠️ The KYC routes call multer directly, without a wrapper (§10).
- **Route order:** static paths are declared before `/:id` (for example `/api/products/my`, `/view/:id`, `/search`, and the travel `/options`, `/search`, `/trending`).

---

## 5. Seller authentication architecture ✅ VERIFIED

| Component | File | Behaviour |
|---|---|---|
| Model | `seller/models/seller.js` | Unique `email` (lower-cased) and `username`. `password`, `otp`, `otpExpiry` and `isOtpVerified` are all `select: false`. |
| Register | `POST /api/seller/register` | Checks all fields and that the password matches the confirmation; 409 on a duplicate email or username; `bcrypt.genSalt(10)` + `hash` |
| Login | `POST /api/seller/login` | `findOne({ email: email.toLowerCase() }).select("+password")` → `bcrypt.compare` → `generateToken(id, "seller")`. Both failure cases return the same 401 "Invalid email or password". |
| Password reset | `forgot-password` → `verify-otp` → `reset-password` | A 6-digit OTP with an expiry. `isOtpVerified` must be true before a reset. |
| Token | `shared/utils/generateToken.js` | `jwt.sign({ id, type }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN \|\| "7d" })` |
| Guard | `seller/middleware/authMiddleware.js` → `protect` | Needs a `Bearer` header → `jwt.verify` → **`decoded.type === "seller"`** → `Seller.findById` → `req.seller`. Every failure is 401. |
| Used by | `/api/seller/dashboard` (GET), `/api/profile`, `/api/onboarding/*`, `/api/seller/dashboard/*`, `/api/seller/advertisements`, `/api/specification`, `/api/orders`, product and category writes | |

---

## 6. Customer authentication architecture ✅ VERIFIED

| Component | File | Behaviour |
|---|---|---|
| Model | `user/models/user.js` | Unique `username`, `email`, `phone`; **no password field**; `otp` and `otpExpiry` are `select: false` |
| Request OTP | `POST /api/user/login/request-otp` `{identifier}` | Finds the user by username, email or phone (`$or`); generates a 6-digit OTP with an expiry of `OTP_EXPIRES_MINUTES` (default 10) and saves it. ⚠️ **Returns the OTP in the response and logs it to the console** (development behaviour, marked in the code "remove once a real SMS/email service is connected"). |
| Verify OTP | `POST /api/user/login/verify-otp` `{identifier, otp}` | Checks that the OTP exists, has not expired and matches. **Clears it (single use)**, then issues `generateToken(id, "user")`. |
| Resend | `POST /api/user/login/resend-otp` | Reuses `requestOtp` |
| Guard | `user/middleware/userAuthMiddleware.js` → `protect` | The same steps as the seller guard, but requires **`decoded.type === "user"`** and loads `User` → `req.user` |
| Optional guard | `optionalUserAuth` (only on `GET /api/products/view/:id`) | Never rejects. A valid customer token sets `req.user`, which records Recently Viewed; anything else continues as a guest. |
| Used by | `/api/user/profile`, `/api/user/cart`, `/addresses`, `/checkout`, `/orders`, `/returns`, `/recently-viewed` | |

**Why roles cannot cross:**

- Both token kinds share `JWT_SECRET`, so the `type` claim is the role boundary.
- Each middleware rejects the other type with 401 ("Not authorized as a seller" / "Not authorized as a user"), **before** any database lookup.

---

## 7. MongoDB connection and models ✅ VERIFIED

**Connection:** `config/db.js` calls `mongoose.connect(MONGO_URI)` and logs the host. On error it logs and exits. There is no retry or reconnect logic beyond the driver's defaults.

| Domain | Models (collection) |
|---|---|
| Identity | `Seller` (sellers), `User` (users) |
| Catalogue | `Category`, `Subcategory`, `SubSubcategory` (unique slugs), `Product`, `ProductCategoryLink`, `Specification` |
| Seller onboarding | `BusinessInfo`, `Kyc`, `BankDetails` (each unique on `sellerId`) |
| Marketing | `Advertisement` (index `categoryLinkId + status`) |
| Customer commerce | `Cart` (unique `userId`), `Address`, `Order`, `Payment`, `Refund`, `RecentlyViewed` (unique `userId + productId`) |
| Travel (isolated) | `TravelListing`, `TravelFlight`, `TravelHotel`, `TravelPackage`, `TravelBus`, `TravelTrain`, `TravelCar`, `TravelInsurancePlan` (each has a compound index starting with `status`) |

**Conventions:**

- All models use `timestamps: true`.
- References use `ObjectId` + `ref`.
- Enums are enforced in the schema (statuses, payment methods, ad types, travel classes…).
- Travel models add strict validators: date and time patterns, codes, discount below the base price, cross-field rules.

---

## 8. E-commerce API namespaces ✅ VERIFIED (93 endpoints)

| Namespace | Auth | # | Purpose |
|---|---|---|---|
| `/api/seller` | Public (dashboard: S) | 6 | Register, login, forgot/verify/reset password, dashboard summary |
| `/api/profile` | S | 2 | Seller profile read and update |
| `/api/user` | Public (profile: C) | 4 | Customer OTP login, profile |
| `/api/categories` | GET P, writes S | 4 | Top-level categories |
| `/api/subcategories` | GET P, writes S | 5 | Second level |
| `/api/subsubcategories` | GET P, writes S | 5 | Leaf level |
| `/api/products` | browse, search, link list P · `view/:id` opt-C · rest S | 12 | Catalogue, images, secondary links |
| `/api/onboarding/business-info`, `/kyc`, `/bank-details` | S | 3 + 3 + 3 | Seller onboarding (KYC uses multipart upload) |
| `/api/seller/dashboard` | S | 12 | Overview, inventory, statistics, sales report, settings, product edit and status, bank, password |
| `/api/seller/dashboard/refunds` | S | 3 | Seller refund review |
| `/api/seller/advertisements` | S | 4 | Ads (multipart upload) |
| `/api/specification` | S | 4 | Product specifications |
| `/api/orders` | S | 2 | Seller order views |
| `/api/user/cart` | C | 7 | Cart, save for later |
| `/api/user/addresses` | C | 6 | Address book |
| `/api/user/checkout` | C | 1 | Checkout |
| `/api/user/orders` | C | 2 | Customer order views |
| `/api/user/returns` | C | 4 | Return and exchange requests |
| `/api/user/recently-viewed` | C | 1 | Recently viewed |

`S` = seller JWT · `C` = customer JWT · `P` = public · `opt-C` = optional customer JWT.

⚠️ **Prefix overlap:**

- `/api/seller` and `/api/seller/dashboard` (plus `/refunds`) are separate routers. Express matches them by path, and there are no route collisions today.
- `/api/user` (auth) and `/api/user/cart`, `/api/user/orders` … are likewise separate routers.

---

## 9. Travel API namespaces ✅ VERIFIED (32 endpoints, all public GET)

| Namespace | # | Endpoints |
|---|---|---|
| `/api/travel` | 3 | `/taxonomy`, `/listings`, `/listings/:id` |
| `/api/travel/flights` | 4 | `/options`, `/search`, `/cheapest`, `/:id` |
| `/api/travel/hotels` | 4 | `/options`, `/search`, `/trending`, `/:id` |
| `/api/travel/packages` | 4 | `/options`, `/search`, `/trending`, `/:id` |
| `/api/travel/buses` | 4 | `/options`, `/search`, `/routes`, `/:id` |
| `/api/travel/trains` | 3 | `/options`, `/search`, `/:id` |
| `/api/travel/cars` | 3 | `/options`, `/search`, `/:id` |
| `/api/travel/activities` | 2 | `/categories`, `/categories/:key` (static) |
| `/api/travel/visa` | 2 | `/services`, `/services/:key` (static) |
| `/api/travel/insurance` | 3 | `/options`, `/search`, `/:id` |

**How the two backends relate:**

- Travel shares the Express app, CORS and JSON parsing, the database connection, the 404 handler and `shared/utils/slugify.js`.
- It **reads and writes no e-commerce collection** and uses **no auth middleware**.
- E-commerce never imports Travel.
- Travel models have an optional `ownerId → Seller` that no controller uses.
- **No booking, payment or write endpoint exists in Travel.**

---

## 10. Error handling

### 10.1 Verified behaviour ✅

| Situation | What happens |
|---|---|
| Validation failure in a controller | `400 { success:false, message }` with a specific message |
| Authentication failure | `401 { success:false, message }` from `protect` |
| Not found, or not owned by the caller | `404 { success:false, message }` (ownership checks return 404, not 403, so no existence is leaked) |
| Conflict | `409`: used by the seller, category, onboarding (business, KYC, bank), specification, category-link, product, dashboard, checkout (stock race) and refund/return controllers. Examples: a duplicate email, username or slug, or a record that already exists. No controller uses 403. |
| Exception inside a controller | `500 { success:false, message, error: error.message }` (most controllers; the travel `serverError` helper does the same) |
| Unknown route or wrong method | App 404 handler → `{ success:false, message:"Route … not found" }` |
| Product image or ad media upload error | JSON 400 (the wrapper catches the multer error) |
| Travel query errors | 400 before any database call: unsupported, repeated or nested parameters; invalid or past dates; out-of-range values |
| Database unreachable at startup | Logged; the process exits with code 1 |

### 10.2 Findings ⚠️

| Finding | Effect |
|---|---|
| **No global error-handling middleware** (`app.use((err, req, res, next) => …)` does not exist) | Errors raised *outside* controller try/catch go to **Express's default handler**: malformed JSON bodies from `express.json()`, and multer errors on the KYC routes. That handler returns **HTML, not JSON**, and includes the stack trace unless `NODE_ENV=production`. |
| `error.message` returned in 500 responses | Internal details (database errors, validation internals) reach the client |
| `connectDB()` not awaited | The server accepts requests before MongoDB is connected; Mongoose buffers them (and times out if the connection never comes up) |

💡 **RECOMMENDATIONS (not implemented):**

- add one final JSON error-handling middleware after the 404 handler;
- wrap the KYC multer call like the product and ad uploads;
- return a generic message and log the detail when `NODE_ENV=production`;
- start listening only after the connection succeeds.

---

## 11. API response conventions ✅ VERIFIED

```json
// success
{ "success": true,  "message": "Hotels fetched successfully", "data": { … } }
// error
{ "success": false, "message": "checkIn must not be in the past (today is 2026-10-18 in Asia/Kolkata)" }
// server error
{ "success": false, "message": "Server error while …", "error": "<error.message>" }
```

| Convention | Where |
|---|---|
| `success` boolean + human-readable `message` on every JSON response | All controllers |
| Payload under `data` | All controllers. Exceptions at the top level: the login `token` (seller and customer) and, in development, the `otp` |
| Pagination object `{ page, limit, total, totalPages }` | Travel searches and the travel feed; dashboard sales report (`data.pagination`) |
| Status codes | 200 read/update · 201 create (register, product, checkout…) · 400 · 401 · 404 · 409 · 500 |
| Response shaping | Controllers return chosen fields. Sensitive model fields are `select: false`. Travel builds every public object field by field (internal counts, `status`, `ownerId` and `__v` are never returned). |
| Data provenance (Travel) | `dataSource: "internal-catalog"` or `"static-taxonomy"`; explicit `bookingAvailable: false`, `pnrSupported: false`, `policyIssued: false` flags |

---

## 12. Data relationships ✅ VERIFIED

```
Seller ─┬──< Product >── Category ──< Subcategory ──< SubSubcategory
        │       ├──< ProductCategoryLink        (unique: product + path)
        │       ├─── Specification               (unique: productId)
        │       └──< Advertisement               (sourceLink: primary | secondary → link)
        ├─── BusinessInfo / Kyc / BankDetails    (unique: sellerId)
        ├──< Order >── User                      (items[] + deliveryAddress are SNAPSHOTS)
        │       └─── Payment                     (orderId, sellerId, userId; status "pending")
        └──< Refund >── Order, Product, User     (address and bank/UPI snapshots)
User ──┬─── Cart                                 (unique: userId; items → Product, active | saved)
       ├──< Address
       └──< RecentlyViewed                       (unique: userId + productId)

Travel (no references into e-commerce except optional, unused ownerId → Seller):
TravelListing · TravelFlight · TravelHotel · TravelPackage · TravelBus · TravelTrain · TravelCar · TravelInsurancePlan
```

**Integrity rules enforced in code:**

- **Category path:** `shared/utils/categoryPath.js` checks that the category, subcategory and sub-subcategory form one hierarchy.
- **Checkout** (`checkout/controllers/checkoutController.js`):
  1. re-reads each product live;
  2. groups items by seller;
  3. decrements stock with a guarded atomic update (`stock >= qty`, 409 on a race);
  4. creates one Order and one Payment per seller;
  5. on failure, deletes what was created and restores stock (compensating rollback, not a MongoDB transaction);
  6. removes only the **active** cart items.
- **Ownership:** seller queries filter by `req.seller._id`, customer queries by `req.user._id`.

---

## 13. Security considerations

### 13.1 Implemented controls ✅ VERIFIED

| Control | Detail |
|---|---|
| Password hashing | bcryptjs, salt rounds 10 (sellers) |
| Sensitive fields hidden by default | `password`, `otp`, `otpExpiry`, `isOtpVerified` are `select: false` |
| Typed JWT + separate guards | The `type` claim blocks cross-role use of tokens |
| Expiring tokens | `JWT_EXPIRES_IN`, default 7 days |
| Single-use, expiring OTPs | Cleared after a customer verify. Seller reset requires `isOtpVerified`. |
| Ownership scoping | Every seller and customer resource is filtered by the caller's id; 404 for others' data |
| Uniform login failure | Seller login returns the same 401 for an unknown email and a wrong password |
| Upload filters | Product images: jpg, jpeg, png, webp, at most 10 files. Ads: image or mp4/webm, 1 file, **20 MB** maximum. |
| Strict input validation | Travel (whitelisted parameters, single values only, typed parsing) and many e-commerce validators. Login controllers call `.toLowerCase()` on identifiers, which incidentally rejects non-string (object) input with a 500. |
| Secrets out of Git | `.env`, environments and Newman reports are gitignored |

### 13.2 Findings ⚠️ (verified in code)

| # | Finding | Risk |
|---|---|---|
| S1 | **OTPs are returned in API responses** (customer `request-otp`, seller `forgot-password`) and logged to the console | Anyone who knows a customer's email, phone or username, or a seller's email, can log in as that customer or reset that seller's password. Acceptable only for local development; **must be removed before any deployment**. |
| S2 | **KYC documents are publicly downloadable.** They are stored in `uploads/kyc/` and `app.js` serves all of `uploads/` with `express.static` and no auth. File names follow `<sellerId>-<field>-<timestamp>.<ext>`. | Identity and business documents can be fetched by anyone who gets or guesses the URL |
| S3 | KYC upload has **no file-type filter and no size limit** | Arbitrary files of any size can be uploaded and then served from `/uploads` |
| S4 | `cors()` with no options | Any website origin can call the API from a browser |
| S5 | No rate limiting or brute-force protection on login, OTP or search | OTP guessing and credential stuffing are unthrottled |
| S6 | No security headers (no helmet-style middleware) | Missing standard HTTP hardening |
| S7 | `error.message` in 500 responses; default Express error pages with stack traces outside production | Information disclosure |
| S8 | One `JWT_SECRET` for both roles; no token revocation or logout | Role separation depends entirely on the `type` claim (verified correct). A stolen token stays valid until it expires (7 days by default). |
| S9 | Input type checks are implicit in parts of e-commerce (they rely on `.toLowerCase()` or Mongoose casting rather than explicit `typeof` checks) | Works today, but fragile against future refactors (NoSQL operator injection) |
| S10 | `.env.example` is tracked in Git and has the same size and timestamp as `.env` | Make sure it holds placeholders only, not real secrets (not opened for this guide) |

💡 **RECOMMENDATIONS (not implemented), in priority order:**

1. Remove OTPs from responses and logs; add real email or SMS delivery.
2. Move KYC files out of the public static folder and serve them through an authenticated, seller-scoped route. Add a type and size filter.
3. Restrict CORS to known frontend origins.
4. Rate-limit the auth and OTP endpoints, and count OTP attempts.
5. Add a security-headers middleware and a JSON error handler that hides internals in production.
6. Add explicit `typeof … === "string"` checks (or schema validation) on all request bodies.
7. Consider shorter token lifetimes with refresh tokens, and separate secrets per role.
8. Confirm that `.env.example` contains no real values.

---

## 14. Current architectural limitations ⚠️

| Area | Limitation |
|---|---|
| Error handling | No central error middleware; inconsistent error format for malformed JSON and KYC upload errors |
| Startup | The server listens before the database connection is confirmed; no health check of the database |
| Transactions | Checkout uses compensating rollback, not MongoDB transactions |
| Payments | No gateway and no route that updates a payment. Every payment stays `pending`, so revenue figures stay at zero. |
| Order lifecycle | No route changes `orderStatus` (confirm, deliver, cancel) |
| Storage | Uploads on local disk; not suitable for multiple instances |
| Configuration | No schema validation of environment variables; defaults are silent (port 5000, 7-day tokens, 10-minute OTP) |
| Testing | No unit or integration test runner in `package.json`; testing is Postman/Newman suites and offline harnesses |
| API versioning | No `/v1` prefix; breaking changes would affect all clients |
| Documentation | No OpenAPI/Swagger specification; the routes are documented in Markdown and Postman |
| Travel | Read-only catalogue: no booking, availability, providers or admin APIs |
| Source control | Phases 18–22 and Travel are not committed (the last commit is Phase 17); an unfinished `git add -p` was found |

---

## 15. Architecture explanation for Boopalan

**Two-minute version (say it like this):**

> "The backend is a modular monolith: one Express app, one MongoDB connection, 31 routers and 125 endpoints. Every feature is a folder with routes, controllers and models. A request goes through CORS and JSON parsing, matches a router by prefix, passes the route's middleware (auth or upload), and reaches a controller. The controller validates, scopes the query to the logged-in user, uses Mongoose models and returns `{ success, message, data }`.
>
> There are two identities. Sellers use passwords with bcrypt; customers use OTPs. Both get JWTs signed with one secret, but each token has a `type` claim and each role has its own `protect` middleware, so the roles can never cross. I can show the 401.
>
> Data integrity lives in the database: unique indexes for one cart per user, one specification per product and one onboarding record per seller. Orders keep snapshots. Checkout decrements stock atomically with a guarded update and rolls back if anything fails, creating one order and one payment per seller.
>
> Travel is a separate, read-only module in the same process. It has its own prefix, folder and collections, no auth, strict query validation and `$facet` pagination. It shares only the server, the connection and a slug helper, and it never touches e-commerce data.
>
> Known gaps:
>
> - no central error middleware;
> - OTPs returned in development responses;
> - KYC files served from the public uploads folder;
> - open CORS and no rate limiting;
> - payments never completed, and no order-status workflow;
> - Phases 18–22 not yet committed.
>
> I've listed the fixes in priority order and would like your input on the security items and the payment gateway."

**Questions to expect:**

| Question | Short answer |
|---|---|
| Why a monolith? | One team, one deployment, shared auth and database; the module boundaries make a later split possible |
| How are roles enforced? | The `type` claim in the JWT plus role-specific middleware (§5–6) |
| What protects stock? | A guarded atomic `findOneAndUpdate` + compensating rollback (§12) |
| What is the weakest point? | Security hardening (§13.2, items S1–S3) and the missing payment/order workflow |
| Is Travel coupled to e-commerce? | Only through the shared app, database connection and slug utility; no data coupling |

---

*Documentation only. No source file, Postman asset, database, Git state or `.gitignore` was changed, and no API or database operation was executed to produce this guide.*
