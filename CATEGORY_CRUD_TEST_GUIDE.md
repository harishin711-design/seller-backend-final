# Category Management CRUD — Test Guide

Covers full Create/Update/Delete for Category, Subcategory, and SubSubcategory, plus the existing GET endpoints. All write endpoints require a valid seller JWT; all GET endpoints stay public.

Base URL: `http://localhost:5000`

---

## Setup

**1. Get a token (required for every write test below)**

`POST /api/seller/login`
```json
{
  "email": "demoseller@shop.com",
  "password": "NewDemo@123"
}
```
Copy the `token` from the response. For every request below marked **(Auth required)**, add:
- Header key: `Authorization`
- Header value: `Bearer <paste token here>`

---

## PART A — Category

### A1. Create a Category *(Auth required)*
`POST /api/categories`
```json
{ "name": "Test Category" }
```
**Expect:** `201`, with auto-generated `slug: "test-category"`. Copy the returned `_id` — call it `<categoryId>`.

### A2. Duplicate name check *(Auth required)*
Repeat A1 with the exact same body.
**Expect:** `409` — "A category with this name already exists"

### A3. Update the Category *(Auth required)*
`PUT /api/categories/<categoryId>`
```json
{ "name": "Updated Test Category" }
```
**Expect:** `200`, `slug` auto-updated to `"updated-test-category"`, `updatedAt` changed.

### A4. Delete blocked — category has subcategories *(Auth required)*
Use any existing seeded category that has subcategories (e.g. Fashion's real `_id` from your database).
`DELETE /api/categories/<fashionId>`
**Expect:** `409` — "Cannot delete category because it contains subcategories."

### A5. Delete succeeds — empty category *(Auth required)*
`DELETE /api/categories/<categoryId>`
(Your "Updated Test Category" from A3 — it has no subcategories.)
**Expect:** `200` — "Category deleted successfully"

---

## PART B — Subcategory

### B1. Create a Subcategory *(Auth required)*
Use an existing real category's `_id` (e.g. Electronics).
`POST /api/subcategories`
```json
{ "name": "Smart Home", "category": "<electronicsId>" }
```
**Expect:** `201`. Copy the returned `_id` — call it `<subcategoryId>`.

### B2. Category doesn't exist *(Auth required)*
`POST /api/subcategories`
```json
{ "name": "Fake Subcategory", "category": "507f1f77bcf86cd799439011" }
```
**Expect:** `404` — "Category not found" (well-formed ObjectId, but nothing in the DB matches it)

### B3. Duplicate name within same category *(Auth required)*
Repeat B1 with the exact same body.
**Expect:** `409` — "A subcategory with this name already exists under the selected category"

---

## PART C — SubSubcategory

### C1. Create a SubSubcategory (valid pairing) *(Auth required)*
Use your `<subcategoryId>` from B1, with its correct parent category:
`POST /api/subsubcategories`
```json
{
  "name": "Smart Bulbs",
  "category": "<electronicsId>",
  "subcategory": "<subcategoryId>"
}
```
**Expect:** `201`. Copy the returned `_id` — call it `<subSubcategoryId>`.

### C2. Mismatched category/subcategory (core consistency rule) *(Auth required)*
Deliberately pair a **different** category with the same subcategory:
`POST /api/subsubcategories`
```json
{
  "name": "Mismatched Item",
  "category": "<fashionId>",
  "subcategory": "<subcategoryId>"
}
```
(`<subcategoryId>` actually belongs to Electronics, not Fashion.)
**Expect:** `400` — "This subcategory does not belong to the selected category"

This is the most important test in this module — it proves the API actively prevents a broken hierarchy where a SubSubcategory claims to belong to one Category while its Subcategory actually belongs to another.

---

## PART D — Cascading Delete Chain

### D1. Delete Subcategory blocked (has a SubSubcategory) *(Auth required)*
`DELETE /api/subcategories/<subcategoryId>`
**Expect:** `409` — "Cannot delete subcategory because it contains sub-subcategories."

### D2. Delete the SubSubcategory *(Auth required)*
`DELETE /api/subsubcategories/<subSubcategoryId>`
**Expect:** `200` — "Sub-subcategory deleted successfully"

### D3. Delete Subcategory now succeeds *(Auth required)*
`DELETE /api/subcategories/<subcategoryId>`
**Expect:** `200` — "Subcategory deleted successfully" — only works now that its child was removed first in D2.

---

## PART E — Authentication Check

### E1. Any write endpoint without a token
Remove the `Authorization` header entirely, try any POST/PUT/DELETE from above.
**Expect:** `401` — "Not authorized, no token provided"

### E2. GET endpoints stay public
`GET /api/categories` — no Authorization header needed.
**Expect:** `200` — works fine without a token, confirming reads are still open to everyone.

---

## Full Checklist

| # | Test | Expected |
|---|---|---|
| A1 | Create category | `201` |
| A2 | Duplicate category name | `409` |
| A3 | Update category | `200`, slug updated |
| A4 | Delete category with children | `409` blocked |
| A5 | Delete empty category | `200` |
| B1 | Create subcategory | `201` |
| B2 | Nonexistent category | `404` |
| B3 | Duplicate subcategory (same category) | `409` |
| C1 | Create sub-subcategory (valid) | `201` |
| C2 | Mismatched category/subcategory | `400` |
| D1 | Delete subcategory with children | `409` blocked |
| D2 | Delete sub-subcategory | `200` |
| D3 | Delete subcategory (now empty) | `200` |
| E1 | Write endpoint, no token | `401` |
| E2 | GET endpoint, no token | `200` (still public) |

If every row passes, the full Category CRUD module — including referential integrity, scoped duplicate checks, cascading delete protection, and authentication — is verified end to end.
