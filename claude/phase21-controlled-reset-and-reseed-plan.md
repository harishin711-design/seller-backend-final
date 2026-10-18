# Phase 21 — Controlled Reset + Reseed Plan (CLEAN DEV/TEST DATA STRATEGY)

**Status: Analysis and preparation only. No database data was deleted, modified, or reset. No seed script was run. No backend code, Postman collection, or advertisement was touched. No API write request was made.**

All backend models, controllers, routes, `CATEGORY_SEED_SCRIPT.js`, `app.js`, and the four approved Phase 21 design documents (`phase21-stage0-category-and-product-relationships.md`, `phase21-stage05-final-technical-design.md`, `phase21-electronics-figma-mapping-and-revised-plan.md`, `phase21-electronics-architecture-and-plan.md`) were freshly re-read for this plan. Every model file's on-device modification time was re-checked against earlier reads in this engagement (`advertisementController.js` and `productController.js` both confirmed byte-identical — same mtime as every prior read) — nothing has drifted.

---

## 1. Classification of every collection

| Collection | Model file | Class | Why |
|---|---|---|---|
| `categories` | `category/models/category.js` | **B. RESET/REBUILD** | Pure catalog test data. `CATEGORY_SEED_SCRIPT.js` is its only source of truth today; every existing root category (Fashion, Electronics, Accessories, etc.) was created by that script for development/testing, per your confirmation this is not production catalog data. |
| `subcategories` | `subcategory/models/subcategory.js` | **B. RESET/REBUILD** | Same reasoning — a `category` ref only, no independent value. |
| `subsubcategories` | `subsubcategory/models/subsubcategory.js` | **B. RESET/REBUILD** | Same reasoning — `category`+`subcategory` refs only. This is also where the live Smart Watches node (`6a508402119f4a84af946625`) lives; under a full reset it is recreated fresh under `Electronics → Wearables` per the Figma hierarchy rather than migrated. |
| `products` | `product/models/product.js` | **B. RESET/REBUILD** | Every existing product was created during Phase 16–20 testing against the old seed tree. Rebuilding fresh, deterministic Phase 21 fixtures (Section 7) is explicitly preferred over preserving these. |
| `advertisements` | `advertisement/models/advertisement.js` | **B. RESET/REBUILD** | Entirely Phase 20 test artifacts (the automated Run 1/2/3/3B records, plus one already-diagnosed accidental record from Run 3). Phase 20's own written reports (`claude/phase20-*.md`) are the durable regression record of what was tested and why — the live documents themselves have no further testing value once Phase 21's fresh fixtures exist. See Section 8. |
| `specifications` | `specification/models/specification.js` | **B. RESET/REBUILD** | `productId` is `required` and `unique` — a Specification document has zero meaning without the Product it describes. Once Products are reset, every existing Specification becomes an orphan with no path to ever being read again (nothing queries Specification except by `productId`). |
| `carts` | `cart/models/cart.js` | **B. RESET/REBUILD** | `items[].productId` only. Confirmed from `cartController.js`'s `buildCartResponse`: a cart item whose product no longer exists is already silently dropped from every API response today (`if (!product) return null;`) — so stale cart data isn't even a functional risk, just inert leftover documents with zero test value. |
| `recentlyVieweds` | `recentlyViewed/models/recentlyViewed.js` | **B. RESET/REBUILD** | `userId`+`productId` only, unique-indexed pair, written only as a side effect of viewing a product. No standalone value once the viewed products are gone. |
| `orders` | `order/models/order.js` | **C. CONDITIONAL CLEANUP** | Explicitly not assumed deletable, per your instruction. See the full dependency analysis in Section 2 — recommendation is to clear alongside the catalog reset, but this is flagged conditional (not automatic) because it's the one place real judgment is needed, not just technical necessity. |
| `payments` | `payment/models/payment.js` | **C. CONDITIONAL CLEANUP** | 1:1 with `orderId` (created only inside `checkoutController.js`'s `checkout`, one per Order). Must follow whatever is decided for Orders — there is no scenario where Payments are cleared independently of their Order or vice versa. |
| `refunds` | `refund/models/refund.js` | **C. CONDITIONAL CLEANUP** | References `orderId` + `orderItemId` (a subdocument id inside `Order.items`) + `productId`. Same reasoning as Orders — tied to both Order and Product, so it inherits whichever decision is made for those. |
| `sellers` | `seller/models/seller.js` | **D. DO NOT TOUCH** | The demo seller account (`sellerLoginEmail`/`sellerLoginPassword`) is the credential every Newman run in this engagement (Phase 20 Runs 1–3B) depends on. No technical reason exists to touch this — it has no category/product reference of any kind (confirmed by the earlier Phase 21 model-inspection pass) — and resetting it would break the entire existing test-execution mechanism. Stronger than "preserve": never in scope for this reset regardless of catalog changes. |
| `users` | `user/models/user.js` | **D. DO NOT TOUCH** | Same reasoning as Sellers — customer/OTP-login accounts, zero category/product reference, needed intact for the still-outstanding "8 REQUIRES SECOND SELLER/CUSTOMER AUTH" Phase 20 items and any Phase 21 customer-facing testing. |
| `addresses` | `address/models/address.js` | **A. PRESERVE** | Tied only to `userId`. Zero reference to Category/Subcategory/SubSubcategory/Product anywhere in the schema — confirmed by the earlier Phase 21 model sweep. No technical reason to touch it; kept per the default preserve-account-data principle. |
| `bankDetails` | `bank/models/bankDetails.js` | **A. PRESERVE** | Seller onboarding data, tied only to `sellerId`. No catalog reference. |
| `businessInfo` | `business/models/businessInfo.js` | **A. PRESERVE** | Same reasoning — seller onboarding, `sellerId` only. |
| `kyc` (`kycs`) | `kyc/models/kyc.js` | **A. PRESERVE** | Same reasoning — seller onboarding, `sellerId` only. |
| *(no model — future)* `productCategoryLinks` | not yet built | **n/a** | Does not exist yet (Stage 2 of the Stage 0.5 design, not implemented). Nothing to classify; noted so the manifest is honest about what doesn't exist today. |

**Also confirmed out of scope entirely (not database collections):** backend source code (`product/`, `advertisement/`, `category/` etc. controllers/models/routes), `app.js`, `config/db.js`, `.env`, `CATEGORY_SEED_SCRIPT.js` itself, and the live Postman collection/environment. None of these are touched by anything in this plan — **D. DO NOT TOUCH** applies to them as much as it does to `sellers`/`users`.

One collection referenced in code but with no route/controller wired to it at all: `payment/models/payment.js` exists but `payment/` has no `controllers/` or `routes/` directory — the only code path that ever writes a Payment document is `checkoutController.js`'s `checkout`. This doesn't change its classification, just confirms there's no separate "payment module" to worry about.

---

## 2. Dependency / deletion order

Derived directly from the actual `ref` fields in each schema (not assumed):

```
Refund       --orderId, orderItemId, productId-->  Order, Product
Payment      --orderId-->                          Order
Order        --items[].productId-->                Product
Advertisement --productId, categoryId, subcategoryId, subSubCategoryId--> Product, Category, Subcategory, SubSubcategory
Cart         --items[].productId-->                Product
RecentlyViewed --productId-->                       Product
Specification --productId-->                        Product
Product      --categoryId, subcategoryId, subSubCategoryId--> Category, Subcategory, SubSubcategory
SubSubcategory --category, subcategory-->            Category, Subcategory
Subcategory  --category-->                           Category
```

**Safe cleanup order (deepest references first)**, grouped by dependency depth — nothing in a later group is referenced by anything in an earlier group, so this order is safe even if execution stops partway:

1. **Refund** (references Order + Product)
2. **Payment** (references Order)
3. **Order** (references Product)
4. **Advertisement** (references Product + full category chain)
5. **Cart** (references Product)
6. **RecentlyViewed** (references Product)
7. **Specification** (references Product)
8. **Product** (references full category chain)
9. **SubSubcategory** (references Category + Subcategory)
10. **Subcategory** (references Category)
11. **Category**

Note: Mongoose/MongoDB enforces **no referential integrity** here — nothing would technically error if the order were reversed (a dangling `ObjectId` reference is silently allowed). The order above matters for two reasons, not for avoiding a DB error: (a) if the reset is interrupted partway, this order guarantees you're never left with "phantom" Refund/Payment/Order/Advertisement/Cart/RecentlyViewed/Specification documents pointing at a Product that's already gone but was itself deleted first for no reason — everything downstream is always cleared before its own referenced-from-above data; (b) it mirrors the *application-level* blocking pattern that already exists for the category tree itself (`deleteCategory` blocks while subcategories exist; `deleteSubcategory` blocks while sub-subcategories exist — confirmed by re-reading `categoryController.js`/`subcategoryController.js` this session), so the manual script's order is consistent with how the app's own API already thinks about this hierarchy. (`deleteSubSubcategory`, by contrast, has **no** Product-reference check at all today — confirmed by re-reading `subsubcategoryController.js`: its comment literally says "No child-collection check here... blocking deletes based on Product data is a separate business rule not specified for this task." This is a pre-existing gap in the live API, unrelated to the reset script, worth your awareness.)

**Stale-reference risk if Orders/Payments/Refunds are preserved while Products are reset:** confirmed concretely from code, not assumed. `Order.items[]` snapshots `productName` and `price` at order time (per the model's own comment: "survives future product edits/deletes") — so an Order/Payment/Refund would still *display* correctly even after its Product is deleted, and `dashboardController.js`'s revenue/customer statistics (`getDashboardOverview`) are computed entirely from `Order`/`Payment`'s own fields (seller-scoped, date-filtered) without ever joining back to `Product` — confirmed by reading that function. So preserving Orders/Payments/Refunds while resetting Products would **not** crash anything or corrupt the dashboard's headline numbers. The real cost is narrower: `Order.items[].productId`, `Refund.productId`, and `Refund.orderItemId` would become permanently dangling references — any future feature that tries to re-fetch the actual product from an old order (e.g. a "buy again" link, or a product-level breakdown of historical sales) would find nothing. This is the concrete tradeoff behind the Section 9 recommendation.

---

## 3. Existing seed script safety — `CATEGORY_SEED_SCRIPT.js`

Re-read in full this session (unchanged, same content as every prior read). Exactly what makes it destructive:

```js
db.categories.deleteMany({});
db.subcategories.deleteMany({});
db.subsubcategories.deleteMany({});
```

These three lines run **unconditionally, first, with no filter** — every document in all three collections is deleted before a single new one is inserted, regardless of which root categories are actually being reseeded. The script's own header calls this "safe to re-run" only in the narrow sense that re-running it twice won't create *duplicates* — it says nothing about, and does not protect, any Product/Advertisement/Specification/Cart/etc. document that references the categories it's about to wipe. Running it today, as-is, would silently orphan every existing Product's `categoryId`/`subcategoryId`/`subSubCategoryId` (all three would point at deleted documents) and, per `createAdvertisement`'s hierarchy-match check, would make it impossible to ever create a new advertisement against any of those now-orphaned products until they're re-categorized. **Not executed. Not modified.**

Its Electronics tree (`Mobiles`/`Laptops`/`Audio`/`Cameras`) is also confirmed, by direct comparison against the approved Figma hierarchy in Section 4 below, to not match the approved design at all (different subcategory names, different children, missing 3 of the 7 approved groups entirely) — so even setting the destructiveness aside, this script's *content* is stale relative to Phase 21's approved design.

**Two options for Phase 21, with consequences:**

| Option | Consequences |
|---|---|
| **A. New additive/idempotent Electronics-only seed script** (the approach already designed in `phase21-stage05-final-technical-design.md` Section 6, e.g. `ELECTRONICS_SEED_SCRIPT.js`) | Checks-then-inserts (`findOne` before `insertOne`) for Category/Subcategory/SubSubcategory, never calls `deleteMany`. Leaves every other root category (Fashion, Appliances, Accessories, etc.) completely untouched. **Only viable if you want to keep the other 8 non-Electronics root categories intact.** Given this task's framing (clean dev/test reset, not a partial patch), this option alone would leave a lot of the old, non-Figma-matching test data in place unless paired with a separate cleanup step for those other roots. |
| **B. Controlled full category reset script** (new, scoped to this task — Part B of the script in Section 10) | Explicit, itemized `deleteMany`/`deleteOne` calls covering exactly the classified collections from Section 1's manifest, run in the Section 2 order, followed by a **fresh, complete reseed** of all category roots your test data actually needs going forward (at minimum Electronics per the Figma hierarchy; any other roots only if Section 7's fixture plan still needs them, e.g. Fashion for non-Electronics regression fixtures). This matches "clean development/test data strategy" as stated in your task far more directly than Option A alone. |

**Recommendation:** **Option B** (controlled full reset), given your explicit framing that this is disposable dev/test data and you want a clean baseline rather than a patch. Option A's additive script remains useful as the *reseed* half of Option B (the same idempotent check-then-insert logic applies equally well whether it's filling an empty database or topping up a partially-populated one) — the two aren't mutually exclusive, Option A is really "the reseed step," Option B additionally authorizes the reset step in front of it. **Neither is implemented or run by this plan** — Section 10 only prepares the reset side (Part B) for your review; the reseed script itself is a follow-on deliverable once you authorize Part B.

