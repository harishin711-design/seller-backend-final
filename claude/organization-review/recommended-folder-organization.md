# Recommended Folder Organization

**Status: proposal only. Nothing has been moved, renamed, deleted or created outside `claude/organization-review/`.** Every step below needs your approval first.

---

## 1. Principles

1. **Source code paths stay exactly where they are.** Every module is loaded through relative `require` paths. `app.js` requires all 31 routers, and modules require each other, for example:
   - `cart/routes/cartRoutes.js` requires `../../user/middleware/userAuthMiddleware`;
   - `dashboard/routes/dashboardRoutes.js` requires `../../bank/controllers/...` and `../../seller/controllers/...`;
   - `product/routes/productRoutes.js` requires `../../productCategoryLink/...`;
   - the travel modules require `../../shared/utils/slugify`.

   Moving any module folder breaks the backend until every `require` is rewritten. Imports, routes and URLs are therefore preserved.
2. **Organize only non-code assets:** documentation, Postman/Newman files, database scripts and editor configuration.
3. **Travel stays separate.** `travel/` is already self-contained (own routes, controllers, models, constants and utils, mounted under `/api/travel/*`). Its test assets and docs get their own area, apart from e-commerce.
4. **Git history first.** Phases 18–22 are not committed yet (see `project-structure-audit.md`, section 8). Any move done before they are committed is just a file move, not a Git rename, and their history starts from wherever they end up. Commit first, then reorganize with `git mv`.
5. **Security rules move with the files.** `.gitignore` only protects `claude/newman/*.postman_environment.json` and `claude/newman/*report.json`, which covers the top level of `claude/newman/` only. An environment or report moved into a subfolder would no longer be ignored and could be committed with the seller password or tokens in it.

---

## 2. Target structure

```
seller-backend-final/
│
├── app.js, package.json, package-lock.json, .env, .env.example, .gitignore      (unchanged)
├── config/  shared/  uploads/  node_modules/                                     (unchanged)
│
├── ── E-COMMERCE APPLICATION CODE (unchanged paths) ─────────────────────────────
│   seller/  user/  category/  subcategory/  subsubcategory/  product/
│   productCategoryLink/  specification/  business/  kyc/  bank/  payment/
│   dashboard/  order/  cart/  address/  checkout/  refund/  recentlyViewed/
│   advertisement/
│
├── ── TRAVEL APPLICATION CODE (unchanged paths) ─────────────────────────────────
│   travel/  (constants/ controllers/ models/ routes/ utils/)
│
├── docs/                                   NEW (step B) – human guides
│   ├── README.md                           index of all docs
│   └── legacy-guides/                      the 7 root *.md guides (git mv)
│
└── claude/                                 Claude's working area, reorganized (step C)
    ├── organization-review/                ← created by this audit (6 docs)
    ├── ecommerce/
    │   ├── phase21-electronics/            plans, audits, change diffs
    │   ├── phase22-appliance/              ← all Phase 22 docs in one place
    │   │   ├── phase22-appliance-preimplementation-audit.md
    │   │   ├── phase22-appliance-category-seed-review.md
    │   │   ├── phase22-stage2-preparation.md
    │   │   ├── phase22-stage3-preparation.md
    │   │   ├── phase22-stage3-changes.diff
    │   │   ├── phase22-final-e2e-audit.md
    │   │   └── phase22-final-e2e-preparation.md
    │   └── shared/                         user-model-kyc-upload-technical-documentation.md
    ├── travel/
    │   ├── audits/  implementation/  diffs/
    ├── db-scripts/
    │   ├── ecommerce/                      phase21/22 seeds, smartwatches inspection
    │   ├── travel/                         travel-stage*-fixture.js, dry-run, apply
    │   └── DANGER-do-not-run/              phase21-controlled-reset-script.js (+ copy note for CATEGORY_SEED_SCRIPT.js)
    ├── newman/                             KEEP FLAT – do not move (see section 4)
    └── test-reports/                       unchanged
```

**Phase 22 at a glance (after step C):**

- Docs: `claude/ecommerce/phase22-appliance/`
- Manual test checklist: `claude/organization-review/phase22-manual-testing-checklist.md`
- Collections: `claude/newman/phase22-*.postman_collection.json`, which stay where they are

---

## 3. Steps, in order of safety

