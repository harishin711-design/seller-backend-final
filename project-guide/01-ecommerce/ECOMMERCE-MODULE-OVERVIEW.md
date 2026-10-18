# E-commerce Backend: Module Overview

**Project:** `seller-backend-final` (package name `seller-dashboard-backend`)
**Location:** `D:\e-com\seller-backend-final`
**Audience:** project review with Boopalan (senior)
**Basis:** written from the actual source: `app.js`, `package.json`, `config/db.js`, every route file, the auth middleware, and every Mongoose model. Last checked: 2026-10-18.

---

## 1. Project overview

This is a **multi-vendor e-commerce REST API** built with Node.js and Express on MongoDB. It serves two kinds of users, each with its own login, token and set of routes:

| Actor | What they do | How they log in |
|---|---|---|
| **Seller** | Registers, completes onboarding (business information, KYC, bank details), manages catalogue, inventory, specifications and advertisements, views orders, dashboard statistics, sales reports and refund requests | Email + password (bcrypt); OTP-based password reset |
| **Customer** (called `user` in the code) | Browses and filters products, views product details, manages a cart and addresses, checks out, views orders, raises returns or exchanges, sees recently viewed products | OTP only; customers have no password |

The same Express server also hosts a separate, read-only **Travel catalogue** module (section 9). It shares the server and the database connection but has its own folder, routes, models and collections.

**Size at a glance:** 125 API endpoints in total, made up of 93 e-commerce endpoints and 32 Travel endpoints, plus `GET /` as a health check.

---

## 2. Technology stack

