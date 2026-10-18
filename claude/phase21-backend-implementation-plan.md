# Phase 21 — Backend Implementation Plan (PLANNING ONLY)

**Status:** plan only. No backend file, database record, API, or Postman item was modified or executed while preparing this document.

**Sources:** every file below was re-staged fresh from `D:\e-com\seller-backend-final` for this plan (on-device modification times recorded; all unchanged since earlier Phase 21 reads):
`product/{models,controllers,routes,middleware}`, `advertisement/{models,controllers,routes,middleware}`, `category|subcategory|subsubcategory/{models,controllers}`, `app.js`, `seller/middleware/authMiddleware.js`, `user/middleware/userAuthMiddleware.js`, `specification/{controllers,routes}`, `dashboard/{controllers,routes}`, `recentlyViewed/controllers`, `cart/controllers`, `checkout/controllers`, `shared/utils/slugify.js`, `package.json`.

**Data context:** the catalog/order data was reset and the Electronics tree (1 / 7 / 35) was seeded. No product, advertisement, or link migration is needed — every product and advertisement will be created by the new code.

---

## 0. Facts from the current code that change the earlier design

These were found during the fresh read and correct `phase21-stage05-final-technical-design.md`:

1. **There are three product write paths, not two.** Besides `createProduct` and `updateProduct` (`product/controllers/productController.js`), `editProduct` in `dashboard/controllers/dashboardController.js` (`PUT /api/seller/dashboard/product/:productId`) also writes `categoryId` / `subcategoryId` / `subSubCategoryId`. The earlier design did not cover it. If it is left alone, it becomes a way to bypass every `categoryLevel` rule.
2. **`updateProduct` does NOT validate the hierarchy today** (the earlier design said it did). It only checks `ObjectId.isValid` on each field and assigns them. `editProduct` is the same. Both accept partial updates, so today a seller can change `subcategoryId` alone and leave a broken chain. Only `createProduct` validates the chain.
3. **The advertisement primary-path check calls `product.subSubCategoryId.toString()` unconditionally** (`advertisementController.js` lines 166–168). Once a product can have `subSubCategoryId: null`, this line throws a TypeError → 500. The Advertisement change must therefore ship in the same stage as Product `categoryLevel`, or immediately after it.
4. **Phase 20 tests assert exact error text.** Run 3 item 11 asserts the message includes `"must match the submitted values"`. Run 3B asserts `"This subcategory does not belong to the selected category"` and `"This sub-subcategory does not belong to the selected subcategory"` exactly. The earlier design proposed replacing the product/path-mismatch message — that would break Run 3 item 11. This plan keeps every existing message byte-identical.
5. **`browsePublicProducts` has no pagination** (`Product.find(filter).sort(sortSpec)` / `Product.aggregate([...])`, no skip/limit). Sorting is `createdAt` desc by default, `viewCountDesc`, or `discountDesc` (aggregation path). "Keep pagination compatible" therefore means "add none, block none."
6. **Phase 20 Postman/Newman environments point at deleted category ids** (Fashion `6a508402119f4a84af9465e1`, Men `6a508402119f4a84af9465e2`) and query "sub-subcategories under Men". After the reset, those regression collections cannot pass until their environment/fixtures are re-pointed at Electronics data. This is a test-asset task, not a code risk (Section 10).
7. **Dashboard inventory already handles missing leaf names.** `getDashboardInventory` filters by `subcategoryId` and maps `subsubcategoryName: product.subSubCategoryId ? ... : null`, so subcategory-level products display without changes there.
8. **These areas do not read product category fields at all:** Cart, Checkout, Order, Refund, RecentlyViewed, Specification. Phase 21 does not touch them.

---

## 1. Shared helpers (new) — avoid a fourth copy of the chain check

The category → subcategory → sub-subcategory check is currently written out separately in `createProduct`, `createAdvertisement`, and `createSubSubcategory`. Phase 21 needs it in five places (`createProduct`, `updateProduct`, `editProduct`, link creation, `createAdvertisement`).

