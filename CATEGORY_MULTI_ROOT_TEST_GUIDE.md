# Category Module — Multi-Category Branch Test Guide (Fixed 3-Level Hierarchy)

Builds out Electronics, Travel Booking, Accessories, and Appliances with their own Subcategory/SubSubcategory branches, using the fixed `Category → Subcategory → SubSubcategory → Product` structure. Confirms multiple independent root categories all work correctly with the same three endpoints.

You already have these 5 root Categories in place:
```
Accessories   6a4f6409dbfe9c77d38ca2c2
Appliances    6a4f6415dbfe9c77d38ca2c4
Electronics   6a4f63eedbfe9c77d38ca2be
Fashion       6a4f5e72dbfe9c77d38ca2b2   (already has Men -> T-Shirts)
Travel Booking 6a4f63f9dbfe9c77d38ca2c0
```

Tree we're building in this guide:
```
Electronics
├── Laptops
│   └── Gaming Laptops (leaf)
└── Mobiles
    └── Smartphones (leaf)

Accessories
└── Watches
    └── Smart Watches (leaf)

Appliances
└── Kitchen Appliances
    └── Microwaves (leaf)

Travel Booking
(no subcategories — tests a root category with nothing under it)
```

---

## PART A — Electronics branch

### A1. Laptops (Subcategory of Electronics)
Compass → `subcategories` → Insert Document:
```json
{
  "name": "Laptops",
  "slug": "laptops",
  "category": { "$oid": "6a4f63eedbfe9c77d38ca2be" }
}
```
Copy its `_id` → call this `<laptopsId>`.

### A2. Gaming Laptops (SubSubcategory of Laptops)
```json
{
  "name": "Gaming Laptops",
  "slug": "gaming-laptops",
  "category": { "$oid": "6a4f63eedbfe9c77d38ca2be" },
  "subcategory": { "$oid": "<laptopsId>" }
}
```
Copy its `_id` → call this `<gamingLaptopsId>`.

### A3. Mobiles (Subcategory of Electronics)
```json
{
  "name": "Mobiles",
  "slug": "mobiles",
  "category": { "$oid": "6a4f63eedbfe9c77d38ca2be" }
}
```
Copy its `_id` → call this `<mobilesId>`.

### A4. Smartphones (SubSubcategory of Mobiles)
```json
{
  "name": "Smartphones",
  "slug": "smartphones",
  "category": { "$oid": "6a4f63eedbfe9c77d38ca2be" },
  "subcategory": { "$oid": "<mobilesId>" }
}
```
Copy its `_id` → call this `<smartphonesId>`.

---

## PART B — Accessories branch

### B1. Watches (Subcategory of Accessories)
```json
{
  "name": "Watches",
  "slug": "watches",
  "category": { "$oid": "6a4f6409dbfe9c77d38ca2c2" }
}
```
Copy its `_id` → call this `<watchesId>`.

### B2. Smart Watches (SubSubcategory of Watches)
```json
{
  "name": "Smart Watches",
  "slug": "smart-watches",
  "category": { "$oid": "6a4f6409dbfe9c77d38ca2c2" },
  "subcategory": { "$oid": "<watchesId>" }
}
```
Copy its `_id` → call this `<smartWatchesId>`.

---

## PART C — Appliances branch

### C1. Kitchen Appliances (Subcategory of Appliances)
```json
{
  "name": "Kitchen Appliances",
  "slug": "kitchen-appliances",
  "category": { "$oid": "6a4f6415dbfe9c77d38ca2c4" }
}
```
Copy its `_id` → call this `<kitchenId>`.

### C2. Microwaves (SubSubcategory of Kitchen Appliances)
```json
{
  "name": "Microwaves",
  "slug": "microwaves",
  "category": { "$oid": "6a4f6415dbfe9c77d38ca2c4" },
  "subcategory": { "$oid": "<kitchenId>" }
}
```
Copy its `_id` → call this `<microwavesId>`.

---

## PART D — Travel Booking: deliberately left empty

No inserts here — this tests a root Category with **zero subcategories**, a case none of your other branches cover.

---

## PART E — API Tests

### E1. All categories (unchanged, already verified — 5 total)
`GET http://localhost:5000/api/categories`
**Expect:** 5 categories, alphabetical.

### E2. Subcategories under Electronics
`GET http://localhost:5000/api/subcategories?categoryId=6a4f63eedbfe9c77d38ca2be`
**Expect:** `200`, **Laptops and Mobiles**.

### E3. SubSubcategories under Laptops
`GET http://localhost:5000/api/subsubcategories?subcategoryId=<laptopsId>`
**Expect:** `200`, **Gaming Laptops**, with `category` correctly showing Electronics' ID.

### E4. SubSubcategories under Mobiles
`GET http://localhost:5000/api/subsubcategories?subcategoryId=<mobilesId>`
**Expect:** `200`, **Smartphones**, with `category` correctly showing Electronics' ID.

### E5. Subcategories under Accessories
`GET http://localhost:5000/api/subcategories?categoryId=6a4f6409dbfe9c77d38ca2c2`
**Expect:** `200`, **Watches** only — confirms Accessories' branch is isolated from Electronics'.

### E6. SubSubcategories under Watches
`GET http://localhost:5000/api/subsubcategories?subcategoryId=<watchesId>`
**Expect:** `200`, **Smart Watches**, with `category` correctly showing Accessories' ID (not Electronics').

### E7. Subcategories under Appliances
`GET http://localhost:5000/api/subcategories?categoryId=6a4f6415dbfe9c77d38ca2c4`
**Expect:** `200`, **Kitchen Appliances** only.

### E8. SubSubcategories under Kitchen Appliances
`GET http://localhost:5000/api/subsubcategories?subcategoryId=<kitchenId>`
**Expect:** `200`, **Microwaves**, with `category` correctly showing Appliances' ID.

### E9. Subcategories under Travel Booking (should be empty)
`GET http://localhost:5000/api/subcategories?categoryId=6a4f63f9dbfe9c77d38ca2c0`
**Expect:** `200`, `"data": []` — a root category with genuinely nothing under it. Frontend should treat this the same way it treats an empty SubSubcategory list: nothing further to browse into for this category.

### E10. Fashion's branch unaffected (regression check)
`GET http://localhost:5000/api/subcategories?categoryId=6a4f5e72dbfe9c77d38ca2b2`
**Expect:** `200`, still just **Men** — confirms none of today's new inserts leaked into or altered Fashion's existing branch.

### E11. Products under a SubSubcategory with none yet (should be empty, not an error)
`GET http://localhost:5000/api/products?subSubCategoryId=<smartphonesId>`
**Expect:** `200`, `"data": []` — a valid, real SubSubcategory that simply has no products inserted yet.

---

## Full Checklist

| # | Test | Expected |
|---|---|---|
| E2 | Electronics' subcategories | Laptops, Mobiles |
| E3 | Laptops' sub-subcategories | Gaming Laptops |
| E4 | Mobiles' sub-subcategories | Smartphones |
| E5 | Accessories' subcategories | Watches |
| E6 | Watches' sub-subcategories | Smart Watches |
| E7 | Appliances' subcategories | Kitchen Appliances |
| E8 | Kitchen Appliances' sub-subcategories | Microwaves |
| E9 | Travel Booking's subcategories | `[]` (empty root) |
| E10 | Fashion's subcategories (regression) | Still just Men |
| E11 | Products under empty SubSubcategory | `[]` |

If every row matches, you've confirmed the fixed three-level hierarchy correctly handles multiple independent category trees at once, without any cross-contamination between branches — and that a root category can have zero subcategories without breaking anything downstream.