| Layer | Technology | Version (from `package.json`) | Used for |
|---|---|---|---|
| Runtime | Node.js | — | Server runtime (CommonJS modules) |
| Web framework | Express | ^4.19.2 | Routing, middleware, JSON API |
| Database | MongoDB | — | Persistence |
| ODM | Mongoose | ^8.5.0 | Schemas, validation, references, indexes |
| Authentication | jsonwebtoken | ^9.0.2 | Typed JWTs for sellers and customers |
| Password hashing | bcryptjs | ^2.4.3 | Seller passwords (salt rounds 10) |
| File uploads | multer | ^1.4.5-lts.1 | Product images, KYC documents, advertisement media |
| Configuration | dotenv | ^16.4.5 | `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `PORT`, `OTP_EXPIRES_MINUTES` |
| Cross-origin | cors | ^2.8.5 | Frontend access |
| Development | nodemon, newman, mongodb-memory-server | dev only | Auto-reload; Postman/Newman API tests; in-memory DB for offline tests |

Scripts: `npm start` runs `node app.js`; `npm run dev` runs `nodemon app.js`. The default port is **5000**.

---

## 3. Express architecture

### 3.1 Request pipeline (`app.js`)

```
require("dotenv").config()          → load .env
connectDB()                         → mongoose.connect(MONGO_URI); exit the process if it fails
app.use(cors())                     → allow the frontend origin
app.use(express.json())             → parse JSON bodies
app.use("/uploads", express.static) → serve uploaded files
GET /                               → health check
app.use(<prefix>, <router>) × 31    → 21 e-commerce routers + 10 travel routers
app.use(404 handler)                → { success: false, message: "Route … not found" }
app.listen(PORT || 5000)
```

### 3.2 Module pattern

Every business area is a top-level folder with the same internal layout:

```
<module>/
├── routes/        Express Router: URL + HTTP method → middleware → controller
├── controllers/   Request validation, business rules, database calls, JSON response
├── models/        Mongoose schema and model
└── middleware/    (only where needed) authentication or file upload
```

**Example request flow:** `POST /api/user/cart/items` → `cart/routes/cartRoutes.js` → `protect` (customer JWT) → `cartController.addToCart` → `Cart` and `Product` models → JSON response.

### 3.3 Response convention

Controllers return a consistent JSON envelope:

```json
{ "success": true, "message": "…", "data": { } }
```

Errors use the same shape with `success: false` and a matching status code:

| Status | Meaning |
|---|---|
| 400 | Validation error |
| 401 | Authentication error |
| 404 | Not found |
| 409 | Conflict (duplicate, or stock race) |
| 500 | Server error |

### 3.4 Shared code

| File | Purpose |
|---|---|
| `config/db.js` | Single MongoDB connection for the whole app |
| `shared/utils/generateToken.js` | Signs JWTs with `{ id, type }` (type is `seller` or `user`) |
| `shared/utils/generateOTP.js` | OTP generation |
| `shared/utils/slugify.js` | Slugs for categories (also used by Travel) |
| `shared/utils/categoryPath.js` | Validates category paths (category → subcategory → sub-subcategory) |

---

## 4. E-commerce modules and responsibilities

| Area | Folder | Responsibility |
|---|---|---|
| Seller authentication | `seller/` | Register, login, forgot password, OTP verification, password reset; seller dashboard summary |
| Seller profile | `seller/` (`profileRoutes.js`) | Read and update the seller's own profile |
| Customer authentication | `user/` | OTP login (request, verify, resend); customer profile |
| Category hierarchy | `category/`, `subcategory/`, `subsubcategory/` | Three-level catalogue tree: Category → Subcategory → Sub-subcategory. Public reads; seller-protected writes. |
| Products and inventory | `product/` | Product CRUD, images, stock, prices (actual and discount), public browse with filters and sorting, search, product detail with view counter |
| Secondary category paths | `productCategoryLink/` | Lets a product also appear under extra category paths, besides its primary path (Phase 21) |
| Specifications | `specification/` | One specification document per product (seller-managed; shown in public product detail) |
| Seller onboarding | `business/`, `kyc/`, `bank/` | Business information, KYC documents (upload) and bank details; one record per seller |
| Seller dashboard | `dashboard/` | Overview statistics, inventory and inventory statistics, sales report, settings, product edit and listing status, bank update, change password |
| Advertisements | `advertisement/` | Seller ads (image or video) tied to a product and a category path; status: active, paused or removed |
| Cart | `cart/` | One cart per customer; active and saved-for-later items; quantity updates |
| Addresses | `address/` | Customer address book with a default address |
| Checkout | `checkout/` | Turns active cart items into orders: **one order per seller**, guarded stock decrement, a payment record per order |
| Orders | `order/` | Seller order views (`/api/orders`) and customer order views (`/api/user/orders`) |
| Payments | `payment/` | Payment records created by checkout (model only; no separate routes) |
| Returns, exchanges and refunds | `refund/` | Customer return or exchange requests with eligibility checks; seller review and processing |
| Recently viewed | `recentlyViewed/` | Records product views by logged-in customers (buyer landing page) |
| Phase 21 / 22 catalogues | (data + `product/`, `productCategoryLink/`, `advertisement/`) | Electronics (Phase 21) and Appliance (Phase 22) category trees and their commerce flows. They reuse the modules above; they are not separate folders. |

---

## 5. API route prefixes

| Prefix | Router file | Auth | Endpoints |
|---|---|---|---|
| `/api/seller` | `seller/routes/sellerRoutes.js` | Public (except `GET /dashboard`: seller) | 6 |
| `/api/profile` | `seller/routes/profileRoutes.js` | Seller | 2 |
| `/api/user` | `user/routes/userAuthRoutes.js` | Public (except `GET /profile`: customer) | 4 |
| `/api/categories` | `category/routes/categoryRoutes.js` | GET public; writes seller | 4 |
| `/api/subcategories` | `subcategory/routes/subcategoryRoutes.js` | GET public; writes seller | 5 |
| `/api/subsubcategories` | `subsubcategory/routes/subsubcategoryRoutes.js` | GET public; writes seller | 5 |
| `/api/products` | `product/routes/productRoutes.js` | Browse, search and link list: public. `view/:id`: optional customer. Everything else: seller. | 12 |
| `/api/onboarding/business-info` | `business/routes/businessInfoRoutes.js` | Seller | 3 |
| `/api/onboarding/kyc` | `kyc/routes/kycRoutes.js` | Seller | 3 |
| `/api/onboarding/bank-details` | `bank/routes/bankDetailsRoutes.js` | Seller | 3 |
| `/api/seller/dashboard` | `dashboard/routes/dashboardRoutes.js` | Seller | 12 |
| `/api/seller/dashboard/refunds` | `refund/routes/refundRoutes.js` | Seller | 3 |
| `/api/seller/advertisements` | `advertisement/routes/advertisementRoutes.js` | Seller | 4 |
| `/api/specification` | `specification/routes/specificationRoutes.js` | Seller | 4 |
| `/api/orders` | `order/routes/orderRoutes.js` | Seller | 2 |
| `/api/user/cart` | `cart/routes/cartRoutes.js` | Customer | 7 |
| `/api/user/addresses` | `address/routes/addressRoutes.js` | Customer | 6 |
| `/api/user/checkout` | `checkout/routes/checkoutRoutes.js` | Customer | 1 |
| `/api/user/orders` | `order/routes/customerOrderRoutes.js` | Customer | 2 |
| `/api/user/returns` | `refund/routes/customerReturnRoutes.js` | Customer | 4 |
| `/api/user/recently-viewed` | `recentlyViewed/routes/recentlyViewedRoutes.js` | Customer | 1 |
| **E-commerce total** | 21 routers | | **93** |
| `/uploads/*` | static | Public | Uploaded files |

**Naming convention:**

- `/api/seller/...`, `/api/profile`, `/api/onboarding/...` and `/api/orders` are seller-facing.
- `/api/user/...` is customer-facing.
- Catalogue reads (`/api/categories`, `/api/products`) are public.

---

## 6. Seller and customer authentication separation

| | Seller | Customer |
|---|---|---|
| Model / collection | `Seller` → `sellers` | `User` → `users` |
| Login | `POST /api/seller/login` (email + password, bcrypt compare) | `POST /api/user/login/request-otp`, then `POST /api/user/login/verify-otp` |
| Token | JWT `{ id, type: "seller" }` | JWT `{ id, type: "user" }` |
| Middleware | `seller/middleware/authMiddleware.js` → `protect` → sets `req.seller` | `user/middleware/userAuthMiddleware.js` → `protect` → sets `req.user` |
| Rejects | Missing token, invalid or expired token, a token whose `type` is not `seller`, a deleted seller (all 401) | The same rules, with `type` = `user` |

**Key design point:** both token types are signed with the same `JWT_SECRET`, so the **`type` claim** is what keeps them apart. A customer token can never open a seller route, and a seller token can never open a customer route, even if the ids happened to collide. The two middleware files are kept separate deliberately because each looks up a different model.

**Optional authentication:** `optionalUserAuth` is used only on `GET /api/products/view/:id`.

- A guest gets the product detail. The product's `viewCount` is incremented.
- A logged-in customer gets the same response, and the view is also saved to Recently Viewed.
- An invalid or seller token never fails the request; it is simply treated as a guest.

**Data protection in the models:**

- Seller `password`, `otp`, `otpExpiry` and `isOtpVerified` are `select: false`.
- Customer `otp` and `otpExpiry` are `select: false`.
- Passwords are never returned by queries unless explicitly selected.

**Ownership:** seller controllers scope reads and writes to `req.seller._id` (for example a product's `sellerId`). Customer controllers scope to `req.user._id` (cart, addresses, orders, returns).

---

## 7. MongoDB / Mongoose architecture

**Connection:** one `mongoose.connect(process.env.MONGO_URI)` in `config/db.js`. The server exits if the database is unreachable.

### 7.1 E-commerce models (18)

| Model | Collection | Key relationships and rules |
|---|---|---|
| `Seller` | `sellers` | Unique `email` and `username`; hashed password |
| `User` | `users` | Unique `username`, `email`, `phone`; OTP fields |
| `Category` | `categories` | Unique slug |
| `Subcategory` | `subcategories` | → `Category`; unique slug |
| `SubSubcategory` | `subsubcategories` | → `Category`, `Subcategory`; unique slug |
| `Product` | `products` | → `Seller`, `Category`, `Subcategory`, `SubSubcategory`. `categoryLevel` is `subSubCategory` or `subcategory`. Prices, stock, brand, images, `status` (`active` / `inactive`), `viewCount`. |
| `ProductCategoryLink` | `productcategorylinks` | → `Product`, `Seller`, category path. Unique compound index (no duplicate links). |
| `Specification` | `specifications` | → `Product` (**unique**: one per product), `Seller` |
| `BusinessInfo` | `businessinfos` | → `Seller` (**unique**: one per seller) |
| `Kyc` | `kycs` | → `Seller` (unique) |
| `BankDetails` | `bankdetails` | → `Seller` (unique) |
| `Advertisement` | `advertisements` | → `Seller`, `Product`, category path, optional `ProductCategoryLink`. `sourceLink` is `primary` or `secondary`. Type: weekend, monthly or seasonal sale. Media: image or video. Status: active, paused or removed. |
| `Cart` | `carts` | → `User` (**unique**: one cart per customer). Items → `Product` with status `active` or `saved`. |
| `Address` | `addresses` | → `User`. Type: Home, Office or Others. Default flag. |
| `Order` | `orders` | → `Seller`, `User`. Items are **snapshots** (product name and price at purchase time). Embedded delivery-address snapshot. `orderStatus`: pending, confirmed, delivered or cancelled. |
| `Payment` | `payments` | → `Order`, `Seller`, `User`. Method: card, upi, netbanking, cod or wallet. Status: pending, completed, failed or refunded. |
| `Refund` | `refunds` | → `Order`, `Product`, `Seller`, `User`. Type: return or exchange. Status: pending, approved, rejected or processed. Snapshots of the address and bank or UPI details. |
| `RecentlyViewed` | `recentlyvieweds` | → `User`, `Product`. Unique (`userId`, `productId`). |

### 7.2 Design decisions worth highlighting

- **References, not embedding, for core entities.** Products, orders and payments point to sellers and customers by `ObjectId`.
- **Snapshots for history.** Order items keep `productName` and `price`, and orders keep a copy of the delivery address. Later product or address edits therefore never change a past order. Refunds snapshot the same way.
- **Uniqueness enforced in the database.** These rules are unique indexes, not only checks in controllers:
  - one cart per customer;
  - one specification per product;
  - one business-info, KYC and bank record per seller;
  - no duplicate category links;
  - no duplicate recently-viewed rows.
- **Safe checkout without multi-document transactions** (`checkout/controllers/checkoutController.js`):
  1. Re-read every cart product live: price, status, stock and seller.
  2. Group items by seller.
  3. Decrement stock atomically with a guarded update (`stock >= quantity`). A race returns **409** and restores any stock already taken.
  4. Create one `Order` and one `Payment` per seller. If anything fails mid-way, the created orders and payments are deleted and the stock is restored.
  5. Remove only the **active** cart items; saved-for-later items stay.
- **Allowed checkout payment methods:** `cod`, `upi`, `card`. A new payment starts as `pending`.

---

## 8. Main business flows

| Flow | Steps (endpoints) |
|---|---|
| Seller onboarding | `POST /api/seller/register` → `POST /api/seller/login` → `POST /api/onboarding/business-info` → `POST /api/onboarding/kyc` (upload) → `POST /api/onboarding/bank-details` |
| Catalogue | `GET /api/categories` → `GET /api/subcategories?categoryId=` → `GET /api/subsubcategories?subcategoryId=` → `POST /api/products` (seller) → optional `POST /api/products/:id/images`, `POST /api/specification/:productId`, `POST /api/products/:id/category-links` |
| Customer purchase | `POST /api/user/login/request-otp` → `verify-otp` → `GET /api/products` (filters) → `GET /api/products/view/:id` → `POST /api/user/cart/items` → `PUT /api/user/cart/items/:itemId` → `POST /api/user/checkout` → `GET /api/user/orders/:orderId` |
| Seller follow-up | `GET /api/orders/:orderId` → `GET /api/seller/dashboard/sales-report` → `GET /api/seller/dashboard/overview` |
| Returns | `GET /api/user/returns/eligibility/:orderId/:orderItemId` → `POST /api/user/returns` → seller `GET`/`PUT /api/seller/dashboard/refunds/:refundId` |

**Public browse** (`GET /api/products`) supports:

- filters: category, subcategory and sub-subcategory (including secondary paths), brand, effective-price range, `hasDiscount`, `excludeOutOfStock`;
- sort options, for example `discountDesc` and `viewCountDesc`.

---

## 9. Relationship with the Travel backend

| Aspect | E-commerce | Travel |
|---|---|---|
| Folder | 20 module folders at the root | One self-contained folder: `travel/` (constants, controllers, models, routes, utils) |
| Route prefix | `/api/seller…`, `/api/user…`, `/api/products…` | `/api/travel`, `/api/travel/{flights, hotels, packages, buses, trains, cars, activities, visa, insurance}` |
| Endpoints | 93 (read and write) | 32, **all public `GET`** (catalogue search and detail only) |
| Authentication | Seller and customer JWTs | None |
| Collections | `products`, `orders`, `carts`, … | `travellistings`, `travelflights`, `travelhotels`, `travelpackages`, `travelbuses`, `traveltrains`, `travelcars`, `travelinsuranceplans` |
| Bookings or payments | Real cart, checkout, orders and payments | **None**: fictional internal catalogue data; no booking, payment, PNR or ticketing |

**What they share:**

- the same Express app and process, `app.js` mounting, the 404 handler, the MongoDB connection and the `.env`;
- the utility `shared/utils/slugify.js`;
- an optional `ownerId` field on travel models that references `Seller`. It defaults to `null`; travel controllers do not use it for authentication.

**What they do not share:** Travel never reads or writes e-commerce collections, and e-commerce code never imports Travel code. Travel routes are mounted after the e-commerce routes, and removing the Travel `require`/`app.use` lines would not affect e-commerce behaviour.

---

## 10. Presenting this to Boopalan: suggested talking points

1. **Architecture in one line:** one Express server, modular per business area (routes → controllers → models), one MongoDB database through Mongoose, a consistent `{ success, message, data }` API.
2. **Two separate identities:**
   - sellers log in with a password and customers with an OTP;
   - both get JWTs, but a `type` claim and separate middleware keep the two worlds from ever crossing.
3. **Data integrity:**
   - uniqueness is enforced by database indexes;
   - orders keep snapshots so history never changes;
   - checkout decrements stock atomically and rolls back cleanly on failure;
   - one order is created per seller.
4. **Catalogue depth:**
   - a three-level category tree with secondary category paths;
   - rich public filtering;
   - specifications and advertisements, proven on two real catalogues: Electronics (Phase 21) and Appliance (Phase 22).
5. **Isolation of Travel:** the Travel catalogue sits beside e-commerce without touching it. It has its own folder, prefix and collections, and is read-only.
6. **Testing:** each phase has Postman/Newman suites in `claude/newman/`. The Phase 22 manual checklist is in `claude/organization-review/phase22-manual-testing-checklist.md`.

---

## 11. Current limitations (stated honestly)

| Area | Current behaviour |
|---|---|
| Payments | No payment-gateway integration. Checkout records `cod` / `upi` / `card` payments as `pending`, and there is no endpoint that completes a payment, so dashboard revenue counts only completed payments. |
| Order status | The order model supports pending, confirmed, delivered and cancelled. There is currently no route for a seller to change an order's status. |
| OTP delivery | No email or SMS service is connected. In development the OTP is returned in the API response and logged to the console. It must be removed before production. |
| File storage | Uploads are stored on local disk in `uploads/` and served statically. |
| Transactions | Checkout uses guarded updates with compensating rollback rather than MongoDB multi-document transactions. |
