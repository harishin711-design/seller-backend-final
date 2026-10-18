# Postman Organization Plan: E-commerce and Travel APIs

**Project:** `D:\e-com\seller-backend-final`
**Audience:** development, regression testing, and the presentation to Boopalan (senior developer)
**Status:** **plan only.** No Postman file was moved, renamed, edited, imported or run. No Newman run, API request or database change was made. Environment files were read for **variable names only**; no value appears in this document.
**Inspected on:** 2026-10-18

---

## 1. Current Postman inventory

### 1.1 Totals

| Item | Count | Location |
|---|---|---|
| Postman collections | **26** | `claude/newman/*.postman_collection.json` |
| Postman environments | **25** | `claude/newman/*.postman_environment.json` (gitignored) |
| Duplicate collection copies | 4 (byte-identical) | `Claude outputs/` |
| Newman JSON reports | 17 + 2 | `claude/newman/*report.json`, `claude/test-reports/` (gitignored) |
| Requests across the 26 collections | 1,552 | 590 e-commerce + 481 in the travel stage suites + 481 in the consolidated travel suite, which repeats the stage suites (1,071 distinct) |

The original hand-built Postman collection, **"My Collection"**, lives in your Postman account, not on disk. The Phase 20 run collections were copied from it, so treat it as the source of the manual requests.

### 1.2 E-commerce collections (15)

| Group | Collection file | Requests | Type | Changes MongoDB? | Rerun |
|---|---|---|---|---|---|
| Phase 20: Advertisements | `phase20-newman-ready-subset` | 9 | Negative / validation | No (rejections only) | Safe |
| | `phase20-newman-run2-collection` | 30 | Ad lifecycle | **Yes:** creates, pauses, resumes and removes an ad; may create a demo product | Needs review |
| | `phase20-newman-run3-collection` | 14 | Hierarchy mismatch | **Yes:** may create products | Needs review |
| | `phase20-newman-run3b-collection` | 7 | Corrected mismatch tests | Rejections expected | Needs review |
| | `phase20-run3-cleanup` | 2 | Cleanup | **Yes: DELETE of one specific old ad** | **Never** |
| Phase 21: Electronics | `phase21-stage1-collection` | 49 | Stage regression | **Yes:** 4 fixture products + 1 ad | Creates fixtures; not repeatable |
| | `phase21-stage2-collection` | 40 | Stage regression | **Yes:** 4 ads | Needs Stage 1 fixtures |
| | `phase21-stage3-collection` | 60 | Stage regression | **Yes:** links; temporary product created and deleted | Needs Stage 1–2 fixtures |
| | `phase21-stage4-collection` | 59 | Stage regression | **Yes:** ads and links; temporary product | Needs Stage 1–3 fixtures |
| | `phase21-stage5-collection` | 42 | Browse regression | No (read-only after login) | Repeatable |
| | `phase21-stage6-collection` | 63 | Filter regression | No (read-only after login) | Repeatable |
| | `phase21-e2e-commerce-collection` | 30 | **End-to-end** | **Yes:** product, order, pending payment | **Once only (rerun guard)** |
| Phase 22: Appliance | `phase22-stage2-collection` | 124 | Stage regression | **Yes:** 5 products, 2 links, 3 ads | **Once only (guard G01)** |
| | `phase22-stage3-collection` | 30 | Specifications | **Yes:** 1 specification; view counts | **Once only (guard S04)** |
| | `phase22-final-e2e-collection` | 31 | **End-to-end** | **Yes:** product, cart, order, payment, stock | **Once only (guard B02, already triggered)** |

### 1.3 Travel collections (11)

| Collection file | Requests | Type | Changes MongoDB? | Rerun |
|---|---|---|---|---|
| `travel-stage1-collection` | 61 | Stage regression (taxonomy, landing feed) | No | Repeatable |
| `travel-stage2-collection` | 93 | Flights | No | Repeatable |
| `travel-stage3-collection` | 57 | Hotels | No | Repeatable |
| `travel-stage4-collection` | 51 | Holiday packages | No | Repeatable |
| `travel-stage5-collection` | 47 | Buses | No | Repeatable |
| `travel-stage6-collection` | 44 | Trains | No | Repeatable |
| `travel-stage7-collection` | 43 | Car rentals | No | Repeatable |
| `travel-stage8-collection` | 23 | Activities (static) | No | Repeatable |
| `travel-stage9-collection` | 21 | Visa (static) | No | Repeatable |
| `travel-stage10-collection` | 41 | Insurance | No | Repeatable |
| `travel-consolidated-collection` | 481 | **Full regression, Stages 1–10** | No | Repeatable |