---

## 4. Final Electronics hierarchy — count confirmation

Cross-checked the approved hierarchy in your message against `phase21-electronics-figma-mapping-and-revised-plan.md` and `phase21-stage0-category-and-product-relationships.md` — **identical**, both in group names and every child name, across all three independent documents. Counting directly:

| # | Subcategory | Children (SubSubcategories) | Count |
|---|---|---|---|
| 1 | Mobile & Accessories | Mobile cases, Mobile Phone, Chargers, Ear Buds, Power Bank | 5 |
| 2 | Laptops & Accessories | Laptop Bags, Laptop Chargers, Laptop Head Phone, Laptop Battery, Keyboard | 5 |
| 3 | TV & Home Entertainment | TV Speakers, TV Dish, TV Projector, TV Colour Lights, TV Cables | 5 |
| 4 | Audio | Home Theater, Bluetooth Speaker, Wireless Head Phone, Portable Speaker, Wired Speaker | 5 |
| 5 | Cameras | Camera Stick, Camera Lens, Camera Lights, Camera Holders, Camera Cap | 5 |
| 6 | Wearables | Smart Watches, Neck bands, Mobile Head Phone, Health Tracker, Location Finder | 5 |
| 7 | Batteries & chargers | Power bank Charger, Camera Batteries, TV Remote Battery, Camera Charger, Mobile Charger | 5 |

