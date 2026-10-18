# Postman Collection Organization Plan

**Status: proposal only.** No Postman JSON file was modified, merged, renamed or duplicated. For environment files I read only the variable names. Their values (seller password, customer identifier) were not read into this document.

---

## 1. What exists today

All authoritative files are in `claude/newman/`. The four collections in `Claude outputs/` are byte-identical copies, so do not import them a second time.

| # | Collection file | Name inside Postman | Folders | Requests | Methods | Environment file | Changes data? |
|---|---|---|---|---|---|---|---|
| 1 | `phase20-newman-ready-subset` | Phase 20 — Newman READY Subset | 0 (flat) | 9 | 3 POST, 2 GET, 2 PUT, 2 DELETE | `phase20-newman` | Negative tests only |
| 2 | `phase20-newman-run2-collection` | Phase 20 — Newman Run 2 (Real Advertisement Lifecycle) | 0 | 30 | 12 POST, 8 GET, 6 PUT, 4 DELETE | `phase20-newman-run2` | **Yes** (ad create/pause/remove; may create a product) |
| 3 | `phase20-newman-run3-collection` | Phase 20 — Newman Run 3 | 0 | 14 | 6 POST, 6 GET, 1 PUT, 1 DELETE | `phase20-newman-run3` | **Yes** |
| 4 | `phase20-newman-run3b-collection` | Phase 20 — Newman Run 3B | 0 | 7 | 3 POST, 4 GET | `phase20-newman-run3b` | Rejections expected |
| 5 | `phase20-run3-cleanup` | Phase 20 — Run 3 Accidental Advertisement Cleanup | 0 | 2 | 1 POST, 1 DELETE | (a Phase 20 environment) | **Yes: DELETE. Do not run.** |
| 6 | `phase21-stage1-collection` | Phase 21 — Stage 1 (categoryLevel) | 5 | 49 | 13 POST, 9 GET, 26 PUT, 1 DELETE | `phase21-stage1` | **Yes** |
| 7 | `phase21-stage2-collection` | Phase 21 — Stage 2 (Advertisement categoryLevel) | 7 | 40 | 21 POST, 11 GET, 6 PUT, 2 DELETE | `phase21-stage2` | **Yes** |
| 8 | `phase21-stage3-collection` | Phase 21 — Stage 3 (ProductCategoryLink) | 7 | 60 | 23 POST, 17 GET, 9 PUT, 11 DELETE | `phase21-stage3` | **Yes** |
| 9 | `phase21-stage4-collection` | Phase 21 — Stage 4 (secondary-path ads) | 8 | 59 | 19 POST, 15 GET, 12 PUT, 13 DELETE | `phase21-stage4` | **Yes** |
| 10 | `phase21-stage5-collection` | Phase 21 — Stage 5 (public browse) | 7 | 42 | 1 POST, 41 GET | `phase21-stage5` | Login only |
| 11 | `phase21-stage6-collection` | Phase 21 — Stage 6 (browse filters) | 7 | 63 | 1 POST, 62 GET | `phase21-stage6` | Login only |
| 12 | `phase21-e2e-commerce-collection` | Phase 21 — E2E commerce | 8 | 30 | 6 POST, 24 GET | `phase21-e2e-commerce` | **Yes** (product, cart, order) |
| 13 | `phase22-stage2-collection` | Phase 22 — Stage 2 (Appliance reuse) | 10 | 124 | 31 POST, 82 GET, 8 PUT, 3 DELETE | `phase22-stage2` | **Yes** (Appliance fixtures, links, ads) |
| 14 | `phase22-stage3-collection` | Phase 22 — Stage 3 (public specifications) | 8 | 30 | 7 POST, 20 GET, 2 PUT, 1 DELETE | `phase22-stage3` | **Yes** (one specification) |
| 15 | `phase22-final-e2e-collection` | Phase 22 — Final Appliance commerce E2E | 7 | 31 | 6 POST, 24 GET, 1 PUT | `phase22-final-e2e` | **Yes** (product, cart, order, payment); **rerun guard** |
| 16–25 | `travel-stage1` … `travel-stage10` | Travel Stage 1 … 10 | 5–8 each | 61, 93, 57, 51, 47, 44, 43, 23, 21, 41 | mostly GET | `travel-stageN` | No (write-route probes expect 404) |
| 26 | `travel-consolidated-collection` | Travel Stages 1-10 — Consolidated regression | 10 top / 80 total | 481 | 23 POST, 438 GET, 10 PUT, 10 DELETE | `travel-consolidated` | No |

**Common traits:**

- Every collection hard-codes `http://localhost:5000`; there is no `{{baseUrl}}` variable.
- Each suite logs in as the seller in its first request.
- The Phase 21/22 E2E suites also log in as a customer by OTP.
- The Phase 22 and Travel suites keep a shared `helpers` collection variable that their test scripts load with `eval`. Every suite stores runtime state such as ids and baselines in the environment.

---

## 2. Proposed structure in the Postman app

Postman cannot nest collections inside folders. The clean equivalent is **two workspaces**, with the existing collections imported unchanged and kept as separate collections.

```
WORKSPACE: E-COMMERCE API TESTING
│
├── Reference (manual, read-mostly)         ← future, only for endpoints with NO existing request (section 4)
│
├── Phase 20 – Advertisements (archive)
│     phase20 READY subset · run 2 · run 3 · run 3B          (cleanup collection: do not import)
├── Phase 21 – Electronics
│     Stage 1 · Stage 2 · Stage 3 · Stage 4 · Stage 5 · Stage 6 · E2E commerce
├── Phase 22 – Appliance Commerce           ← for the mentor demo
│     Stage 2 · Stage 3 · Final E2E
│
└── Environments: one per collection (import the matching *.postman_environment.json)

WORKSPACE: TRAVEL API TESTING
│
├── Travel Stage 1 … Travel Stage 10        (10 collections)
├── Travel Stages 1-10 – Consolidated regression
└── Environments: travel-stage1 … travel-stage10, travel-consolidated
```