**Travel write probes:** the travel suites send a few POST, PUT and DELETE requests on purpose, to prove those routes return 404.

**Expiry:** the travel suites pass only **until 2027-12-15 (Asia/Kolkata)**, because the fixture dates are fixed.

### 1.4 Environments (25)

| Group | Files |
|---|---|
| Phase 20 | `phase20-newman`, `phase20-newman-run2`, `phase20-newman-run3`, `phase20-newman-run3b` |
| Phase 21 | `phase21-stage1` … `phase21-stage6`, `phase21-e2e-commerce` |
| Phase 22 | `phase22-stage2`, `phase22-stage3`, `phase22-final-e2e` |
| Travel | `travel-stage1` … `travel-stage10`, `travel-consolidated` |

**Contents at rest:**

- Every environment holds `sellerLoginEmail` and `sellerLoginPassword` in plain text. The password is typed `secret`.
- `phase21-e2e-commerce` and `phase22-final-e2e` also hold `customerIdentifier`.
- All runtime variables (tokens, ids, baselines) are blank at rest; the suites fill them during a run.

### 1.5 Shared variables and conventions

| Variable | Where | Role |
|---|---|---|
| `sellerLoginEmail`, `sellerLoginPassword` | All 25 environments | Seller login input (secret) |
| `token` | All environments | Seller JWT, set by the first login request |
| `customerIdentifier` | E2E environments | Customer OTP-login identifier (secret, personal data) |
| `userToken`, `customerOtp` | E2E environments (and Phase 20 placeholders) | Customer JWT and OTP (runtime, secret) |
| Ids such as `applianceId`, `electronicsId`, `washingLeafId`, `iphoneProductId`… | Per suite | Discovered at run time; never hard-coded |
| Baselines such as `baselineFingerprints`, `baseProducts`, `baseOverview`… | Per suite | Before/after "untouched" proofs |
| Gate variables (`g…`) | Phase 22 and E2E suites | Set only when every earlier guard passed |
| `helpers` (collection variable) | Phase 22 and Travel suites | Shared test-script code loaded with `eval(...)` |

**Base URL:** every collection hard-codes `http://localhost:5000`; there is no `{{baseUrl}}` variable.

### 1.6 Tests that need specific database records

| Collection(s) | Needs |
|---|---|
| Phase 20 runs | The Phase 20 seller account; the `Fashion → Men` category chain; an existing demo product; the image file `uploads/advertisements/6a4b3fde790cd7b29af7d026-1790161015456-783722755.png` |
| Phase 21 Stages 2–6 | The Electronics category seed, plus the Stage 1 fixture products (iPhone, watch, laptop, camera) and the links and ads from earlier stages |
| Phase 21 E2E | Electronics tree; a customer with a saved address and an empty cart; no earlier E2E product |
| Phase 22 Stage 2 | The Appliance category seed; the Phase 21 watch fixture; no earlier Stage 2 fixtures |
| Phase 22 Stage 3 | The Phase 22 Stage 2 Air Fryer and Fridge fixtures; the Stage 3 backend running |
| Phase 22 Final E2E | The Appliance tree; a customer with an address and an empty cart; **no product named "Phase 22 E2E Washing Machine"** |
| Travel Stage *N* | That stage's travel fixture applied; the backend restarted |
| Travel consolidated | All eight travel fixtures (Stages 1, 2, 3, 4, 5, 6, 7, 10) |

**File uploads:** 8 collections upload the same image, referenced by a path relative to the repository root:

- `phase20-newman-ready-subset`, `phase20-newman-run2-collection`, `phase20-newman-run3-collection`, `phase20-newman-run3b-collection`;
- `phase21-stage1-collection`, `phase21-stage2-collection`, `phase21-stage4-collection`;
- `phase22-stage2-collection`.

In the Postman app, set **Settings → General → Working directory** to the repository root, or the file will not be found.

---

## 2. Proposed workspace: **E-commerce Backend APIs**

Postman cannot nest collections, so each top-level item below is **a collection** and each indented item is **a folder inside it**.

