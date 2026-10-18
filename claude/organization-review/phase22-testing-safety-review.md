# Phase 22 Testing Safety Review

**Scope:** how to continue testing Phase 22 manually in Postman without damaging existing data, given that the last Newman run stopped at **B02 RERUN GUARD** because `Phase 22 E2E Washing Machine` already exists.

**Status:** analysis only. Nothing was executed. The existing product was not touched. I did not open `claude/newman/phase22-final-e2e-report.json` (a Newman report, 2026-10-07 02:41 IST, 0.96 MB): reports contain tokens and customer data.

---

## 1. What the stopped run did and did not do

A run that stops at B02 has sent only these 9 requests:

| Request | Database effect |
|---|---|
| A01 seller login | None |
| A02 request OTP | Writes `otp` and `otpExpiry` on the customer |
| A03 verify OTP | Clears `otp` and `otpExpiry` |
| A04–A07 discovery | None (read-only) |
| B01 cart precondition | None (read-only) |
| B02 rerun guard | None (read-only); the test failed and `H.stop()` with `--bail` ended the run |

So **the stopped run changed no product, cart, order, payment, category or advertisement.** The guard worked as designed: it never deletes, renames or modifies anything.

---

## 2. Find out which state the existing product is in (read-only)

The product was created by an earlier run of C01. That run either finished, or stopped part-way. You can tell which using only read-only requests from the checklist's *Session plan A*:

| Look at | Where |
|---|---|
| The product's `stock`, `viewCount`, `status` | B02 response body: find `"name": "Phase 22 E2E Washing Machine"` |
| Active cart items | B01 response: `data.items`, `data.summary.activeItemCount` |
| An order containing the product | B04 response: look for an order whose `items[].productName` is `Phase 22 E2E Washing Machine` |

| stock | Order with the product | Cart | State | Meaning |
|---|---|---|---|---|
| **3** | Yes (pending, COD, qty 2, 72000) | empty | **Complete** | An earlier run completed every step. Phase 22's end-to-end flow has already been exercised. Only reading and demonstrating remain. |
| 5 | No | empty | Stopped after C01 or D04 | Product only; no cart or order |
| 5 | No | 1 active item (qty 1 or 2) | Stopped in the cart stage | Product plus a cart item. B01 will also fail. |
| 3 | No | — | Inconsistent | Stock changed without this suite's order. Investigate before any further step. |
| other | any | any | Changed after the run | Manual edits or other orders. Investigate. |

Write the observed state into the checklist's sign-off table.

---

## 3. Safe ways to continue

| Option | What you do | Changes data? | Needs approval? | Recommended |
|---|---|---|---|---|
| **1. Read-only demonstration** | Checklist *Session plan A*: logins, discovery, B01, B02 (shows the guard firing), B03–B06 (shows the create gate staying closed). Stop before C01. | Only the OTP fields during login | No | **Yes**, for the mentor demo |
| **2. Read-only verification of the existing product and order** | Checklist *Session plan A, step 9*: put the existing product id and order id into `e2eProductId` / `e2eOrderId` (Current value), then send D01–D03 and G01, G02, G04–G06 | No (leave D04 out; each D04 send adds a view) | No | Yes, if the state is **Complete** |
| 3. Continuation from the cart step | Only if the state is *Stopped after C01/D04* or *in the cart stage*. A small separate continuation collection that reuses the existing product: cart → checkout → read-only checks, with assertions adapted to today's baselines. | **Yes** (cart, order, payment, stock) | **Yes**: I would prepare it, you approve and run it | Only if you need a completed order |
| 4. A second fresh end-to-end run | A separate copy of the suite with a **different product name**, guard and leaf checks adapted, because the Washing machine leaf is no longer empty | **Yes** (a second product, order and payment) | **Yes** | Only if the mentor asks to watch create → checkout live |

### Not safe, so do not do these

- Deleting, renaming or editing `Phase 22 E2E Washing Machine` to get past B02.
- Editing the existing collection to remove or weaken B02, B01 or B03, or the gates.
- Using **Run collection** (Collection Runner) or Newman on the final E2E collection again.
- Clearing the customer cart (`DELETE /api/user/cart`) or removing cart items without approval.
- Running the Phase 22 Stage 2 or Stage 3 suites again. They create fixtures and have their own guards.
- Running any reset, seed or cleanup asset:
  - `CATEGORY_SEED_SCRIPT.js` (destructive)
  - `claude/phase21-controlled-reset-script.js`
  - `claude/newman/phase20-run3-cleanup.postman_collection.json` (DELETE)
  - any fixture script

