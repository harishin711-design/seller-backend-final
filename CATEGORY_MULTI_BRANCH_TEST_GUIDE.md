# Category Module — Multi-Branch Test Guide

Builds out the rest of the category tree (Electronics, Travel, Women) so we can confirm the API works across multiple independent branches, not just one linear chain. Uses the same `categories`/`products` collections in Compass, and the same three endpoints in Thunder Client/Postman.

Tree we're building in this guide:
```
Fashion (existing)
├── Men (existing)
│   └── T-Shirts (existing, leaf)
└── Women (new)
    ├── Dresses (new, leaf)
    └── Handbags (new, leaf)

Electronics (new, root)
├── Laptops (new, leaf)
└── Mobiles (new, leaf)

Travel (new, root, leaf — no children at all)
```

---

## PART A — Insert Electronics branch

### A1. Electronics (root)
Compass → `categories` → Insert Document:
```json
{
  "name": "Electronics",
  "slug": "electronics",
  "parentId": null,
  "sortOrder": 2,
  "status": "active"
}
```
Copy its `_id` — call this `<electronicsId>`.

### A2. Laptops (child of Electronics)
```json
{
  "name": "Laptops",
  "slug": "laptops",
  "parentId": { "$oid": "<electronicsId>" },
  "sortOrder": 1,
  "status": "active"
}
```
Copy its `_id` — call this `<laptopsId>`.

### A3. Mobiles (child of Electronics)
```json
{
  "name": "Mobiles",
  "slug": "mobiles",
  "parentId": { "$oid": "<electronicsId>" },
  "sortOrder": 2,
  "status": "active"
}
```
Copy its `_id` — call this `<mobilesId>`.

---

## PART B — Insert Travel (a leaf root category — no children of its own)

```json
{
  "name": "Travel",
  "slug": "travel",
  "parentId": null,
  "sortOrder": 3,
  "status": "active"
}
```
Copy its `_id` — call this `<travelId>`. This one intentionally gets **no children** — it tests the case where a *root* category itself is a leaf.

---

## PART C — Insert Women branch (under existing Fashion)

You already have Fashion's `_id` from earlier (`6a4de27a2e193de9c2355c38`).

### C1. Women (child of Fashion)
```json
{
  "name": "Women",
  "slug": "women",
  "parentId": { "$oid": "6a4de27a2e193de9c2355c38" },
  "sortOrder": 2,
  "status": "active"
}
```
Copy its `_id` — call this `<womenId>`.

### C2. Dresses (child of Women)
```json
{
  "name": "Dresses",
  "slug": "dresses",
  "parentId": { "$oid": "<womenId>" },
  "sortOrder": 1,
  "status": "active"
}
```
Copy its `_id` — call this `<dressesId>`.

### C3. Handbags (child of Women)
```json
{
  "name": "Handbags",
  "slug": "handbags",
  "parentId": { "$oid": "<womenId>" },
  "sortOrder": 2,
  "status": "active"
}
```
Copy its `_id` — call this `<handbagsId>`.

---

## PART D — API Tests

### D1. Root categories
`GET http://localhost:5000/api/categories`

**Expect:** `200`, three root categories now — **Fashion, Electronics, Travel** (in that `sortOrder`).

### D2. Children of Fashion (should now show two)
`GET http://localhost:5000/api/categories/6a4de27a2e193de9c2355c38/children`

**Expect:** `200`, **Men and Women** — confirms Fashion now has two independent branches, not just one.

### D3. Children of Women
`GET http://localhost:5000/api/categories/<womenId>/children`

**Expect:** `200`, **Dresses and Handbags**.

### D4. Children of Dresses (leaf — expect empty)
`GET http://localhost:5000/api/categories/<dressesId>/children`

**Expect:** `200`, `"data": []`

### D5. Children of Electronics
`GET http://localhost:5000/api/categories/<electronicsId>/children`

**Expect:** `200`, **Laptops and Mobiles**.

### D6. Children of Laptops (leaf — expect empty)
`GET http://localhost:5000/api/categories/<laptopsId>/children`

**Expect:** `200`, `"data": []`

### D7. Children of Travel (root category with NO children at all)
`GET http://localhost:5000/api/categories/<travelId>/children`

**Expect:** `200`, `"data": []` — this is the important one: confirms a **root-level** category can itself be a leaf, without needing to go through any intermediate level. Frontend should call `/products?categoryId=<travelId>` directly after this.

### D8. Products under Travel (should be empty — we haven't added any)
`GET http://localhost:5000/api/products?categoryId=<travelId>`

**Expect:** `200`, `"data": []` — confirms the products endpoint correctly returns an empty list rather than erroring when a valid leaf category simply has no products yet.

### D9. Children of Men (still just T-Shirts — confirms Men's branch wasn't affected by adding Women)
`GET http://localhost:5000/api/categories/6a4de3502e193de9c2355c3c/children`

**Expect:** `200`, still just **T-Shirts** — proves adding Women as Fashion's second child didn't leak into or alter Men's existing children.

---

## Full Checklist

| # | Test | Expected |
|---|---|---|
| D1 | All root categories | Fashion, Electronics, Travel |
| D2 | Fashion's children | Men, Women |
| D3 | Women's children | Dresses, Handbags |
| D4 | Dresses' children (leaf) | `[]` |
| D5 | Electronics' children | Laptops, Mobiles |
| D6 | Laptops' children (leaf) | `[]` |
| D7 | Travel's children (root leaf) | `[]` |
| D8 | Products under Travel | `[]` (none added) |
| D9 | Men's children (unaffected) | Still just T-Shirts |

If every row matches, the category tree correctly supports multiple independent branches, unlimited nesting, and leaf detection at *any* depth — including a root category being a leaf itself, which is the trickiest edge case to get right.