**New file `shared/utils/categoryPath.js`:**

- `CATEGORY_LEVELS = ["subSubCategory", "subcategory"]`.
- `parseCategoryLevel(value)` → `"subSubCategory"` when the value is `undefined`; the value itself when valid; otherwise an error with the message `categoryLevel must be either "subSubCategory" or "subcategory"`. The message style matches the existing `'listingStatus must be either "active" or "inactive"'`.
- `validateCategoryPath({ categoryId, subcategoryId, subSubCategoryId, categoryLevel })` → `{ ok: true }` or `{ ok: false, status, message }`. It runs exactly the queries used today and returns exactly today's status codes and messages:
  - `Category.findById` → missing: **404** `"Category not found"`
  - `Subcategory.findOne({_id, category})` → missing: **400** `"This subcategory does not belong to the selected category"`
  - only when the level is `subSubCategory`: `SubSubcategory.findOne({_id, subcategory, category})` → missing: **400** `"This sub-subcategory does not belong to the selected subcategory"`
- `samePath(a, b)` → compares `categoryLevel`, `categoryId`, `subcategoryId`, and `subSubCategoryId` (only at leaf level) as strings, null-safe. This replaces the `.toString()` comparison that will crash on null.

`subsubcategoryController.js`'s own chain check is **not** refactored in Phase 21 (minimum diff; it is not a product path).

---

## 2. Requirement 1–2 — Product `categoryLevel`

### `product/models/product.js`
- Add `categoryLevel: { type: String, enum: ["subSubCategory", "subcategory"], default: "subSubCategory" }`.
- `subSubCategoryId`: `required` becomes `function () { return this.categoryLevel !== "subcategory"; }`, and `default: null` is added.
- Schema-level backstop validator: when `categoryLevel === "subcategory"`, `subSubCategoryId` must be null. All three write paths use `create()` / `save()`, so this backstop covers every one of them.

### `createProduct` (`product/controllers/productController.js`)
Request fields keep the existing names (`subsubcategoryId`, lower-case "s").
1. `categoryLevel` = `parseCategoryLevel(req.body.categoryLevel)` → invalid value: 400.
2. Required fields:
   - Level `subSubCategory` (the default): the existing check and the existing message, unchanged — `"Please provide productName, categoryId, subcategoryId, subsubcategoryId, quantity and actualPrice"`.
   - Level `subcategory`: `subsubcategoryId` is not required. Missing fields → 400 `"Please provide productName, categoryId, subcategoryId, quantity and actualPrice"`.
   - Level `subcategory` with `subsubcategoryId` present → 400 `"subsubcategoryId must not be provided when categoryLevel is subcategory"`. The field is rejected, not silently ignored.
3. ObjectId format check: same message as today; the leaf id is checked only at leaf level.
4. `validateCategoryPath(...)`: same status codes and messages as today.
5. Create with `categoryLevel` and `subSubCategoryId: null` for subcategory level.

### `updateProduct` (product controller) and `editProduct` (dashboard controller) — identical logic
1. Ownership: unchanged (non-leaking 404).
2. If any of `categoryId`, `subcategoryId`, `subsubcategoryId`, or `categoryLevel` is present in the body, build the **resulting** path: provided values override the product's stored values.
   - Resulting level `subcategory`: resulting leaf is null. A provided `subsubcategoryId` → 400 (same message as create).
   - Resulting level `subSubCategory` with a null resulting leaf → 400 `"subsubcategoryId is required when categoryLevel is subSubCategory"`.
3. Validate the whole resulting chain with `validateCategoryPath`. **This is new behaviour:** today these two endpoints accept any valid-looking ObjectIds. See Decision D7.
4. If the resulting primary path equals one of the product's existing secondary links → 409 `"This category path is already listed as a secondary category for this product"` (keeps primary and secondary paths distinct).
5. If the primary path actually changes and the product has a non-removed primary-source advertisement → **Decision D2** (recommend 409).
6. All other fields keep today's partial-update behaviour exactly.