```
WORKSPACE: E-commerce Backend APIs
│
├── 📘 EC-REF  E-commerce API Reference           ← NEW (future), manual development and demo
│     ├── 01 Seller Authentication          register, login, forgot/verify/reset password
│     ├── 02 Customer Authentication        request / verify / resend OTP, profile
│     ├── 03 Seller Profile & Onboarding    profile, business info, KYC, bank details
│     ├── 04 Categories                     categories, subcategories, sub-subcategories (read and write)
│     ├── 05 Products & Inventory           create, list, read, update, delete, images, search, browse
│     ├── 06 Category Links & Specifications
│     ├── 07 Seller Dashboard               overview, inventory, statistics, sales report, settings
│     ├── 08 Advertisements
│     ├── 09 Cart & Address
│     ├── 10 Checkout & Orders              customer and seller views
│     ├── 11 Returns, Exchanges & Refunds
│     └── 12 Buyer Landing                  product view, recently viewed
│
├── 🧪 EC-REG  Regression (historical phase suites, imported unchanged)
│     ├── EC-20 Phase 20 – Advertisements – READY subset
│     ├── EC-20 Phase 20 – Advertisements – Run 2 / Run 3 / Run 3B
│     ├── EC-21 Phase 21 – Electronics – Stage 1 … Stage 6
│     ├── EC-22 Phase 22 – Appliance – Stage 2
│     └── EC-22 Phase 22 – Appliance – Stage 3
│
├── 🔁 EC-E2E  End-to-end (single-use, guarded)
│     ├── EC-21 Phase 21 – E2E Commerce (Electronics)
│     └── EC-22 Phase 22 – Final E2E (Appliance)
│
└── 🗄 EC-ARCHIVE  Do not run
      └── EC-20 Phase 20 – Run 3 Cleanup (DELETE)   ← optional; better not imported at all
```

**Why this structure:**

- **Reference** is where day-to-day development and the demo happen. It is built once, by hand, with `{{baseUrl}}` and blank tokens. Its folders follow the backend modules in `app.js`. It holds **only one clean request per endpoint**, so it does not duplicate the guarded phase suites; their requests stay in place.
- **Regression** keeps every phase suite exactly as validated, as historical testing assets.
- **End-to-end** is separated because those suites change data and are single-use.
- **Archive** keeps dangerous assets away from accidental runs.

**Which existing requests cover which Reference folder today** (use these until the Reference collection is built):

| Reference folder | Existing coverage |
|---|---|
| 01 Seller Authentication | Seller login: first request of every suite. Register and password-reset steps: `POSTMAN_TEST_GUIDE.md` only. |
| 02 Customer Authentication | Phase 21 E2E folder 0; Phase 22 Final E2E A02–A03 |
| 03 Seller Profile & Onboarding | **No collection yet**: `COMPLETE_SETUP_AND_TEST_GUIDE.md` only |
| 04 Categories | Read-only: Phase 22 Final E2E A05–A07, Phase 22 Stage 2 folder 0. Write requests: `CATEGORY_*_TEST_GUIDE.md` only. |
| 05 Products & Inventory | Phase 21 Stages 1, 3, 5, 6; Phase 22 Stage 2 |
| 06 Category Links & Specifications | Phase 21 Stages 3–4; Phase 22 Stages 2–3 |
| 07 Seller Dashboard | Phase 21 Stage 1 folder 3; Final E2E B05, B06, G05–G07 |
| 08 Advertisements | Phase 20 runs; Phase 21 Stages 2 and 4; Phase 22 Stage 2 folder 7 |
| 09 Cart & Address | Phase 21 E2E folder 5; Phase 22 Final E2E E01–E03, A04 |
| 10 Checkout & Orders | Phase 21 E2E folders 6–7; Phase 22 Final E2E F01–G06 |
| 11 Returns & Refunds | **No collection yet** (Phase 18 docs and fixture script only) |
| 12 Buyer Landing | Final E2E D04 (product view); recently viewed: **no collection yet** |

---

## 3. Proposed workspace: **Travel Backend APIs**