**Confirmed: 1 Electronics category, 7 subcategories, 7 × 5 = 35 sub-subcategories.** Matches your stated expected counts exactly. **Not seeded** — this is confirmation of the target shape only.

---

## 5. Direct-subcategory product support (`categoryLevel`) — current code state and exact required changes

Per the approved `phase21-stage05-final-technical-design.md` design (Section 3 of that document), summarized and re-verified against the live code this session:

**Current state, confirmed:**
- `product/models/product.js`: `subSubCategoryId` is unconditionally `required: [true, "Sub-subcategory is required"]`. No `categoryLevel` field exists.
- `advertisement/models/advertisement.js`: same — `subSubCategoryId` unconditionally required. No `categoryLevel` field exists.
- `product/controllers/productController.js`'s `createProduct`/`updateProduct`: both hard-require `subsubcategoryId` in the request body (note the existing lowercase-request-field vs. `subSubCategoryId`-stored-field naming inconsistency, confirmed unchanged) and validate the full 3-level chain unconditionally.
- `product/controllers/productController.js`'s `browsePublicProducts`: accepts `categoryId` and `subSubCategoryId` as filters — **no `subcategoryId` filter exists at all**, confirmed by re-reading the full function this session. This is a real, separate gap the `categoryLevel` feature exposes (a direct-subcategory product would otherwise only be browsable via the entire root category).

