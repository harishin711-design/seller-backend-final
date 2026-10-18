# Project Structure Audit

**Project:** `D:\e-com\seller-backend-final` (Node.js + Express + Mongoose)
**Prepared:** 2026-10-18, by Claude, read-only.
**Method:** I listed the folders and read copies of the files. I did not run git, npm, Newman, Node or MongoDB, and I sent no API requests. I took the Git facts below from the files inside `.git` without running any git command. I did not open the Newman report files or `.env`. For environment files I read only the variable names, never their values.

---

## 1. Summary

| Item | Count |
|---|---|
| Top-level application module folders | 20 e-commerce folders + `travel/` (plus `config/`, `shared/`, `scripts/`) |
| Mounted routers in `app.js` | 31 (21 e-commerce + 10 travel) |
| API endpoints | **125** (93 e-commerce + 32 travel), plus `GET /` health |
| Route files | 31 |
| Controllers | 31 (21 e-commerce + 10 travel) |
| Models | 26 (18 e-commerce + 8 travel) |
| Middleware files | 5 |
| Shared utilities / constants | 4 in `shared/utils`, 1 in `travel/utils`, 10 in `travel/constants`, 1 in `refund/constants` |
| Postman collections | 26 in `claude/newman/`, plus 4 identical copies in `Claude outputs/` |
| Postman environments | 25 in `claude/newman/` (gitignored, contain the seller password) |
| Newman JSON reports | 17 in `claude/newman/` + 2 in `claude/test-reports/` (gitignored, not opened) |
| Documentation | 7 root guides, 25 `.md` in `claude/`, 1 `README.md` in `claude/test-reports/` |
| Database scripts (seed / fixture / reset) | 1 root, 1 in `scripts/`, 14 in `claude/` |

---

## 2. Root folder

| Path | Type | Notes |
|---|---|---|
| `app.js` | Entry point | Mounts every router; 404 handler last; port from `PORT` or 5000 |
| `package.json`, `package-lock.json` | Dependencies | `start` = `node app.js`, `dev` = `nodemon app.js`; dev dependencies include `newman` and `mongodb-memory-server` |
| `.env`, `.env.example` | Configuration | `.env` is gitignored. **Not opened.** |
| `.gitignore` | Git | Ignores `node_modules/`, `.env`, `uploads/`, `*.log`, `claude/newman/*.postman_environment.json`, `claude/newman/*report.json`, `claude/test-reports/` |
| `config/db.js` | Configuration | MongoDB connection |
| `README.md`, `COMPLETE_SETUP_AND_TEST_GUIDE.md`, `POSTMAN_TEST_GUIDE.md`, `PROFILE_AND_CATEGORY_SUMMARY.md`, `CATEGORY_CRUD_TEST_GUIDE.md`, `CATEGORY_MULTI_BRANCH_TEST_GUIDE.md`, `CATEGORY_MULTI_ROOT_TEST_GUIDE.md`, `CATEGORY_PRODUCT_TEST_GUIDE.md` | Documentation | Original guides (Aug 2026), tracked in Git and unchanged since the first commit |
| `CATEGORY_SEED_SCRIPT.js` | **Destructive** database script | Never run it. It is tracked in Git at the root, next to application code. |
| `scripts/phase18-fixture.js` | Database fixture | Phase 18 returns/refunds data |
| `uploads/` | Runtime files | Gitignored. `advertisements/` holds 22 PNG files, all 1,881,070 bytes (test uploads from Newman runs). `kyc/` and `products/` are empty. |
| `claude/` | Claude's working documents, fixtures and Newman assets | See section 6 |
| `Claude outputs/` | Older delivery folder | 18 of its 19 files are byte-identical copies of files in `claude/` (section 7) |
| `node_modules/` | Dependencies | Gitignored; not inspected |

---

## 3. Application modules

`S` = seller JWT (`seller/middleware/authMiddleware.js` → `protect`).
`C` = customer JWT (`user/middleware/userAuthMiddleware.js` → `protect`).
`opt` = optional customer JWT (`optionalUserAuth`).
`P` = public.