```
WORKSPACE: Travel Backend APIs
│
├── 📘 TR-REF  Travel API Reference                ← NEW (future), one request per endpoint, all GET
│     ├── 01 Taxonomy & Landing      /api/travel/taxonomy, /listings, /listings/:id
│     ├── 02 Flights                 options, search, cheapest, :id
│     ├── 03 Hotels                  options, search, trending, :id
│     ├── 04 Holiday Packages        options, search, trending, :id
│     ├── 05 Buses                   options, search, routes, :id
│     ├── 06 Trains                  options, search, :id
│     ├── 07 Car Rentals             options, search, :id
│     ├── 08 Activities              categories, categories/:key
│     ├── 09 Visa                    services, services/:key
│     └── 10 Insurance               options, search, :id
│
├── 🧪 TR-REG  Stage regression (imported unchanged)
│     ├── TR-01 Travel Stage 1 – Foundation & Landing
│     ├── TR-02 Travel Stage 2 – Flights
│     ├── …
│     └── TR-10 Travel Stage 10 – Insurance
│
└── 🔁 TR-ALL  Consolidated regression
      └── TR-ALL Travel Stages 1–10 – Consolidated (481 requests)
```

**Why this structure:**

- Travel needs no login for its own endpoints; the suites log in only to prove that e-commerce data did not change.
- The Reference collection would need **no environment secrets at all**, only `{{baseUrl}}`.
- The stage suites are for focused checks. The consolidated suite is the one-click full regression.

---

## 4. Collection naming conventions

| Rule | Example |
|---|---|
| Prefix by area and purpose | `EC-REF`, `EC-REG`, `EC-E2E`, `TR-REF`, `TR-REG`, `TR-ALL` |
| Phase or stage number, two digits | `EC-21 Phase 21 – Electronics – Stage 3`, `TR-05 Travel Stage 5 – Buses` |
| Request names start with a short ID and a verb | `A01 Seller login`, `C01 CREATE product`, `G04 Seller reads the order` |
| Mark mutating requests in the name | `CREATE`, `UPDATE`, `DELETE`, `CHECKOUT` in capitals |
| Mark single-use suites in the description | "MUTATES DATA · run once · rerun guard Bxx" |
| Environment names mirror collections | `EC-22 Final E2E (local)`, `TR-ALL Consolidated (local)` |

**Files on disk keep their current names.** Renaming happens only inside Postman after import, so documented Newman commands and `.gitignore` rules keep working.

---

## 5. Environment variable organization

| Environment (future) | For | Variables | Secrets |
|---|---|---|---|
| `EC Local – Reference` | EC-REF manual work | `baseUrl`, `sellerLoginEmail`, `sellerLoginPassword`, `customerIdentifier`, `token`, `userToken`, `customerOtp`, plus working ids (`productId`, `orderId`, `cartItemId`, `addressId`…) | password, identifier, tokens, OTP |
| `TR Local – Reference` | TR-REF | `baseUrl` (+ optional `flightId`, `hotelId`…) | None |
| Existing per-suite environments | EC-REG, EC-E2E, TR-REG, TR-ALL | Unchanged: import one per collection | As today |

**Rules:**

1. `baseUrl` = `http://localhost:5000` in the new Reference environments only. Existing suites keep their hard-coded URLs.
2. **Secrets go in *Current value* only.** Leave *Initial value* blank: initial values sync to your Postman account, current values stay on your machine.
3. Mark `sellerLoginPassword`, `customerIdentifier`, `token`, `userToken` and `customerOtp` as type **secret**.
4. Never use one environment for two suites. The variable names overlap (`token`, `applianceId`, baselines) and a stale value can make a guard pass or fail wrongly.
5. Do not use Postman **Globals** for any of these values.
6. Keep `.postman_environment.json` files out of Git. They are already ignored at the top level of `claude/newman/`.

---

## 6. Authentication and token handling

| Actor | How to get a token | Used as |
|---|---|---|
| Seller | `POST /api/seller/login` with email and password; the test script saves `token` | `Authorization: Bearer {{token}}` on seller routes |
| Customer | `POST /api/user/login/request-otp` → the response returns the OTP (development API) → `POST /api/user/login/verify-otp`; the test script saves `userToken` | `Authorization: Bearer {{userToken}}` on `/api/user/...` routes |
| Guest | None | Public routes, and `GET /api/products/view/:id` with **No Auth** |
| Travel | None | All `/api/travel/...` routes |

**Recommendations for the Reference collections:**

