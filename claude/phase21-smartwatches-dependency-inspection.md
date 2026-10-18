# Phase 21 — Smart Watches Dependency Inspection (READ-ONLY)

Status: **Code inspection complete. Live data counts pending — see "How to complete this report" below.**

No backend code, MongoDB data, Postman collection, or advertisement was modified, created, or executed as part of this inspection. No POST/PUT/PATCH/DELETE request was made. No product was moved.

## Scope of this document

This document answers Phase 21's dependency-inspection questions in two layers:

1. **Static/code-level answers** (models inspected, which collections *can* reference category hierarchy ids, migration-impact reasoning) — these are complete and based on a full read of every model file in the repository.
2. **Live data answers** (exact counts, matching document lists, active/non-removed check) — these require running a query against the actual database. Claude has no shell or database access in this session (confirmed earlier in this engagement as a hard platform limitation — only file read/write via the device bridge, and no mechanism to execute HTTP requests or database commands). A strictly read-only MongoDB shell script, `phase21-smartwatches-readonly-inspection.js`, was prepared and delivered alongside this report so you can get the live counts yourself, the same way `CATEGORY_SEED_SCRIPT.js` is already run in this repo (paste into Compass's "Open MongoDB shell"). It performs zero writes.

## Models inspected

Every model file in the repository was read (not just grepped) to determine which schemas store a direct category-hierarchy id, and which only reference a product (an indirect path):

| Model | File | Stores categoryId/subcategoryId/subSubCategoryId directly? |
|---|---|---|
| Product | `product/models/product.js` | **Yes** — `categoryId`, `subcategoryId`, `subSubCategoryId` |
| Advertisement | `advertisement/models/advertisement.js` | **Yes** — `categoryId`, `subcategoryId`, `subSubCategoryId` |
| Category | `category/models/category.js` | n/a (this *is* the hierarchy) |
| Subcategory | `subcategory/models/subcategory.js` | Stores `category` (parent ref) |
| SubSubcategory | `subsubcategory/models/subsubcategory.js` | Stores `category` and `subcategory` (parent refs) — this is the Smart Watches node's own document |
| Cart | `cart/models/cart.js` | No — only `items[].productId` (indirect) |
| Order | `order/models/order.js` | No — only `items[].productId` (indirect) |
| Specification | `specification/models/specification.js` | No — only `productId` (indirect) |
| RecentlyViewed | `recentlyViewed/models/recentlyViewed.js` | No — only `productId` (indirect) |
| Refund | `refund/models/refund.js` | No — only `productId` (indirect); also `orderId`/`orderItemId` |
| Address, BankDetails, BusinessInfo, KYC, Payment, Seller, User | respective `models/*.js` | No — no product or category reference of any kind |

**Conclusion: exactly two collections store a direct reference to any category-hierarchy id — Product and Advertisement.** Every other model that references a product at all does so only through `productId`, which is an *indirect* dependency on Smart Watches (see distinction below). This was confirmed by reading all 15 model files, not by assumption. The read-only script's section 5 re-verifies this empirically against live data as a sanity sweep, in case a model exists in the live database that no longer has a corresponding file in the current codebase.

## Smart Watches node — current hierarchy (from code)

Per `subsubcategoryController.js`/`subsubcategory.js`, the SubSubcategory document `6a508402119f4a84af946625` stores its own `category` and `subcategory` ObjectId fields directly (not derived at read time). The Phase 21 baseline states this resolves to Accessories → Watches → Smart Watches. **This has not yet been independently re-confirmed against the live document** — the read-only script's first query (`db.subsubcategories.findOne(...)`) does that by printing the actual stored `category`/`subcategory` values for you to cross-check against the known Accessories/Watches ids.

## 1–2. Product direct-reference count and matching products

**Pending live query.** The controller code (`createProduct`/`updateProduct` in `productController.js`) confirms `categoryId`, `subcategoryId`, and `subSubCategoryId` are stored as separate top-level fields on every Product document (not derived), so a query matching Smart Watches' id against any of the three fields is the correct and complete way to find every referencing product. The read-only script's sections 1–2 run exactly that query and print only `name`, `sellerId`, `categoryId`, `subcategoryId`, `subSubCategoryId`, and `status` per matching product, per your safe-fields instruction.

One structural note relevant to planning: the only *system-wide* (cross-seller) product listing available through the live API is the public `GET /api/products?categoryId=`/`?subSubCategoryId=` endpoint (`browsePublicProducts`), and it filters to `status: "active"` only — an inactive Smart Watches product would never appear through that API route. The read-only script does not have this limitation (it queries the collection directly, both statuses), which is one reason a direct DB read is the safer method here, exactly as you anticipated in the task instructions.

## 3–4. Advertisement direct-reference count and matching advertisements

**Pending live query.** `advertisementController.js`/`advertisement.js` confirm the same pattern — `categoryId`, `subcategoryId`, `subSubCategoryId` are stored directly on every Advertisement document. The read-only script's sections 3–4 run the equivalent query and print only `sellerId`, `productId`, `categoryId`, `subcategoryId`, `subSubCategoryId`, `status`, and `adType` per matching advertisement.

Structural note: **every** advertisement-related API route (`advertisementRoutes.js`) requires `protect` (seller auth) and, even when authenticated, `listMyAdvertisements` only ever returns the logged-in seller's own advertisements and explicitly excludes `status: "removed"`. There is no public or cross-seller advertisement listing endpoint anywhere in the code. That means the API — even with a seller token — structurally cannot answer "how many advertisements from *any* seller reference Smart Watches," and cannot see removed ones at all. This is the second reason a direct read-only DB query, not the API, is the right tool for this question.

## 5. Other collections with a direct reference

Per the model-file inspection above: **none**, other than Product and Advertisement. The read-only script's section 5 re-verifies this empirically by scanning every collection in the live database for any ObjectId-typed field holding this exact id, as a sanity check against the possibility of an undocumented or legacy collection not reflected in the current model files.

## 6. Direct vs. indirect vs. no dependency

- **Direct references** (store a categoryId/subcategoryId/subSubCategoryId field that can equal `6a508402119f4a84af946625`): **Product**, **Advertisement** only.
- **Indirect references** (store a `productId` pointing at a product that is itself directly under Smart Watches, but have no category field of their own): **Cart** (`items[].productId`), **Order** (`items[].productId`), **Specification** (`productId`), **RecentlyViewed** (`productId`), **Refund** (`productId`). None of these five would need any code or schema change for a Smart Watches migration — they reference the product by id, and that id doesn't change when the product's category fields are updated. They are listed here for completeness because question 6 asked for the distinction, not because they block or require action for the migration itself.
- **No dependency**: Address, BankDetails, BusinessInfo, KYC, Payment, Seller, User — no path to Smart Watches at all, direct or indirect.

The read-only script's section 6 counts the indirect dependents (Cart/Order/Specification/RecentlyViewed/Refund rows touching a Smart Watches product) for completeness, though — per the reasoning above — none of them are expected to need any change from the migration itself.

## 7. Active/non-removed advertisement check

**Pending live query** — this is the one number that gates the migration design most directly, per the Phase 21 rule you cited ("secondary category links cannot be deleted while a non-removed advertisement references them"). The read-only script's section 7 counts exactly this: advertisements matching Smart Watches whose `status` is not `"removed"` (i.e., `"active"` or `"paused"`, both non-removed per the enum in `advertisement.js`).

## 8. Migration impact — Accessories → Watches → Smart Watches to Electronics → Wearables → Smart Watches

Based purely on the code structure inspected (not on live counts, which are still pending):

- **The Smart Watches `_id` itself does not need to change.** Nothing in the codebase derives or validates a category/subcategory/sub-subcategory's identity from its position in the tree except its own stored `category`/`subcategory` parent-reference fields (see next section). Moving it is a matter of updating those two fields on the one SubSubcategory document, not recreating it.
- **Every Product document directly under Smart Watches stores its own copy of `categoryId`/`subcategoryId`/`subSubCategoryId`.** These are not derived/joined from the SubSubcategory document at read time anywhere in the code I've reviewed (`getMyProductById`, `browsePublicProducts`, etc. all read the product's own stored fields directly). This means: retargeting only the SubSubcategory node's parent pointers, without also updating every affected Product's `categoryId`/`subcategoryId`, would immediately break `createAdvertisement`'s hierarchy validation for every one of those products — specifically the check `product.categoryId.toString() !== categoryId` (and the equivalent subcategory/sub-subcategory checks), which requires the product's own stored hierarchy to match whatever is submitted. If Smart Watches moves to Electronics → Wearables but an existing product's `categoryId` still says Accessories, any *new* advertisement submitted with the new, correct Electronics/Wearables ids would be rejected as a product-category mismatch against that stale product — and the reverse (submitting the old Accessories ids) would fail the subcategory/sub-subcategory chain checks against the newly-relocated node.
- **The same applies to every Advertisement document directly under Smart Watches** — they too store their own snapshot of `categoryId`/`subcategoryId`/`subSubCategoryId`, independent of the SubSubcategory node's current parent. An existing advertisement's stored hierarchy would silently become stale (pointing at the old Accessories/Watches chain) unless it is also updated, or explicitly treated as a historical snapshot that's allowed to diverge from the live tree (a design decision Phase 21 hasn't made yet, per your instruction not to decide anything here).
- **Cart/Order/Specification/RecentlyViewed/Refund require no change** — they only hold `productId`, never a category field, so they're unaffected by the migration regardless of how many rows exist (per the direct/indirect distinction above).
- **The Phase 21 "non-removed advertisement blocks deletion" rule you cited applies most directly if migration is modeled as "retire the old link, create a new one."** If it's instead modeled as "update the existing node's parent pointers in place" (no delete involved), that specific rule may not be the operative constraint — but the underlying data-staleness problem above (products/advertisements holding their own now-divergent hierarchy snapshot) exists either way and isn't specific to which migration mechanism Phase 21 ultimately chooses.