| Area | Folder | Mount path(s) | Routes | Controllers | Models | Endpoints (auth) |
|---|---|---|---|---|---|---|
| Seller authentication | `seller/` | `/api/seller` | `sellerRoutes.js` | `sellerController.js` | `seller.js` | register, login, forgot-password, verify-otp, reset-password (P); dashboard (S) |
| Seller profile | `seller/` | `/api/profile` | `profileRoutes.js` | `sellerController.js` | — | GET, PUT (S) |
| Customer authentication | `user/` | `/api/user` | `userAuthRoutes.js` | `userAuthController.js` | `user.js` | request-otp, verify-otp, resend-otp (P); profile (C) |
| Categories | `category/` | `/api/categories` | `categoryRoutes.js` | `categoryController.js` | `category.js` | GET (P); POST, PUT, DELETE (S) |
| Subcategories | `subcategory/` | `/api/subcategories` | `subcategoryRoutes.js` | `subcategoryController.js` | `subcategory.js` | GET ×2 (P); POST, PUT, DELETE (S) |
| Sub-subcategories | `subsubcategory/` | `/api/subsubcategories` | `subsubcategoryRoutes.js` | `subsubcategoryController.js` | `subsubcategory.js` | GET ×2 (P); POST, PUT, DELETE (S) |
| Products and inventory | `product/` | `/api/products` | `productRoutes.js` | `productController.js` | `product.js` | browse, search, category-links list (P); `view/:id` (opt); create, my, read, update, delete, images, links create/delete (S) |
| Product category links | `productCategoryLink/` | via `/api/products/:id/category-links` | (in `productRoutes.js`) | `productCategoryLinkController.js` | `productCategoryLink.js` | Phase 21 secondary paths |
| Specifications | `specification/` | `/api/specification` | `specificationRoutes.js` | `specificationController.js` | `specification.js` | POST, GET, PUT, DELETE `/:productId` (S) |
| Business information | `business/` | `/api/onboarding/business-info` | `businessInfoRoutes.js` | `businessInfoController.js` | `businessInfo.js` | POST, GET, PUT (S) |
| KYC | `kyc/` | `/api/onboarding/kyc` | `kycRoutes.js` | `kycController.js` | `kyc.js` | POST, GET, PUT (S); own upload middleware |
| Bank details | `bank/` | `/api/onboarding/bank-details` | `bankDetailsRoutes.js` | `bankDetailsController.js` | `bankDetails.js` | POST, GET, PUT (S) |
| Payment | `payment/` | — | — | — | `payment.js` | Model only; written by checkout |
| Dashboard and inventory | `dashboard/` | `/api/seller/dashboard` | `dashboardRoutes.js` | `dashboardController.js` | — | profile, business, bank, settings, overview, inventory, inventory/statistics, sales-report (GET); bank, change-password, product edit, product status (PUT); all S |
| Seller orders | `order/` | `/api/orders` | `orderRoutes.js` | `orderController.js` | `order.js` | GET list, GET `/:orderId` (S) |
| Customer orders | `order/` | `/api/user/orders` | `customerOrderRoutes.js` | `customerOrderController.js` | `order.js` | GET list, GET `/:orderId` (C) |
| Cart | `cart/` | `/api/user/cart` | `cartRoutes.js` | `cartController.js` | `cart.js` | GET; items POST/PUT/DELETE; clear; save; move-to-cart (C) |
| Address | `address/` | `/api/user/addresses` | `addressRoutes.js` | `addressController.js` | `address.js` | CRUD + set-default (C) |
| Checkout | `checkout/` | `/api/user/checkout` | `checkoutRoutes.js` | `checkoutController.js` | (order, payment) | POST (C) |
| Returns and refunds | `refund/` | `/api/seller/dashboard/refunds`, `/api/user/returns` | `refundRoutes.js`, `customerReturnRoutes.js` | `refundController.js`, `customerReturnController.js` | `refund.js` | Seller: list, read, update (S). Customer: eligibility, create, list, read (C). Constants: `returnReasons.js` |
| Recently viewed (buyer landing) | `recentlyViewed/` | `/api/user/recently-viewed` | `recentlyViewedRoutes.js` | `recentlyViewedController.js` | `recentlyViewed.js` | GET (C); written by `GET /api/products/view/:id` when a customer token is sent |
| Advertisements | `advertisement/` | `/api/seller/advertisements` | `advertisementRoutes.js` | `advertisementController.js` | `advertisement.js` | POST (multipart), GET, PUT `/:id/status`, DELETE `/:id` (S); own upload middleware |
| **Travel catalogue** (separate) | `travel/` | `/api/travel`, `/api/travel/{flights,hotels,packages,buses,trains,cars,activities,visa,insurance}` | 10 route files | 10 controllers | 8 models | 32 public GET endpoints; constants per vertical; `utils/catalogHelpers.js` |