**Exact changes still required later (not made now):**
1. Add `categoryLevel: { type: String, enum: ["subSubCategory", "subcategory"], default: "subSubCategory" }` to `Product` and `Advertisement` schemas; change `subSubCategoryId`'s `required` to a function of `categoryLevel`.
2. `createProduct`/`updateProduct`: accept optional `categoryLevel` in the body; when `"subcategory"`, reject if `subsubcategoryId` is present (400) rather than silently ignoring it; when omitted or `"subSubCategory"`, behavior is byte-for-byte unchanged from today.
3. `browsePublicProducts`: add a `subcategoryId` query filter (same `isValid` + assign-to-filter pattern already used for `categoryId`).
4. `createAdvertisement`: the hierarchy-match check (`product.categoryId.toString() !== categoryId || ...`) needs to become conditional on `categoryLevel` the same way.

**Not implemented in this session** — this section is a restatement/confirmation of the already-approved design, re-verified against the current code, not new work being done now.

---

## 6. Multi-category design (`ProductCategoryLink`) — status and effect of the clean-data strategy

Per the approved design (`phase21-stage0-category-and-product-relationships.md` Section 5 "Approach B", detailed further in `phase21-stage05-final-technical-design.md` Section 2):

- `Product` keeps exactly one mandatory primary path (`categoryId`/`subcategoryId`/`subSubCategoryId`/`categoryLevel`) — confirmed unchanged in current code, no array anywhere on `Product`.
- A new `ProductCategoryLink` collection (not yet created — confirmed no such model/controller/route exists anywhere in the repo) stores secondary paths, one document per `(productId, categoryId, subcategoryId, subSubCategoryId)` combination, unique-indexed.
- `Advertisement` gains `sourceLink` (`"primary"`/`"secondary"`) and `categoryLinkId` fields (not yet created) so an advertisement can be validated against either the product's primary path or one of its `ProductCategoryLink` rows.
- Deleting a secondary link is proposed to be **blocked (409)** while any non-removed Advertisement references it via `categoryLinkId` — mirroring the exact same "can't delete while a child depends on it" pattern already confirmed live in `categoryController.js`/`subcategoryController.js`.
- Browse/listing merges primary-path matches and `ProductCategoryLink` matches into one de-duplicated set before the final query, per the design's Section 2.

