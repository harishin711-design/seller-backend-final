# Category & Product Module — Complete Test Guide

Covers the hierarchical category navigation (`GET /api/categories`, `GET /api/categories/:id/children`) and the leaf-category product listing (`GET /api/products?categoryId=`).

Base URL: `http://localhost:5000`

---

## PART 1 — Seed Test Data in Compass

We'll build **two separate branches** to prove the tree isn't tied to just one path:

```
Fashion (root)
└── Men
    └── T-Shirts (leaf)

Electronics (root)
└── Laptops (leaf)
```

All inserts go into the `categories` collection unless noted. Use `{ "$oid": "..." }` for any `parentId` reference — Compass's Insert Document editor requires Extended JSON, not the `ObjectId(...)` function syntax.

### 1.1 Fashion (root)
```json
{
  "name": "Fashion",
  "slug": "fashion",
  "parentId": null,
  "sortOrder": 1,
  "status": "active"
}
```
Copy its `_id` → call this `FASHION_ID`.

### 1.2 Men (child of Fashion)
```json
{
  "name": "Men",
  "slug": "men",
  "parentId": { "$oid": "FASHION_ID" },
  "sortOrder": 1,
  "status": "active"
}
```
Copy its `_id` → call this `MEN_ID`.

### 1.3 T-Shirts (child of Men — this is a leaf)
```json
{
  "name": "T-Shirts",
  "slug": "t-shirts",
  "parentId": { "$oid": "MEN_ID" },
  "sortOrder": 1,
  "status": "active"
}
```
Copy its `_id` → call this `TSHIRTS_ID`.

### 1.4 Electronics (root — second branch)
```json
{
  "name": "Electronics",
  "slug": "electronics",
  "parentId": null,
  "sortOrder": 2,
  "status": "active"
}
```
Copy its `_id` → call this `ELECTRONICS_ID`.

### 1.5 Laptops (child of Electronics — this is a leaf)
```json
{
  "name": "Laptops",
  "slug": "laptops",
  "parentId": { "$oid": "ELECTRONICS_ID" },
  "sortOrder": 1,
  "status": "active"
}
```
Copy its `_id` → call this `LAPTOPS_ID`.

### 1.6 Products — insert into the `products` collection (not `categories`!)

**Plain White Tee** (under T-Shirts):
```json
{
  "name": "Plain White Tee",
  "categoryId": { "$oid": "TSHIRTS_ID" },
  "sellerId": { "$oid": "YOUR_SELLER_ID" },
  "price": 499,
  "description": "A basic cotton t-shirt",
  "images": [],
  "stock": 100,
  "status": "active"
}
```

**Gaming Laptop** (under Laptops):
```json
{
  "name": "Gaming Laptop",
  "categoryId": { "$oid": "LAPTOPS_ID" },
  "sellerId": { "$oid": "YOUR_SELLER_ID" },
  "price": 85000,
  "description": "15-inch gaming laptop",
  "images": [],
  "stock": 10,
  "status": "active"
}
```
Use any existing seller `_id` from your `sellers` collection for `YOUR_SELLER_ID`.

**Double-check:** after inserting, confirm `categories` shows 5 documents (Fashion, Men, T-Shirts, Electronics, Laptops) and `products` shows 2 (Plain White Tee, Gaming Laptop). If a product ever ends up inside `categories` by mistake, delete it there and re-insert into `products` — easy to mix up since both tabs sit side by side in Compass.

---

## PART 2 — API Tests

### 2.1 Root categories
`GET /api/categories`
**Expect:** `200`, array with **both** Fashion and Electronics (sorted by `sortOrder`).

### 2.2 Children of Fashion
`GET /api/categories/FASHION_ID/children`
**Expect:** `200`, array with just **Men**.

### 2.3 Children of Men
`GET /api/categories/MEN_ID/children`
**Expect:** `200`, array with just **T-Shirts**.

### 2.4 Children of T-Shirts (leaf)
`GET /api/categories/TSHIRTS_ID/children`
**Expect:** `200`, **empty array** `[]` — signals "fetch products now."

### 2.5 Products under T-Shirts
`GET /api/products?categoryId=TSHIRTS_ID`
**Expect:** `200`, array with **Plain White Tee**.

### 2.6 Children of Electronics (second branch)
`GET /api/categories/ELECTRONICS_ID/children`
**Expect:** `200`, array with just **Laptops**.

### 2.7 Children of Laptops (leaf, second branch)
`GET /api/categories/LAPTOPS_ID/children`
**Expect:** `200`, **empty array** `[]`.

### 2.8 Products under Laptops
`GET /api/products?categoryId=LAPTOPS_ID`
**Expect:** `200`, array with **Gaming Laptop** — and critically, **not** "Plain White Tee." This confirms products are correctly isolated per category rather than leaking across branches.

---

## PART 3 — Edge Cases

### 3.1 Malformed category ID
`GET /api/categories/not-a-valid-id/children`
**Expect:** `400` — `"Invalid category id"`

### 3.2 Valid-format but nonexistent category ID
`GET /api/categories/507f1f77bcf86cd799439011/children`
**Expect:** `404` — `"Category not found"`

### 3.3 Products endpoint with no categoryId
`GET /api/products`
**Expect:** `400` — `"Please provide a categoryId query parameter"`

### 3.4 Products endpoint with malformed categoryId
`GET /api/products?categoryId=not-a-valid-id`
**Expect:** `400` — `"Invalid categoryId"`

### 3.5 Products endpoint with valid-format but nonexistent categoryId
`GET /api/products?categoryId=507f1f77bcf86cd799439011`
**Expect:** `200`, **empty array** `[]` (a well-formed ID with genuinely no matching products — not an error, since it's a valid category id search space that simply returns no results)

---

## Full Checklist

| # | Test | Expected |
|---|---|---|
| 2.1 | Root categories | `200`, Fashion + Electronics |
| 2.2 | Children of Fashion | `200`, Men |
| 2.3 | Children of Men | `200`, T-Shirts |
| 2.4 | Children of T-Shirts | `200`, `[]` |
| 2.5 | Products under T-Shirts | `200`, Plain White Tee |
| 2.6 | Children of Electronics | `200`, Laptops |
| 2.7 | Children of Laptops | `200`, `[]` |
| 2.8 | Products under Laptops | `200`, Gaming Laptop (not Plain White Tee) |
| 3.1 | Malformed category id | `400` |
| 3.2 | Nonexistent category id | `404` |
| 3.3 | Products, no categoryId | `400` |
| 3.4 | Products, malformed categoryId | `400` |
| 3.5 | Products, nonexistent categoryId | `200`, `[]` |

If every row passes, the Category and Product module is fully verified — unlimited nesting, correct leaf detection, correct product isolation per category, and correct handling of all three invalid-input cases.