| Step | What | Risk | Needs |
|---|---|---|---|
| A (now, done) | These six review documents | None | — |
| A2 | VS Code workspace settings (section 5). Hides noise, marks dangerous scripts read-only, adds quick-access roots for E-commerce, Travel and Testing. | None; editor only | Approval to create `.vscode/settings.json` and/or `seller-backend.code-workspace` |
| B | Commit the current working state on its own branch (section 6), then `git mv` the 7 root guides into `docs/legacy-guides/` | Low | Your commit. Links inside the guides are relative to the root; check them. |
| C | Move `claude/*.md`, `*.diff` and `*.js` into `claude/ecommerce/`, `claude/travel/` and `claude/db-scripts/` | Low. Earlier docs mention old paths such as `claude/travel-stage3-hotel-fixture.js`, so add a path-map table to `claude/README.md`. | Approval |
| D | `Claude outputs/` cleanup. Move the 1 unique file to `claude/ecommerce/shared/`, then delete or archive the 18 identical copies. | Low | Approval (deletion) |
| E | Remove the 9 empty `{models,controllers,routes}` folders | None (empty) | Approval (deletion) |
| F | Move application code into `src/ecommerce/…` and `src/travel/…` | **High**: about 31 `require` paths in `app.js`, plus cross-module requires, plus scripts | **Not recommended** |

---

## 4. Why `claude/newman/` stays flat

- Every preparation document and every Newman command you already use refers to `claude/newman/<file>`.
- `.gitignore` protects environments and reports only at the top level of `claude/newman/`.
- Moving the files gains nothing that naming does not already give. The names already group them: `phase20-*`, `phase21-*`, `phase22-*`, `travel-*`.

If you ever want subfolders, first change `.gitignore` to:

```
claude/newman/**/*.postman_environment.json
claude/newman/**/*report.json
```

Then confirm that `git status` lists no environment or report file, and only then move anything.

---

## 5. VS Code workspace (proposal; not created)

Proposed `.vscode/settings.json`, editor-only (it does not affect the backend):

```json
{
  "search.exclude": {
    "node_modules": true,
    "uploads": true,
    "claude/newman/*report.json": true,
    "claude/test-reports": true,
    "Claude outputs": true
  },
  "files.readonlyInclude": {
    "CATEGORY_SEED_SCRIPT.js": true,
    "claude/phase21-controlled-reset-script.js": true,
    "claude/*-fixture*.js": true,
    "claude/newman/*.postman_collection.json": true
  },
  "explorer.fileNesting.enabled": true,
  "explorer.fileNesting.patterns": {
    "*.postman_collection.json": "${capture}.postman_environment.json"
  }
}
```

Do **not** try to hide the 9 empty `{models,controllers,routes}` folders with `files.exclude`. VS Code reads `{a,b}` as "a or b", so that pattern would hide every real `models/`, `controllers/` and `routes/` folder. Remove the empty folders in step E instead.

**Note on `explorer.fileNesting.patterns`:** the collection and environment names in this repository do not share the same prefix. For example, `phase22-final-e2e-collection` pairs with `phase22-final-e2e`, so nesting would only work after a rename. Leave this pattern out unless you approve renames.

Proposed `seller-backend.code-workspace` (a multi-root view of the same folder; nothing moves):

```json
{
  "folders": [
    { "name": "Backend (all)", "path": "." },
    { "name": "Travel module", "path": "travel" },
    { "name": "API testing (Newman/Postman)", "path": "claude/newman" },
    { "name": "Review docs", "path": "claude/organization-review" }
  ],
  "settings": {}
}
```

---

## 6. Before any structural change (Git)

Read-only facts are in `project-structure-audit.md`, section 8. These are actions for you to decide on. Claude will not run them.

1. **Close the unfinished `git add -p`.** On 2026-10-12 an editor was left open on a hunk of `app.js` (`.git/addp-hunk-edit.diff` and its `.swp` swap file). Check every terminal and VS Code window for it, and close it without saving if you are unsure.
2. **Do not commit only the travel files plus `app.js`.** The staged `app.js` hunk requires `refund/routes/customerReturnRoutes`, `recentlyViewed/...` and `advertisement/...`, which are not in the index. A commit made from the current index would not start.
3. **Recommended: one complete snapshot commit first.** Then make any travel-only or phase-specific branches from it. Review `git status` before staging; it should show no `*.postman_environment.json`, `*report.json`, `.env` or `uploads/` file.
4. Only after that, do steps B–E with `git mv` so history follows the files.