**How the clean-data reset strategy affects this:** favorably, in one specific way — since `ProductCategoryLink` doesn't exist yet and no live Product currently has any secondary category relationship of any kind, there is **zero migration/backfill concern** for this feature. Every Product created fresh under the Phase 21 rebuild plan (Section 7) starts with no secondary links, exactly as every product does today under the current single-path model. This is a real simplification the reset unlocks: implementing `ProductCategoryLink` against a freshly-seeded, deterministic catalog is strictly easier to build and test against than against old, partially-inconsistent Phase 16–19 data. **Not implemented in this session.**

---

## 7. Test data rebuild plan (design only — nothing created)

Controlled fixtures, not random old records, for each capability you listed. Each fixture's purpose and its dependency on the reset catalog:

| Fixture | Depends on | Purpose |
|---|---|---|
| Electronics category hierarchy | Section 4's confirmed 1/7/35 tree | Foundation for every product fixture below |
| Direct-subcategory laptop | `categoryLevel: "subcategory"` under `Laptops & Accessories` (Section 5, not yet implemented) | Proves the direct-subcategory design end-to-end |
| Direct-subcategory camera | Same, under `Cameras` | Same, second case to avoid a one-off |
| Mobile Phone product (e.g. "iPhone 15 Plus") | `Electronics → Mobile & Accessories → Mobile Phone` | Standard sub-subcategory-level product; also the natural fixture for brand/price filter testing (Section 3/Stage 3 style filters from the architecture doc) |
| Smart Watches product | `Electronics → Wearables → Smart Watches` (freshly seeded per Section 4, not migrated from the old Accessories node per your earlier authorization to treat this as disposable dev data) | Directly closes the loop this entire Phase 21 task started from |
| Multi-category product | A primary path + one `ProductCategoryLink` secondary path (Section 6, not yet implemented — this fixture can only be created once that stage is built) | Proves merged/de-duplicated browse listing |
| Secondary-category advertisement | Depends on the multi-category product above + Advertisement's `sourceLink`/`categoryLinkId` fields (Section 5's stage 3, not yet implemented) | Proves advertisement validation against a secondary path |
| Brand filter | Two or more products sharing a `subSubCategoryId` with different `brand` values | Needs the brand-filter backend work noted in the architecture doc's Stage 2/3 (not yet implemented) |
| Price filter | Two or more products with deliberately spread `actualPrice` values | Needs `minPrice`/`maxPrice` backend work (not yet implemented) |
| Availability / out-of-stock filter | At least one product with `stock: 0` and/or `status: "inactive"` | `Product.stock`/`status` already exist — no backend change needed for the fixture itself, only for an "exclude out of stock" query param if one doesn't already exist (confirmed: it doesn't, today `browsePublicProducts` has no stock-based filter param) |
| Cart | Seller A's fresh fixture products added to the (preserved) demo customer's cart | Exercises `cartController.js` against known, deterministic product ids |
| Checkout | Same cart → `checkoutController.js` | Exercises the full guarded-decrement + Order/Payment creation flow (Section 2) |
| Order | Created by the checkout fixture above | — |
| Stock decrement | Verified via the same checkout fixture (`Product.stock` before/after) | — |
| Seller sales report | `dashboardController.js`'s `getDashboardOverview`, driven by the fresh Order/Payment fixtures above | Deterministic because the fixtures are known, unlike relying on however many stray Phase 15–19 orders happen to exist today |