---

## 3. Requirement 3 — `subcategoryId` browse filter

`browsePublicProducts`:
- Add `subcategoryId` with the same `isValid` → 400 `"Invalid subcategoryId"` → `filter.subcategoryId` pattern already used for `categoryId`.
- A `subcategoryId` query returns both products assigned directly to that subcategory (for example laptops under "Laptops & Accessories") and leaf-level products inside it, because leaf products also store `subcategoryId`. `subSubCategoryId` and `categoryId` behaviour is unchanged.
- Add `subcategoryId` to `hasAnyFilter`. This changes the wording of the 400 "please provide at least one of: …" message (Decision D8).

Deduplication for secondary links is handled structurally in Section 6.

---

## 4. Requirement 4 — `ProductCategoryLink`

### New `productCategoryLink/models/productCategoryLink.js`
| Field | Type | Rule |
|---|---|---|
| `productId` | ObjectId ref `Product` | required |
| `sellerId` | ObjectId ref `Seller` | required. Stored copy of the owner, the same pattern `Specification` uses. Every seller-side lookup filters on it. |
| `categoryId` | ref `Category` | required |
| `subcategoryId` | ref `Subcategory` | required |
| `categoryLevel` | enum `subSubCategory` / `subcategory` | default `subSubCategory` |
| `subSubCategoryId` | ref `SubSubcategory` | required only at leaf level, `default: null`, same null backstop as Product |
| timestamps | | `{ timestamps: true }`, project convention |

**Indexes**
- Unique `{ productId: 1, categoryId: 1, subcategoryId: 1, subSubCategoryId: 1 }`. A subcategory-level link has a null leaf, so two identical subcategory-level links collide; a subcategory-level link and a leaf link under the same subcategory do not.
- `{ categoryId: 1, subcategoryId: 1, subSubCategoryId: 1 }` for browse lookups. The `productId` prefix of the unique index covers per-product lookups.

### New `productCategoryLink/controllers/productCategoryLinkController.js`
Conventions: `{ success, message, data }`; non-leaking 404 for ownership; 409 for duplicates and blocks; `E11000` → 409 (the same catch the category controllers use).

**POST `/api/products/:id/category-links`** (seller `protect`)
1. `:id` invalid → 400 `"Invalid product id"`.
2. Ownership (`findById` plus a `sellerId` match) → 404 `"Product not found"`.
3. `parseCategoryLevel`, then required fields. Body field naming: Decision D4.
4. ObjectId format → 400.
5. `validateCategoryPath` → same status codes and messages as product creation.
6. Equal to the product's primary path (`samePath`) → 409 `"This category path is already the product's primary category"`.
7. Duplicate link → 409 `"This product is already listed under this category path"` (pre-check plus the `E11000` backstop).
8. Create with `sellerId: req.seller._id` → 201 `"Category link created successfully"`.

**GET `/api/products/:id/category-links`** (public)
- 404 unless the product exists **and** `status === "active"`. This mirrors `viewProduct`'s active-only public rule (Decision D10).
- Returns the product's links, with the category/subcategory/leaf names populated (same pattern as the dashboard inventory).

**DELETE `/api/products/:id/category-links/:linkId`** (seller `protect`)
1. Both ids valid → else 400.
2. Ownership of the product → 404.
3. `ProductCategoryLink.findOne({ _id: linkId, productId: id, sellerId })` → 404 `"Category link not found"`. A seller cannot pass another product's link id.
4. **Block:** `Advertisement.exists({ categoryLinkId: linkId, status: { $ne: "removed" } })` → 409 `"Cannot remove this category link while an advertisement is using it"`. `active` and `paused` both block; `removed` does not. This mirrors the existing `deleteCategory` / `deleteSubcategory` 409 pattern.
5. `deleteOne` → 200 `"Category link removed successfully"`.

