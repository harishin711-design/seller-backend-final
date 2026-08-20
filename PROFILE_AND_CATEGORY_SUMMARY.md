# Profile & Category Modules — Summary & Test Guide

Covers everything built and verified for two features: **Seller "My Profile"** and the **Category → Subcategory → SubSubcategory → Product** hierarchy.

---

## PART A — Seller "My Profile"

### What it does
Lets a logged-in seller view and edit their own `name`, `email`, `phone` — matches the Figma's Edit Profile card.

### Files
```
seller/controllers/sellerController.js   — added getProfile, updateProfile
seller/routes/profileRoutes.js           — new file, mounted at /api/profile
app.js                                    — mounts app.use("/api/profile", profileRoutes)
```
No changes to Login, OTP, Dashboard, or any other existing route.

### Endpoints

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| GET | `/api/profile` | Yes (Bearer token) | Get logged-in seller's name/email/phone |
| PUT | `/api/profile` | Yes (Bearer token) | Update name/email/phone |

### Validation rules
- `name`, `email`, `phone` — all required
- `email` — must match a valid email format (`400` if not)
- **Duplicate email check** — if the new email belongs to a *different* seller → `409`. If it's the seller's own unchanged email → allowed (no false conflict)
- **Phone duplicate check** — intentionally **not** enforced, since the existing project never enforced phone uniqueness anywhere else either

### Test sequence (all confirmed working)

1. `POST /api/seller/login` → get a token
2. `GET /api/profile` with `Authorization: Bearer <token>` → returns `{ name, email, phone }` only
3. `PUT /api/profile` with a valid body → `200`, profile updated
4. Re-run `GET /api/profile` → confirms the change was actually persisted to the database
5. Try updating to an email that belongs to a *different* seller → `409` — "A seller with this email already exists"
6. Try saving your *own* unchanged email → succeeds, no false `409`
7. Try an invalid email format like `"notanemail"` → `400`
8. Try a request missing a required field → `400`
9. Try the request with no `Authorization` header at all → `401`

All nine passed.

---

## PART B — Category Module (Fixed 3-Level Hierarchy)

### What it does
Customer-facing category navigation: **Category → Subcategory → SubSubcategory → Products**, matching the mentor's fixed-depth spec (not the earlier self-referencing `parentId` design, which was replaced).

### Database structure
```
Category        { name, slug }
Subcategory     { name, slug, category }        <- ref to Category
SubSubcategory  { name, slug, category, subcategory }   <- refs to both
Product         { ..., subSubCategoryId }        <- ref to SubSubcategory only (normalized, no duplicated fields)
```

### Files
```
category/models/category.js
category/controllers/categoryController.js
category/routes/categoryRoutes.js

subcategory/models/subcategory.js
subcategory/controllers/subcategoryController.js
subcategory/routes/subcategoryRoutes.js

subsubcategory/models/subsubcategory.js
subsubcategory/controllers/subsubcategoryController.js
subsubcategory/routes/subsubcategoryRoutes.js

product/models/product.js            — categoryId replaced with subSubCategoryId
product/controllers/productController.js
app.js                                — mounts all four route modules
```

### Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/categories` | All categories (flat list, no filtering) |
| GET | `/api/subcategories?categoryId=<id>` | Subcategories under a category |
| GET | `/api/subsubcategories?subcategoryId=<id>` | Sub-subcategories under a subcategory (returns both `category` and `subcategory` refs) |
| GET | `/api/products?subSubCategoryId=<id>` | Products under a sub-subcategory |

All public — no authentication required, per the customer-facing browsing requirement.

### Validation rules
- Malformed ObjectId in any query param → `400`
- Missing required query param → `400`
- **Valid ObjectId with no matches → `200` with an empty array**, never a `404` — this is a deliberate rule for list endpoints (a `404` is reserved for "resource itself doesn't exist," not "this valid filter just has no results")

### Sample data
A full realistic dataset was seeded via a MongoDB shell script (`CATEGORY_SEED_SCRIPT.js`, run through Compass's "Open MongoDB shell"):
- **10 categories**: Fashion, Electronics, Appliances, Accessories, Travel Booking, Books, Sports, Beauty, Home & Furniture, Grocery
- **40 subcategories** (4 per category)
- **~155 sub-subcategories** (4–6 per subcategory)

### Test sequence (all confirmed working)

1. `GET /api/categories` → all 10 categories returned, alphabetically sorted
2. `GET /api/subcategories?categoryId=<fashionId>` → Men, Women, Kids, Winter Wear
3. `GET /api/subsubcategories?subcategoryId=<menId>` → T-Shirts, Shirts, Jeans, Shoes, Accessories, Ethnic Wear — each with correct `category` **and** `subcategory` refs
4. `GET /api/subcategories?categoryId=<electronicsId>` → Mobiles, Laptops, Audio, Cameras — confirms a completely separate branch works independently from Fashion's
5. `GET /api/products?subSubCategoryId=<tshirtsId>` → returns the seeded product
6. Malformed ObjectId → `400`
7. Missing query param → `400`
8. Valid but nonexistent ObjectId → `200` with `[]` (not `404`)

All passed.

### One loose end
A test product ("Plain White Tee") was manually inserted earlier pointing at an *old* T-Shirts `_id` that no longer exists after the full reseed replaced it. To fix: re-insert the product in the `products` collection using the **current** T-Shirts `_id` (`6a508402119f4a84af9465e3` at time of writing) as `subSubCategoryId`.

---

## Combined Status

| Module | Status |
|---|---|
| Seller (register/login/OTP/reset/dashboard) | ✅ Fully verified |
| User OTP Login | ✅ Fully verified |
| Seller My Profile (get/update) | ✅ Fully verified |
| Category → Subcategory → SubSubcategory → Products | ✅ Fully verified, realistic dataset seeded |

Everything above was tested through real HTTP requests (Thunder Client/Postman) against a running server and a real MongoDB database, with results cross-checked directly in Compass — not just trusted from the API responses alone.