**None of these are created in this session.** This is the sequencing/dependency map for when you authorize actual fixture creation as a later, separate step.

---

## 8. Phase 20 consideration

Phase 20 advertisement automation is complete for every safely-automatable case (Runs 1, 2, 3, and 3B — the last of which is prepared but not yet executed as of this session). Two things exist today as a result:
1. **Live data**: a handful of real Advertisement/Product documents created by those runs against the old Fashion/Men/Accessories seed tree, including the one accidentally-created advertisement from Run 3 item 09 (`6abcedf18f42cf92bb340a49`, already fully diagnosed, not yet cleaned up).
2. **Written reports**: `claude/phase20-*.md` (12 documents), which record exactly what was tested, the exact requests/assertions/expected results, and the diagnosis of the one anomaly found — this is the durable regression record.

**Determination:** clearing the live Advertisement/Product records from Runs 1–3B would remove only disposable test records, not anything needed for regression — because the regression record already exists independently, in writing, in the reports themselves. Re-running the *same* Newman collections later (against freshly-seeded Phase 21 category ids) would still exercise the identical code paths and produce the identical pass/fail signal; nothing about the value of that regression coverage depends on the specific old Product/Advertisement documents still existing in the database. Per your explicit preference ("prefer rebuilding fresh deterministic Phase 21 test data... if technically safe"), and finding no technical reason it isn't safe, **Advertisement and Product are classified RESET/REBUILD (Section 1), not conditional.**