**Routes:** add the three routes to the existing `product/routes/productRoutes.js`, pointing at the new controller. `/:id/category-links` has one more path segment than `/:id`, so there is no ordering conflict. This needs no `app.js` change and no `mergeParams` (Decision D9 lists the alternative). A new `productCategoryLink/routes/` file is therefore not required.

**`deleteProduct`:** add `ProductCategoryLink.deleteMany({ productId })`. How this interacts with advertisements is Decision D3.

---

## 5. Requirements 5–6 — Advertisement primary and secondary paths

### `advertisement/models/advertisement.js`
- `categoryLevel` (same enum and default as Product).
- `subSubCategoryId`: conditionally required, `default: null`, with the same null backstop.
- `sourceLink: { type: String, enum: ["primary", "secondary"], default: "primary" }`.
- `categoryLinkId: { type: ObjectId, ref: "ProductCategoryLink", default: null }`.
- Schema validator: `sourceLink === "secondary"` ⇔ `categoryLinkId` is non-null.
- Index `{ categoryLinkId: 1, status: 1 }` for the delete-blocking `exists()` query.

These fields are added in Stage 2, before link deletion exists (Stage 3), so the 409 block is effective from day one.

### `createAdvertisement` — validation order (existing order kept; new steps marked ★)
Every rejection after multer runs keeps calling `cleanupUploadedFile(req.file)`, including all new branches.
1. ★ `parseCategoryLevel` → invalid: 400.
2. Required fields:
   - Leaf level: the **existing** check and message, unchanged.
   - Subcategory level: `subSubCategoryId` is not required; missing fields → 400 `"Please provide categoryId, subcategoryId, productId, adType and description"`.
   - ★ Subcategory level with `subSubCategoryId` present → 400.
3. ObjectId format: same message; the leaf id is checked only at leaf level.
4. `adType` — unchanged.
5. Description — unchanged.
6. File presence — unchanged; still no cleanup needed here.
7. Chain: `validateCategoryPath`, same status codes and messages as today (Run 3B assertions keep passing).
8. Product exists and is owned — unchanged 404.
9. ★ Path resolution, replacing the three-field equality check:
   - `samePath(submitted, product primary)` → `sourceLink: "primary"`, `categoryLinkId: null`.
   - Otherwise `ProductCategoryLink.findOne({ productId, sellerId: req.seller._id, categoryId, subcategoryId, subSubCategoryId: level === "subcategory" ? null : subSubCategoryId })` → if found: `sourceLink: "secondary"`, `categoryLinkId: link._id`.
   - Otherwise → 400 with the **existing** message `"Product's category, subcategory and sub-subcategory must match the submitted values"`, which Run 3 item 11 asserts (Decision D1).
10. `deriveMediaType` — unchanged.
11. Create with `categoryLevel`, `sourceLink`, `categoryLinkId`.

`sourceLink` and `categoryLinkId` are **always derived on the server, never read from the request** — the same rule the controller already applies to `mediaType`. They are simply not destructured from `req.body`. Because the link lookup is scoped by `productId` and `sellerId`, a secondary advertisement can only ever reference a link on the same seller's same product.

`listMyAdvertisements`, `updateAdvertisementStatus`, and `removeAdvertisement` need no change. A removed advertisement stops blocking link deletion automatically through the `$ne: "removed"` query.

---

## 6. Requirement 7 — Public browse across primary and secondary paths

In `browsePublicProducts`, when at least one category scope filter (`categoryId`, `subcategoryId`, `subSubCategoryId`) is present:

1. `scope` = the submitted scope fields (`{ categoryId?, subcategoryId?, subSubCategoryId? }`).
2. `linkedIds = await ProductCategoryLink.distinct("productId", scope)`. All submitted scope fields must match the **same** link, so a primary category is never combined with a different link's leaf.
3. Final filter: `{ status: "active", $and: [ { $or: [ scope, { _id: { $in: linkedIds } } ] }, ...other clauses ] }`.
4. The `.find(filter).sort(sortSpec)` path and the `discountDesc` aggregation (`{ $match: filter }`) both take this one filter unchanged.