- **Collection-level auth** `Bearer {{token}}` on the seller folders, and `Bearer {{userToken}}` on the customer folders. Login requests and public requests are set explicitly to **No Auth**.
- **Login requests save tokens automatically** with one test line each, for example `pm.environment.set('token', pm.response.json().token)`. No copying or pasting of tokens.
- **Seller and customer tokens are not interchangeable.** Each JWT carries a `type` claim, so a customer token on a seller route returns **401 "Not authorized as a seller"**, and the reverse returns "Not authorized as a user". This is a good negative test to demonstrate.
- **Token lifetime:** tokens expire after `JWT_EXPIRES_IN` (default 7 days). A 401 "token failed or expired" means log in again.
- **OTP:** expires after 10 minutes (`OTP_EXPIRES_MINUTES`, default 10).
- **Never put real tokens in screenshots, docs, exported environments or commits.**

---

## 7. Safe manual testing workflow

1. **Start clean:** start the backend yourself (`npm run dev`) and confirm exactly one process is listening on port 5000.
2. **Pick the right collection type:**

   | Type | Use for |
   |---|---|
   | Reference | Development and demos (read and write, one request at a time) |
   | Regression | Re-verifying a phase |
   | E2E | Only with a written plan |

3. **Select the matching environment.** One suite, one environment.
4. **Read-only first:** send logins and GET requests, and check the response and the Tests tab.
5. **Before any mutating request** (POST, PUT, PATCH, DELETE, checkout), check:
   - which collection the request changes;
   - whether it is reversible;
   - whether a guard depends on it.
6. **Send requests one at a time** with **Send**. Use the Collection Runner only for read-only suites (Phase 21 Stage 5/6, Travel), or for suites whose preparation document you have followed.
7. **Do not resend a suite's first login request in the middle of a run.** In Phase 22 and the E2E suites it clears every runtime variable.
8. **Record results:**
   - Phase 22: `claude/organization-review/phase22-manual-testing-checklist.md`;
   - other suites: the Postman Runner summary.
9. **Newman** (outside this plan): only with `--bail`, never with `--export-environment`. Keep the JSON reports private (they contain tokens and OTPs).

---

## 8. Tests that should not be rerun without preparation

| Collection | Why | What preparation means |
|---|---|---|
| `phase22-final-e2e-collection` | Single-use. B02 already blocks it because "Phase 22 E2E Washing Machine" exists. A rerun would create a second product and order. | Use read-only demo plan A from `claude/organization-review/phase22-testing-safety-review.md`. A fresh run needs a separately approved variant (new product name). |
| `phase21-e2e-commerce-collection` | Single-use; creates a product, order and payment; rerun guard | Same approach: read-only verification, or an approved new variant |
| `phase22-stage2-collection` | Creates 5 Appliance fixtures, 2 links and 3 ads; G01 blocks reruns | Only after an approved reset, which is not recommended |
| `phase22-stage3-collection` | Creates a specification and changes view counts; S04 blocks reruns | Same |
| `phase21-stage1`…`stage4` | Create or delete fixtures, links and ads that later stages depend on | Only as part of an approved controlled reset and reseed (`claude/phase21-controlled-reset-and-reseed-plan.md`) |
| `phase20-newman-run2`, `run3`, `run3b` | Create or modify ads and products; depend on specific earlier data | Review the descriptions first; they are historical |
| **`phase20-run3-cleanup`** | **Deletes a specific advertisement** | **Never run. Do not import.** |
| Travel suites | Read-only, but they fail if fixtures are missing, and after 2027-12-15 | Apply fixtures first; refresh dates after expiry (separate task) |
| Database scripts (not Postman) | `CATEGORY_SEED_SCRIPT.js` (destructive), `claude/phase21-controlled-reset-script.js` | Never run as part of Postman testing |

**Safe to rerun at any time:** `phase20-newman-ready-subset` (negative tests), `phase21-stage5`, `phase21-stage6`, and all travel stage suites plus the consolidated suite, provided their fixtures are applied and the date is before 2027-12-16.

---

## 9. Duplicate collection handling

| Duplicate | Status | Handling |
|---|---|---|
| `Claude outputs/phase21-e2e-commerce-collection.postman_collection.json` | Byte-identical to the `claude/newman/` copy | Import **only** from `claude/newman/` |
| `Claude outputs/phase21-stage6-collection.postman_collection.json` | Identical | Same |
| `Claude outputs/phase22-final-e2e-collection.postman_collection.json` | Identical | Same |
| `Claude outputs/phase22-stage3-collection.postman_collection.json` | Identical | Same |
| `travel-consolidated` vs the 10 travel stage suites | Intentional merge (variables renamed per stage) | Keep both: stages for focused checks, consolidated for full regression |
| `phase20-newman-ready-subset` vs `phase20-newman-run2` | Run 2 contains the READY subset plus a lifecycle | Keep both as history; for demos, use the READY subset (non-mutating) |
| "My Collection" (Postman account) vs Phase 20 files | Phase 20 files were copied from it | Keep "My Collection" as the original manual source. Do not re-import Phase 20 files into it. |