---

## 9. Reset manifest

```
PRESERVE:
  addresses
  bankDetails
  businessInfo
  kyc

RESET:
  categories
  subcategories
  subsubcategories
  products
  advertisements
  specifications
  carts
  recentlyVieweds

CONDITIONAL:
  orders     (pending your explicit confirmation + live preflight count)
  payments   (follows orders' fate exactly — same confirmation)
  refunds    (follows orders' fate exactly — same confirmation)

DO NOT TOUCH:
  sellers
  users
  (plus: all backend source code, app.js, config/db.js, .env,
   CATEGORY_SEED_SCRIPT.js, the live Postman collection/environment)
```

**Exact proposed cleanup order** (combining Sections 1 and 2 — RESET and, only if you separately authorize it, CONDITIONAL):

1. `refunds` *(conditional)*
2. `payments` *(conditional)*
3. `orders` *(conditional)*
4. `advertisements`
5. `carts`
6. `recentlyVieweds`
7. `specifications`
8. `products`
9. `subsubcategories`
10. `subcategories`
11. `categories`

**What is lost at each step:**
- `refunds`/`payments`/`orders`: every historical test return/exchange, payment, and order record — including the exact quantities, snapshotted prices, and delivery-address snapshots on each. No customer-identifying data beyond `customerId`/`sellerId` references (no raw payment details are stored anywhere per `refund/models/refund.js`'s own design — confirmed no raw account number/UPI ID field exists on any model, only masked/derived fields).
- `advertisements`: every Phase 20 test advertisement, including the one accidental Run 3 record — all already fully documented in the Phase 20 reports.
- `carts`: every user's current in-progress cart/saved-for-later items (test accounts only, per the DO NOT TOUCH classification of the accounts themselves).
- `recentlyVieweds`: every recorded product-view history row.
- `specifications`: every product's RAM/Storage/etc. key-value spec data.
- `products`: every test product across every category, including any seller-facing images already uploaded for them (the files themselves under `uploads/products/` are not touched by a MongoDB-only reset — a separate, later filesystem cleanup would be needed if you want those removed too; **not included in this plan or its script**).
- `subsubcategories`/`subcategories`/`categories`: the entire existing category tree (all 10 root categories from `CATEGORY_SEED_SCRIPT.js`, including the live Accessories→Watches→Smart Watches node), to be replaced by a fresh reseed per Section 3's Option B.

---

## 10. Reset script — prepared, NOT executed

Delivered as `claude/phase21-controlled-reset-script.js`. Structure, per your explicit instruction:

- **PART A — preflight/read-only counts.** Every operation is `countDocuments`/`find`. Zero writes. Safe to run any number of times, at any point, independently of Part B — this is how you'd get the live numbers needed to actually decide the CONDITIONAL items in Section 9.
- **PART B — destructive reset operations**, clearly fenced behind a literal `if (false)` guard and a banner comment reading **`DO NOT RUN UNTIL EXPLICITLY AUTHORIZED`** at both the start and end of the block, covering only the `RESET` list from Section 9 in the exact order from Section 2 (the three `CONDITIONAL` collections are written as a **separate, further-isolated sub-block within Part B**, behind their own second `if (false)` guard, so authorizing the RESET list does not implicitly authorize clearing Orders/Payments/Refunds — those need their own explicit go-ahead per Section 9).
- No seller/user document is referenced anywhere in the script, destructive or otherwise — per your instruction, and because Section 1 places both in DO NOT TOUCH with no technical justification found for including them.
- No `drop()` calls anywhere — every destructive operation is a scoped `deleteMany({})`/`deleteMany({...filter...})` on one collection at a time, never a collection drop, so indexes and validators survive untouched for the reseed step.

---

## Final report

**Collections inspected:** `categories`, `subcategories`, `subsubcategories`, `products`, `advertisements`, `specifications`, `carts`, `orders`, `payments`, `refunds`, `recentlyVieweds`, `sellers`, `users`, `addresses`, `bankDetails`, `businessInfo`, `kyc` — 17 total, every model file in the repository (confirmed by directory sweep — no model exists outside this list).

**Preserve list:** `addresses`, `bankDetails`, `businessInfo`, `kyc` (plus `sellers`/`users`, held to the stricter DO NOT TOUCH standard — see Section 1).

**Reset list:** `categories`, `subcategories`, `subsubcategories`, `products`, `advertisements`, `specifications`, `carts`, `recentlyVieweds`.

**Conditional list:** `orders`, `payments`, `refunds` — recommended for reset alongside the above (Section 2's stale-reference analysis found no crash risk either way, only permanently dangling references if preserved), but explicitly held back from the RESET list pending your confirmation, per your instruction not to assume.

**Exact dependency-safe cleanup order:** `refunds` → `payments` → `orders` → `advertisements` → `carts` → `recentlyVieweds` → `specifications` → `products` → `subsubcategories` → `subcategories` → `categories` (Section 2/9).

**Final Electronics hierarchy/counts:** 1 category, 7 subcategories, 35 sub-subcategories — confirmed against three independent approved design documents (Section 4).

**Seed strategy recommendation:** Option B (controlled full reset, Section 3) followed by a fresh, idempotent, additive reseed of all needed category roots (at minimum Electronics; others only as Section 7's fixtures require) — neither implemented nor run in this session.

**Test-data rebuild sequence:** category hierarchy → direct-subcategory products → sub-subcategory products (incl. Smart Watches, Mobile Phone) → multi-category product + secondary advertisement (both blocked on Stage 2/3 of the Stage 0.5 design being implemented first) → brand/price/availability filter fixtures (blocked on their respective backend work) → cart → checkout → order → stock decrement → sales report (Section 7). Nothing created in this session.

**Backend changes Phase 21 will eventually require** (all previously proposed, re-confirmed against live code this session, none implemented): `categoryLevel` field + conditional `subSubCategoryId` requirement on `Product` and `Advertisement`; `subcategoryId` filter added to `browsePublicProducts`; new `ProductCategoryLink` model/controller/routes; `Advertisement`'s `sourceLink`/`categoryLinkId` fields and rewritten hierarchy-match logic in `createAdvertisement`; `deleteProduct` extended to cascade-delete a product's `ProductCategoryLink` rows; brand/price/availability query params on `browsePublicProducts` (Sections 5, 6, 7).

**Risks:**
1. `deleteSubSubcategory` has no Product-reference guard at all today (confirmed, Section 2) — a pre-existing gap in the live API, unrelated to but worth noting alongside this reset work.
2. Product images already uploaded to `uploads/products/` are not touched by a MongoDB-only reset (Section 9) — a filesystem cleanup is a separate, later decision if wanted.
3. The CONDITIONAL Orders/Payments/Refunds decision is a judgment call, not a pure technical one — Section 2 gives you the actual tradeoff (no crash risk either way; only a question of dangling references vs. a fully clean baseline).
4. This entire plan assumes the current live Smart Watches placement is exactly as documented in `CATEGORY_SEED_SCRIPT.js` (`Accessories → Watches`) — the read-only script delivered in the prior Phase 21 dependency-inspection task (`claude/phase21-smartwatches-readonly-inspection.js`) still hasn't been run against the live database as of this session, so the exact live Product/Advertisement counts under Smart Watches remain unconfirmed. Running Part A of this session's new preflight script effectively supersedes that earlier one-off script's job, since Part A counts every RESET/CONDITIONAL collection at once.

**Exact files prepared this session:**
- `claude/phase21-controlled-reset-and-reseed-plan.md` (this report)
- `claude/phase21-controlled-reset-script.js` (Part A read-only preflight + Part B destructive reset, fenced and unauthorized to run)

No destructive operation is authorized by this document. Stopping here per your instruction.