**Deduplication is by construction:** it is a single query over the `products` collection, and MongoDB returns each matching product document once whether it matched through its primary path, one link, or several. No in-memory merge is needed, and sort order stays correct.

The filter is restructured into an explicit `$and` list so `$or` (scope), `$expr` (the existing `DISCOUNT_FILTER`, plus the new price filter) and the other clauses never overwrite each other's keys. When no scope filter is present (for example only `sort=viewCountDesc`), the link lookup is skipped and behaviour is identical to today.

`searchProducts` and `viewProduct` are unchanged.

---

## 7. Requirement 8 — Filters (`browsePublicProducts`)

| Param | Proposed behaviour | Convention followed |
|---|---|---|
| `brand` | Case-insensitive **exact** match on `brand`, using `^…$` with `escapeRegex` (the helper already in this file). Comma-separated for several brands → `$in` of anchored regexes (Decision D6). | `searchProducts`' escaped, case-insensitive regex |
| `minPrice`, `maxPrice` | Non-negative numbers, else 400. `minPrice` > `maxPrice` → 400. Compared against the **effective price** `{ $ifNull: ["$discountPrice", "$actualPrice"] }` through `$expr` (Decision D5). | `getEffectivePrice` in the cart and checkout controllers |
| `excludeOutOfStock` | Only the string `"true"` activates it → `stock: { $gt: 0 }`. Name from the Figma label "Exclude out of stocks" (Decision D6). | `hasDiscount === "true"` |

All three are added to `hasAnyFilter`, combined through the `$and` list from Section 6, and apply to both sort paths. No pagination is added. Existing sort modes are unchanged.

---

## 8. Files

**New**
- `shared/utils/categoryPath.js`
- `productCategoryLink/models/productCategoryLink.js`
- `productCategoryLink/controllers/productCategoryLinkController.js`

**Modified**
- `product/models/product.js`
- `product/controllers/productController.js` (`createProduct`, `updateProduct`, `deleteProduct`, `browsePublicProducts`)
- `product/routes/productRoutes.js` (three link routes)
- `dashboard/controllers/dashboardController.js` (`editProduct` only)
- `advertisement/models/advertisement.js`
- `advertisement/controllers/advertisementController.js` (`createAdvertisement` only)

**Unchanged:** `app.js` (if D9 is approved as recommended), `category/`, `subcategory/`, `subsubcategory/`, `cart/`, `checkout/`, `order/`, `refund/`, `recentlyViewed/`, `specification/`, both auth middlewares, both upload middlewares.

---

## 9. Staged implementation order

Each stage is coded, then verified with a prepared Newman collection that you run, before the next stage starts.

1. **Stage 1 — Shared helper and Product `categoryLevel`.** `categoryPath.js`; Product model; `createProduct`; `updateProduct`; `editProduct`.
   - Verify: create a leaf-level product (iPhone 15 Plus → Mobile Phone); create a subcategory-level laptop and camera; the invalid-level, leaf-present, chain-mismatch and partial-update-breaks-chain cases.
2. **Stage 2 — Advertisement `categoryLevel` plus primary-path fix, with `sourceLink`/`categoryLinkId` added to the schema.** The secondary-path lookup is not wired yet.
   - This removes the null `.toString()` crash from Section 0.3. It must land right after Stage 1, before any subcategory-level product is advertised.
   - Verify: a primary advertisement for a subcategory-level product; the existing Phase 20 negative cases on Electronics fixtures, asserting the same messages.
3. **Stage 3 — `ProductCategoryLink` model, controller, routes, `deleteProduct` cascade.**
   - Verify: create, duplicate, equals-primary, wrong owner (404), public list, inactive product (404), delete.
4. **Stage 4 — Advertisement secondary path and delete blocking.**
   - Verify: secondary advertisement → `sourceLink: "secondary"`; a path matching neither → 400 with the existing message; link delete blocked by an active ad and by a paused ad (409); delete allowed after removal (200).