---

## 4. Hazards of sending requests by hand in Postman

| Hazard | Why it matters | Mitigation |
|---|---|---|
| A01 pre-request script | Blanks all 23 runtime variables, including ids you typed in yourself | Send A01 only at the start of a session |
| Collection Runner | Sends every request, including C01, E01, E02 and F01 | Use **Send** one request at a time |
| Gates when sending manually | `setNextRequest(null)` has no effect on a single **Send**. `pm.execution.skipRequest()` may or may not skip depending on your Postman version. | Treat the ⚠ CHANGES DATA marks in the checklist as hard stops |
| Double-clicking **Send** on C01, E01 or F01 | Each send is another create, add or order | Not part of plan A; avoid entirely |
| OTP expiry | 10 minutes (`OTP_EXPIRES_MINUTES`, default 10) | Send A03 right after A02; repeat A02 if A03 returns 400 |
| D04 authentication | With a customer token, `/api/products/view/:id` also writes a Recently Viewed entry; every send adds +1 `viewCount` | Keep **No Auth** on D04 and leave it out of plan A |
| Checkout scope | `POST /api/user/checkout` orders **every** active cart item | B01 must show an empty cart before any checkout plan |
| Backend version | D04's `specifications: null` check is the first test that proves the Stage 3 backend is running | Start the backend fresh; check that exactly one process is on port 5000 |
| Exact-count assertions | Many checks (`exactly one row`, `baseline + 1`, `viewCount exactly 1`) are written for one fresh run | On today's data, record them as observed rather than as defects (checklist, step 9) |

---

## 5. Credentials and sensitive files

- `phase22-final-e2e.postman_environment.json` holds the seller password and the customer identifier in plain text. Both are typed `secret`. The file is gitignored.
- When importing into Postman, keep these values in **Current value** only. The *Initial value* is synced to your Postman account.
- Do not screenshot the environment editor or the A01 / A03 responses (they contain JWTs). The A02 response contains the OTP.
- Newman reports (`claude/newman/*report.json`) contain tokens, OTPs and the customer's name and address. Keep them private and do not share them.

---

## 6. Workspace and Git risks found during the audit (not changed)

| Risk | Detail | Suggested action (yours) |
|---|---|---|
| Phases 18–22 not in Git history | The last commit is Phase 17. Advertisements, recently viewed, returns, category links and the Phase 21/22 product changes exist only in the working folder. | Make a full snapshot commit before any restructure or risky test |
| Interrupted `git add -p` | `.git/addp-hunk-edit.diff` plus its `.swp` (2026-10-12 16:32 IST) show an open or crashed hunk editor for `app.js` | Close that editor. Review `git status` before committing anything. |
| Staged `app.js` hunk needs untracked modules | The hunk adds `require` lines for `customerReturnRoutes`, `recentlyViewed` and `advertisement`, which are not in the index | Do not commit a travel-only snapshot with that `app.js` hunk |
| `.gitignore` covers only the top level of `claude/newman/` | Environments or reports moved into subfolders would not be ignored | Keep `claude/newman/` flat, or update `.gitignore` first |
| Duplicate collections | `Claude outputs/` has identical copies of 4 collections | Import only from `claude/newman/` |

---

## 7. Recommended next steps (in order)

1. Start the backend yourself and confirm that exactly one process is on port 5000.
2. In Postman, import the Phase 22 final E2E collection and environment from `claude/newman/`. Move the secrets to *Current value*.
3. Follow `phase22-manual-testing-checklist.md`, *Session plan A*, steps 1–8. Record results; B02 and B03 failing is expected.
4. Decide the product's state from the B02, B01 and B04 responses (section 2).
5. If the state is **Complete**, do plan A step 9 (read-only verification) for the demo.
6. If the state is partial, or the mentor needs a live create → checkout run, ask me to prepare option 3 or 4 as a **separate** collection. Nothing will be changed until you approve.