## 9. Can Smart Watches' parent fields be changed in place safely?

**Changing the SubSubcategory document's own `category`/`subcategory` fields is a small, mechanically safe write in isolation** — nothing else in the code reads the tree structure to validate that write itself. But per point 8, that write alone would **not** be sufficient for a clean migration if any Product or Advertisement documents exist that directly reference Smart Watches: their own stored `categoryId`/`subcategoryId`/`subSubCategoryId` snapshots would need coordinated updates in the same operation (or a deliberate, documented decision to let them diverge), specifically because `createAdvertisement`'s validation logic compares a *product's own stored fields* against whatever is submitted, not against the live category tree. Whether that coordination is required in practice depends entirely on whether the live counts in sections 1–4 above are zero or not — which is exactly why those counts are the blocking unknown here.

## Unresolved risks/questions (pending the live query)

1. Exact Product and Advertisement direct-reference counts (sections 1, 3) — determines whether any coordinated update is needed at all, or whether Smart Watches currently has zero products/advertisements and the parent-pointer change is trivial.
2. Whether any matching advertisement is non-removed (section 7) — determines whether Phase 21's "cannot delete while a non-removed advertisement references them" rule is actually triggered, if migration is modeled as a link swap rather than an in-place update.
3. Independent confirmation that the Smart Watches node's *live* stored `category`/`subcategory` fields actually match the assumed Accessories/Watches baseline (the read-only script's first query checks this) — the inspection so far has taken the baseline as given per your task framing, not re-verified it.
4. Whether the live database contains any collection not reflected in the current codebase's model files (section 5's sanity sweep addresses this empirically, since the model-file review can only confirm what's in the code today).
5. A design question outside this inspection's scope, flagged for Phase 21 design rather than answered here: if products/advertisements are found under Smart Watches, should migration (a) update their stored hierarchy fields to the new Electronics/Wearables chain, or (b) leave them as a historical snapshot under the old chain? Point 8 above shows this choice has real validation consequences either way.

## How to complete this report

Run `phase21-smartwatches-readonly-inspection.js` (delivered alongside this report, also written to `claude/`) by pasting it into MongoDB Compass's "Open MongoDB shell" against the `seller_dashboard` database — the same mechanism this repo already uses for `CATEGORY_SEED_SCRIPT.js`. It performs zero writes (only `find`/`countDocuments`/`getCollectionNames`) and prints only the safe fields requested above. Paste the output back and this report's pending sections (1, 2, 3, 4, 5's live confirmation, 6's indirect counts, 7) will be filled in with the actual numbers.