Phase 21 (Electronics) and Phase 22 (Appliance) are not separate modules. They are category data plus changes inside `product/`, `productCategoryLink/`, `advertisement/`, `dashboard/` and `shared/utils/categoryPath.js`. The Phase 22 Stage 3 change (public specifications in product detail) is inside `product/controllers/productController.js`.

### Middleware

| File | Purpose |
|---|---|
| `seller/middleware/authMiddleware.js` | `protect`: requires a seller JWT. Returns 401 for missing, invalid or expired tokens, or a deleted seller. |
| `user/middleware/userAuthMiddleware.js` | `protect` (customer JWT) and `optionalUserAuth` |
| `product/middleware/uploadMiddleware.js` | Product images (multer) |
| `kyc/middleware/uploadMiddleware.js` | KYC documents (multer) |
| `advertisement/middleware/uploadMiddleware.js` | Advertisement media (multer) |

The three upload middleware files share a name but are different files for different modules. They are not duplicates.

### Utilities and constants

| File | Used for |
|---|---|
| `shared/utils/categoryPath.js` | Category path validation (Phase 21) |
| `shared/utils/generateOTP.js` | OTP generation |
| `shared/utils/generateToken.js` | JWT creation |
| `shared/utils/slugify.js` | Slugs (also used by travel) |
| `refund/constants/returnReasons.js` | Return reasons |
| `travel/utils/catalogHelpers.js` | Shared helpers for Travel Stages 3–10 |
| `travel/constants/*.js` (10) | Taxonomy and per-vertical options |

---

## 4. API endpoint inventory (from `app.js` and every route file)

| Group | Endpoints |
|---|---|
| Seller auth + profile | 8 |
| Customer auth | 4 |
| Categories / subcategories / sub-subcategories | 4 + 5 + 5 = 14 |
| Products (including images and category links) | 12 |
| Onboarding (business info, KYC, bank) | 9 |
| Dashboard | 12 |
| Specification | 4 |
| Seller orders / customer orders | 2 + 2 = 4 |
| Seller refunds / customer returns | 3 + 4 = 7 |
| Cart / address / checkout | 7 + 6 + 1 = 14 |
| Recently viewed | 1 |
| Advertisements | 4 |
| **E-commerce total** | **93** |
| Travel (taxonomy/listings 3, flights 4, hotels 4, packages 4, buses 4, trains 3, cars 3, activities 2, visa 2, insurance 3) | **32** |
| **Total** | **125** |

---

## 5. Postman collections and environments (`claude/newman/`)