---

## 3. Where your requested module folders are covered today

This maps your proposed tree to existing requests. Use the requests where they already are; do not copy them.

| Proposed folder | Already covered by (collection → folder / request) | Gaps (no request in any collection) |
|---|---|---|
| Authentication | Seller login: first request of every suite (e.g. Phase 22 Final E2E → A01). Customer OTP: Phase 21 E2E folder 0, Phase 22 Final E2E → A02, A03. | Seller register, forgot-password, verify-otp, reset-password; customer resend-otp, profile. These exist only as manual steps in `POSTMAN_TEST_GUIDE.md`. |
| Seller Management | Dashboard overview / sales report: Phase 22 Final E2E → B05, B06, G05–G07. Dashboard product edit: Phase 21 Stage 1 → folder 3. Specifications: Phase 22 Stage 3. | `/api/profile`, `/api/onboarding/business-info`, `/kyc`, `/bank-details`, dashboard profile/business/bank/settings, change-password |
| Categories | Read-only discovery: Phase 22 Final E2E → A05–A07; Phase 22 Stage 2 → folder 0 | Category/subcategory/sub-subcategory create, update, delete (`CATEGORY_*_TEST_GUIDE.md` only) |
| Products | Phase 21 Stages 1, 3, 5, 6 (browse, search, links); Phase 22 Stage 2 (folders 2–5), Stage 3 (search, specifications); Final E2E → C01, D01–D04 | Image upload (`POST /api/products/:id/images`) |
| Inventory | Phase 21 Stage 1 → folder 3 (dashboard inventory and editProduct); Final E2E → G01, G07 (stock and stock alerts) | `/api/seller/dashboard/inventory/statistics`, product status toggle (`PUT …/product/:productId/status`) |
| Cart and Address | Phase 21 E2E → folder 5; Phase 22 Final E2E → E01–E03, A04 (address read) | Cart remove/clear/save/move; address create/update/delete/set-default |
| Checkout and Orders | Phase 21 E2E → folders 6–7; Phase 22 Final E2E → F01, F02, G02–G06 | Seller order list `GET /api/orders` |
| Returns and Refunds | — | **The whole module** (customer returns: 4 endpoints; seller refunds: 3) |
| Advertisements | Phase 20 (4 collections); Phase 21 Stages 2 and 4; Phase 22 Stage 2 → folder 7 | — |
| Phase 21 Electronics | Phase 21 Stage 1–6 + E2E (7 collections) | — |
| Phase 22 Appliance Commerce | Phase 22 Stage 2, Stage 3, Final E2E (3 collections) | — |
| Travel Stages 1–10 | Travel Stage 1–10 + Consolidated (11 collections) | — |

---

## 4. A "Reference" collection, only for the gaps (future, approval needed)

To get the module-by-module tree for demos without duplicating any request, create one new collection later, `E-COMMERCE API TESTING – Reference`. It would hold only the gap endpoints from section 3, in these folders:

- Authentication
- Seller Management
- Categories (CRUD)
- Inventory
- Cart and Address
- Returns and Refunds

It would use `{{baseUrl}}`, a separate environment with blank tokens, and no automated mutations. Nothing in it would repeat a request that already exists in a phase suite. This is not created now.

---

## 5. Collections that must stay separate

| Collection(s) | Reason |
|---|---|
| **Every Phase 21 / Phase 22 stage suite and both E2E suites** | Each one is a sequence: logins, discovery, baselines, then gated mutations. It depends on its own environment variable names, its own `helpers` collection variable, rerun guards and exact before/after counts. Merging them would collide variable names (`token`, `applianceId`, `baselineFingerprints`…), break the `eval(pm.collectionVariables.get('helpers'))` lookups, and turn single, guarded runs into one long run that changes data. |
| **Phase 22 Final E2E** in particular | It is single-use by design. B02 stops any rerun once `Phase 22 E2E Washing Machine` exists. |
| **Phase 20 collections** | Historical runs for the Phase 20 advertisement work. Keep them as an archive. `phase20-run3-cleanup` contains a DELETE aimed at a specific earlier advertisement. Do not import or run it. |
| **Travel vs e-commerce** | Different module, different data, read-only catalogue. The travel suites only read e-commerce data to prove it did not change. |
| **Travel stage suites vs Travel consolidated** | The consolidated suite is already a deliberate, validated merge (variables renamed per stage). Keep both: stage suites for focused demos, consolidated for regression. |
| **`Claude outputs/` copies** | Identical duplicates. Import only from `claude/newman/`. |

---

## 6. Environment safety when importing into Postman

- **Before importing, blank the password and the customer identifier.** Each environment file contains the seller password as plain text, typed `secret`; the Phase 21/22 E2E files also contain the customer identifier. In Postman, an environment's *initial value* is synced to your Postman account; only the *current value* stays local. After importing, put those values in *Current value* only, and leave *Initial value* blank.
- Do not share screenshots of environment screens, and do not export environments to share them.
- Tokens, OTPs and ids are blank at rest. The suites fill them at run time, and the final requests blank the tokens again.
- Newman JSON reports contain tokens, OTPs and customer details. Never import or share them.

---

## 7. Naming convention (optional, inside Postman only)

If you rename collections after import, the JSON files on disk stay unchanged. A consistent prefix keeps the sidebar ordered:

- `EC-20 …`, `EC-21 …`, `EC-22 …` for e-commerce phases;
- `TR-01 …` to `TR-10 …` for Travel, and `TR-ALL Consolidated`.
