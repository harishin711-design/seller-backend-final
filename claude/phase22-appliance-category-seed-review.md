# Phase 22 Stage 1 — Appliance Category Seed: Review Report

**Prepared only. Not executed.** `claude/phase22-appliance-category-seed.js` has not been run against any MongoDB. No backend code, Phase 21 seed, Postman or Newman asset, or fixture was changed.

The script was checked two ways, both offline: a JavaScript syntax check, and runs against a small in-memory stand-in for the shell's `db` object. The stand-in is not `mongosh`, so the outputs below are what the script's own logic produces, not a real run.

## What it seeds

Exactly 1 root, 7 subcategories, 31 leaves (5 / 5 / 4 / 4 / 4 / 5 / 4), names verbatim from the approved list:

| Subcategory | Leaves |
|---|---|
| Home Appliances | Kettle, Air purifier, Fan, TV, Sound box system |
| Kitchen Appliances | Gas stove, Mixi & grinder, CoffeeMaker, Air fryer, Rice cooker |
| Large Appliances | Fridge, Washing machine, Air conditioner, Dish washer |
| Cleaning | Vacuum cleaner, Steam cleaner, Floor Cleaner, Pressure Washer |
| Heating & Cooling | Geiser, Water heater, Air cooler, Oil-filled heater |
| Personal Care | Hair Dryer, Straightener and curler, Trimmer, Electric Brush, Grooming kits |
| Built-in Appliances | Chimni, cooktop, Built-in oven, Built in Microwave oven |

Slugs are path-prefixed with the same rule as `shared/utils/slugify.js`: `appliance`, `appliance-home-appliances`, `appliance-home-appliances-tv`, `appliance-kitchen-appliances-mixi-and-grinder`, `appliance-built-in-appliances-built-in-microwave-oven`. None can collide with an `electronics-…` slug.

## Safety guards, in the order they run

1. **Dry run by default.** Writes happen only when `PHASE22_SEED_APPLY === true` was set in the shell first.
2. **Database guard.** Aborts unless the connected database is `seller_dashboard`.
3. **Hierarchy self-check.** Before any database read, the script checks its own definition: counts are exactly 1 / 7 / 31, no duplicate slug, no duplicate name under one parent, no empty or untrimmed name, every slug starts with `appliance`, none starts with `electronics`.
4. **Index check (read-only).** Reports whether the unique `slug` index exists. It never creates or drops an index.
5. **Preflight, read-only, in both modes.** Any conflict aborts before a single write:
   - Electronics is not exactly 1 / 7 / 35.
   - A root category named "Appliance" or "Appliances" (any capitalisation) exists that is not the planned `{ name: "Appliance", slug: "appliance" }`, or a root uses the slug `appliance` / `appliances` under another name.
   - A planned slug is already used by a different name or a different parent.
   - A planned name already exists under the same parent with a different slug.
   - An unplanned subcategory or leaf already exists under Appliance.
   - Projected totals after apply are not exactly 2 / 14 / 66.
6. **Only one write operation exists in the file:** `updateOne({ slug }, { $setOnInsert: … }, { upsert: true })`. On an existing slug it changes nothing.
7. **Post-run verification (read-only):**
   - Appliance is 1 / 7 / 31 with the planned names and parent references.
   - Electronics is still 1 / 7 / 35.
   - Every category document that existed before the run is still present with the same id, name, slug, parents and `updatedAt`.
   - Totals are 2 / 14 / 66.
   - No document was reported modified, and inserts equal what preflight planned.
   - Document counts of products, links, advertisements, specifications, carts, orders, payments, refunds, sellers, users and addresses are the same before and after. These collections are only counted, never written.
8. **Flag reset on every exit path**, including aborts and errors (`finally`).

Not present anywhere in the file: `deleteMany`, `deleteOne`, `drop`, `remove`, `replaceOne`, `findOneAnd…`, `updateMany`, `bulkWrite`, `insertOne`, `insertMany`, `$set`, `$unset`, `createIndex`, `dropIndex`.

One deliberately strict choice: guard 5's totals check means the script refuses to run if the category collections hold anything besides Electronics and planned Appliance documents. If you have added another category on purpose, tell me and I will relax that one check.

## Expected output

**Dry run on the current database (Electronics only)**

```
Phase 22 Appliance category seed — mode: DRY RUN (read-only)
Plan: 1 category, 7 subcategories, 31 sub-subcategories (39 nodes).
Index check categories: unique slug index present        (and the same for the other two)
Electronics before: 1 / 7 / 35 (expected 1 / 7 / 35)
Totals before: 1 categories / 7 subcategories / 35 sub-subcategories
Projected totals after apply: 2 / 14 / 66 (expected 2 / 14 / 66)
Preflight: already present = 0, would insert = 39, conflicts = 0
DRY RUN complete. Nothing was written.
To apply: run   PHASE22_SEED_APPLY = true   then paste this file again.
```

**Apply**

```
Phase 22 Appliance category seed — mode: APPLY (writes enabled)
… same plan / baseline / preflight lines …
Write results:
  categories: inserted 1, already existed 0, modified 0
  subcategories: inserted 7, already existed 0, modified 0
  subsubcategories: inserted 31, already existed 0, modified 0
  total inserted: 39
Verification: Appliance = 1 / 7 / 31 (expected 1 / 7 / 31)
Verification: Electronics = 1 / 7 / 35 (expected 1 / 7 / 35)
Verification: totals = 2 / 14 / 66 (expected 2 / 14 / 66)
Verification: pre-existing category documents unchanged = yes
Untouched collections (counts, unchanged unless flagged): products …, orders …, payments …
VERIFICATION PASSED: Appliance 1 / 7 / 31, Electronics 1 / 7 / 35, totals 2 / 14 / 66.
Reference ids: …
APPLY complete.
PHASE22_SEED_APPLY has been reset to false.
```

**Rerun after a successful apply**

- Dry run: `Preflight: already present = 39, would insert = 0, conflicts = 0`, then "The Appliance hierarchy is already fully present; an apply would insert nothing."
- Apply: every level shows `inserted 0`, `modified 0`; `total inserted: 0 (idempotent rerun — nothing to do)`; verification passes with the same three lines.

**Abort examples (nothing written, flag false)**

- Wrong database: `ABORT: connected to database '…', expected 'seller_dashboard'.`
- Existing "Appliances" root: `ABORT: preflight conflicts found:` followed by the root-name conflict.
- Electronics not 1 / 7 / 35: `ABORT: preflight conflicts found:` followed by the baseline conflict.

## Offline simulation results

| Case | Writes | Totals after | Flag after |
|---|---|---|---|
| Dry run, Electronics only | 0 | 1 / 7 / 35 | false |
| Apply | 39 | 2 / 14 / 66 | false |
| Dry run after apply | 0 | 2 / 14 / 66 | false |
| Apply again | 0 | 2 / 14 / 66 | false |
| Apply with an "Appliances" root present | 0 | unchanged | false |
| Apply with a lower-case "appliance" root on another slug | 0 | unchanged | false |
| Apply on the wrong database | 0 | unchanged | false |
| Apply with Electronics at 1 / 7 / 34 | 0 | unchanged | false |
| Apply with an unrelated extra root | 0 | unchanged | false |

In every case the stand-in recorded no call other than reads and the single upsert form.

## How to run (when you authorize it)

1. Compass → `seller_dashboard` → Open MongoDB shell.
2. Paste the whole file. Check the dry-run output matches the block above.
3. Type `PHASE22_SEED_APPLY = true`, press Enter, paste the whole file again.
4. Optionally paste once more to see the zero-insert rerun.