| Group | Collections | Requests | Environment | Notes |
|---|---|---|---|---|
| Phase 20: Advertisements (historical runs) | `phase20-newman-ready-subset` (9), `phase20-newman-run2-collection` (30), `phase20-newman-run3-collection` (14), `phase20-newman-run3b-collection` (7), `phase20-run3-cleanup` (2) | 62 | 4 files `phase20-newman*.postman_environment.json` | Flat (no folders). **`phase20-run3-cleanup` contains a DELETE**: do not run it. |
| Phase 21: Electronics | `phase21-stage1`…`stage6` (49, 40, 60, 59, 42, 63), `phase21-e2e-commerce` (30) | 343 | one per collection | Stage suites create, update and delete fixtures. The E2E creates a product and an order. |
| Phase 22: Appliance | `phase22-stage2` (124), `phase22-stage3` (30), `phase22-final-e2e` (31) | 185 | one per collection | Stage 2 creates fixtures. Stage 3 creates a specification. The final E2E creates a product, order and payment. |
| Travel Stages 1–10 | `travel-stage1`…`stage10` (61, 93, 57, 51, 47, 44, 43, 23, 21, 41) and `travel-consolidated` (481) | 481 + 481 | one per collection | Read-only GETs except probes that must return 404; they need the travel fixtures applied |

**Environments:**

- All 25 are gitignored and kept local.
- Each one contains the seller login email and the seller password as plain text. The password variable is typed `secret`.
- The Phase 21 E2E and Phase 22 final E2E environments also contain the customer identifier.
- All runtime values (tokens, ids, baselines) are blank at rest.

**Newman reports (gitignored, not opened):**

| Report | Size | Date |
|---|---|---|
| `travel-consolidated-report.json` | 15.1 MB | 2026-10-12 |
| `phase22-stage2-report.json` | 3.3 MB | |
| `travel-stage2-report.json` | 2.7 MB | |
| `travel-stage1-regression-report.json` | 2.1 MB | |
| `phase21-stage6-report.json` | 1.6 MB | |
| `phase21-stage4-report.json` | 1.2 MB | |
| `phase22-final-e2e-report.json` | 0.96 MB | 2026-10-07 02:41 IST |
| 10 more | | |
| `claude/test-reports/*.json` | 2 files | |

These reports hold tokens, OTPs and customer data. Keep them private.

---

## 6. Documentation and scripts in `claude/`

| Kind | Files |
|---|---|
| Phase 21 docs | `phase21-backend-implementation-plan.md`, `phase21-controlled-reset-and-reseed-plan.md`, `phase21-e2e-commerce-preparation.md`, `phase21-post-stage6-completion-audit.md`, `phase21-smartwatches-dependency-inspection.md` |
| Phase 22 docs | `phase22-appliance-preimplementation-audit.md`, `phase22-appliance-category-seed-review.md`, `phase22-stage2-preparation.md`, `phase22-stage3-preparation.md`, `phase22-final-e2e-audit.md`, `phase22-final-e2e-preparation.md` |
| Travel docs | `travel-booking-backend-compatibility-audit.md`, `travel-stage1-preparation-audit.md`, `travel-stage1-implementation.md`, `travel-stage2-flight-architecture-audit.md`, `travel-stage2-implementation.md`, `travel-stage3…10-implementation.md` (8 files), `travel-stages3-10-implementation.md` |
| Change diffs | `phase21-stage1…6-changes.diff`, `phase22-stage3-changes.diff`, `travel-stage1-changes.diff`, `travel-stage1-fixture-rev2.diff`, `travel-stage2-changes.diff`, `travel-stages3-10-changes.diff` |
| Database scripts | `phase21-controlled-reset-script.js` (**reset, do not run**), `phase21-electronics-category-seed.js`, `phase21-smartwatches-readonly-inspection.js`, `phase22-appliance-category-seed.js`, `travel-stage1-listing-fixture.js`, `travel-stage2-flight-fixture.js`, `travel-stage3/4/5/6/7/10-*-fixture.js`, `travel-stages3-10-fixture-dryrun.js`, `travel-stages3-10-fixture-apply.js` |
| Newman | `claude/newman/` (section 5), `claude/test-reports/` (2 reports + README) |

Documentation, diffs, database scripts and test assets all sit together in one flat `claude/` folder (50 files at its top level). Phase 22 material is spread across 6 docs, 1 seed, 1 diff and 3 collection/environment pairs, so it is hard to find.

---

## 7. Duplicates, temporary files and leftovers