5. **Stage 5 — Browse `subcategoryId` filter plus primary/secondary merge.**
   - Verify: a product with both a primary and a secondary match appears exactly once, under every sort mode.
6. **Stage 6 — Brand, price and availability filters.**
   - Verify each filter alone, in combination, and with each sort mode.

Stage 5's `subcategoryId` filter alone could move earlier (it is independent), if you want laptop/camera browsing sooner.

---

## 10. Compatibility risks with Phase 20 and existing behaviour

- **Messages:** all existing advertisement and product error messages are preserved byte-for-byte (Section 0.4). New messages appear only on new branches.
- **Validation order** in `createAdvertisement` is preserved. The only new early step is `categoryLevel` parsing, which never triggers for requests that omit it, and every Phase 20 request omits it.
- **Upload cleanup:** every new rejection branch calls `cleanupUploadedFile`, so no orphaned upload files.
- **Default behaviour:** requests without `categoryLevel` behave exactly as today on Product create and Advertisement create.
- **`updateProduct` / `editProduct` become stricter** (chain validation). This is intentional (D7), but it is a behaviour change on two existing endpoints.
- **Phase 20 regression assets** need new environment values (Electronics ids) and a fresh product fixture before they can run again (Section 0.6). Updating them is a later Postman task, not part of these code stages.
- **No transactions** are used, which matches the checkout precedent. There is a small check-then-act window: an advertisement created at the same moment a link is deleted could reference a just-deleted link. This is acceptable for this project; noted rather than solved.

---

## 11. Decisions that need your approval

- **D1. Keep the existing path-mismatch message** `"Product's category, subcategory and sub-subcategory must match the submitted values"` for "matches neither primary nor any link." *Recommended: keep* (Run 3 item 11 asserts it). This supersedes the earlier design's new message.
- **D2. Changing a product's primary path while it has a non-removed primary-source advertisement.** *Recommended: 409 block*, consistent with the 409 "still in use" pattern used for category and link deletion. Alternative: allow it (today's behaviour), which leaves the advertisement pointing at the old path.
- **D3. Deleting a product with non-removed advertisements.** Option (a), *recommended*: 409 when any non-removed advertisement exists for the product; otherwise cascade-delete its links and delete the product. Option (b): keep today's unguarded delete and also cascade links (secondary advertisements are left dangling).
- **D4. Request field name for the link endpoints' leaf id.** *Recommended: `subsubcategoryId`*, matching `POST /api/products` and the dashboard `editProduct`, since these routes live under `/api/products`. Alternative: `subSubCategoryId`, matching the Advertisement API and the stored field.
- **D5. Price filter basis.** *Recommended: effective price* (discount price when set, matching cart and checkout). Alternative: `actualPrice` only.
- **D6. Filter parameter shapes.** `brand` comma-separated for several values (*recommended*, the Figma uses a checkbox list) versus a single value. `excludeOutOfStock=true` as the name (*recommended*, from the Figma label) versus `inStock=true`.
- **D7. Add chain validation to `updateProduct` and `editProduct`.** *Recommended: yes.* It is required for `categoryLevel` to mean anything, and the data reset removed any legacy concern.
- **D8. Update the browse "Please provide at least one of: …" 400 message** to list the new parameters. *Recommended: yes.* Any test asserting the old exact string would need updating; no Phase 20 test touches this endpoint.
- **D9. Link routes location.** *Recommended:* add to `product/routes/productRoutes.js` (no `app.js` change). Alternative: a new router mounted in `app.js` with `mergeParams`.
- **D10. Public `GET …/category-links` for inactive products.** *Recommended: 404*, matching `viewProduct`. A seller-side listing of links for their own inactive product would then need either the seller-side `GET /api/products/:id` to include the links, or a later endpoint. Not planned unless you want it.
- **D11. Not planned unless requested:** a `categoryLevel` browse filter (show only direct products in a subcategory); a cap on links per product.

Nothing in this plan has been implemented. Waiting for explicit authorization, stage by stage.