**Rule:** no collection is merged or edited. Duplicates in `Claude outputs/` can be archived later, with approval, once the unique file in that folder (`user-model-kyc-upload-technical-documentation.md`) has been moved.

---

## 10. Step-by-step future implementation plan (each step needs approval)

| Step | Action | Changes files? | Risk |
|---|---|---|---|
| 1 | Create the two Postman workspaces, **E-commerce Backend APIs** and **Travel Backend APIs**, in the Postman app | No | None |
| 2 | Set Postman's working directory to the repository root (for the 8 suites that upload the advertisement image) | No | None |
| 3 | Import the 15 e-commerce collections and environments from `claude/newman/` into the E-commerce workspace. **Skip `phase20-run3-cleanup`.** | No (import only) | Low |
| 4 | Import the 11 travel collections and environments into the Travel workspace | No | Low |
| 5 | In each imported environment, move secrets to *Current value* only and blank *Initial value* | No | Removes a cloud-sync risk |
| 6 | Rename the imported collections and environments **inside Postman** using the section 4 prefixes | No | None |
| 7 | Build `TR-REF Travel API Reference` (32 GET requests, `{{baseUrl}}`, no secrets) | New collection | Low (read-only API) |
| 8 | Build `EC-REF E-commerce API Reference` (one request per endpoint; folders 01–12; collection-level auth; token-saving test lines) | New collection | Medium: write requests change data. Mark them clearly. |
| 9 | Add the missing coverage to EC-REF: onboarding, category write requests, address CRUD, cart remove/clear/save, returns and refunds, recently viewed | New requests | Medium |
| 10 | Export the new Reference collections into `claude/newman/` (new file names, top level only, so `.gitignore` keeps protecting environments) | New files | Low |
| 11 | Optional: archive the `Claude outputs/` duplicates | Moves or deletes | Low |
| 12 | Later: refresh the travel fixture dates before 2027-12-16 | Fixtures and tests | Separate approved task |

---

## 11. Postman presentation plan for Boopalan (about 20 minutes)

| # | Segment | Show | Message |
|---|---|---|---|
| 1 | Organization (2 min) | The two workspaces and the REF / REG / E2E / ARCHIVE grouping | Development, regression and end-to-end testing are kept apart; historical suites are preserved unchanged |
| 2 | Environments and security (2 min) | An environment with secrets as *secret* type, *Current value* only, tokens blank | No credentials in collections; tokens are set automatically and never pasted |
| 3 | Seller vs customer auth (3 min) | Seller login → seller route works; customer token on a seller route → **401 "Not authorized as a seller"** | Typed JWTs keep the two roles apart |
| 4 | E-commerce read-only walkthrough (4 min) | Phase 22 checklist *Session plan A*: Appliance → Large Appliances → Washing machine discovery, browse with filters, dashboard baseline | Real data, real assertions, nothing changed |
| 5 | Safety guards (3 min) | Phase 22 Final E2E **B02** failing on purpose (the product already exists), and the **create gate staying closed** | Single-use suites protect the database from accidental reruns |
| 6 | Travel regression (4 min) | Run `TR-02 Flights` or `TR-ALL Consolidated` in the Runner: all GET, all green | 32 read-only endpoints; strict validation (try a past date → 400 with a clear message) |
| 7 | Roadmap (2 min) | Section 10 steps 7–10 | Reference collections next, then gap coverage (onboarding, returns) |

**Before the meeting:**

- start the backend;
- select the right environments;
- confirm the travel fixtures are applied;
- open `phase22-manual-testing-checklist.md`;
- **do not** use the Runner on any EC-E2E or EC-REG suite that changes data.

---

*Prepared from the files in `claude/newman/` and `Claude outputs/` and from the existing documentation: `claude/organization-review/*`, `claude/phase22-final-e2e-preparation.md`, the travel implementation notes, and `POSTMAN_TEST_GUIDE.md`. No secret value was read into this document.*