| Finding | Detail | Recommendation (not done) |
|---|---|---|
| `Claude outputs/` duplicates `claude/` | 18 of 19 files are **byte-identical** to files in `claude/` or `claude/newman/`: 4 collections, 6 Phase 21/22 docs, 1 seed, 2 diffs, 5 travel docs/diffs. The only unique file is `user-model-kyc-upload-technical-documentation.md`. | After approval, move the unique file into `claude/`, then archive or remove `Claude outputs/`. Always import collections from `claude/newman/`. |
| 9 empty brace-named folders | `bank/{models,controllers,routes}`, `business/{models,controllers,routes}`, `dashboard/{controllers,routes}`, `kyc/{models,controllers,routes,middleware}`, `order/{models,controllers,routes}`, `refund/{models,controllers,routes}`, `specification/{controllers,models,routes}`, `subcategory/{models,controllers,routes}`, `subsubcategory/{models,controllers,routes}` (all empty) | Leftovers from a `mkdir {a,b,c}` command that Windows does not expand. They are harmless. Remove them only after approval. |
| Identical test images | 22 PNGs in `uploads/advertisements/`, all the same size | Runtime test uploads (gitignored). Leave them: advertisement records may point to them. |
| Git editor leftovers | `.git/.addp-hunk-edit.diff.swp`, `.git/addp-hunk-edit.diff` (2026-10-12 16:32 IST) | Left by an interrupted `git add -p` hunk edit (section 8). Do not delete by hand. |
| Git index backup | `.git/index.travel-backup` (2026-10-12 16:22 IST) | A manual backup of the Git index. Leave it. |
| Destructive scripts beside safe ones | `CATEGORY_SEED_SCRIPT.js` (root), `claude/phase21-controlled-reset-script.js` | Move them to a clearly labelled `claude/scripts/danger/` folder later (approval needed) |

---

## 8. Git state (read from `.git` files; no git command was run)

| Item | Value |
|---|---|
| Current branch | `checkpoint/travel-stages1-10`, created from `main` on 2026-10-12 |
| Commits | 3, all on `main`: initial project; Phase 15 (cart and address); Phase 17 (checkout, payments, sales report). `origin/main` = the Phase 17 commit. `checkpoint/travel-stages1-10` has no commit of its own yet. |
| Index (staging area) | 122 entries. Includes the 39 `travel/` source files and the 11 travel collections. |
| **Not in the index at all** | `advertisement/`, `productCategoryLink/`, `recentlyViewed/`, `refund/controllers/customerReturnController.js`, `refund/routes/customerReturnRoutes.js`, `refund/constants/returnReasons.js`, `shared/utils/categoryPath.js`, `scripts/phase18-fixture.js`, all `claude/` docs, and every non-travel collection |
| Working copy differs from the index | `app.js`, `.gitignore`, `package.json`, `product/controllers/productController.js`, `product/models/product.js`, `product/routes/productRoutes.js`, `dashboard/controllers/dashboardController.js`, `refund/controllers/refundController.js`, `refund/models/refund.js`, `user/controllers/userAuthController.js`, `user/middleware/userAuthMiddleware.js`, `user/routes/userAuthRoutes.js` |
| Interrupted operation | A `git add -p` hunk edit of `app.js` was in progress on 2026-10-12 at 16:32 IST. The editor swap file still exists. |

**What this means:**

- Phases 18–22 (returns, buyer landing, advertisements, Electronics, Appliance) are **not in Git history**. They exist only in the working folder. Phase 17 is the last committed state.
- The hunk being edited adds `require` lines for the returns, recently-viewed and advertisement modules. Those modules are not in the index. If that `app.js` hunk is committed without them, the commit will not start (`Cannot find module`).
- I did not change anything here. Section 6 of `recommended-folder-organization.md` covers what to check before any restructuring.

---

## 9. Changes made by this audit

Six new documentation files, all under `claude/organization-review/`. Nothing else was created, changed, moved, deleted, staged or committed.
