# Phase 22 Manual Postman Testing Checklist

**Collection:** `Phase 22 - Final Appliance commerce E2E` (`claude/newman/phase22-final-e2e-collection.postman_collection.json`)
**Environment:** `Phase 22 - Final E2E (local)` (`claude/newman/phase22-final-e2e.postman_environment.json`)
**Requests:** 31 in 7 folders, listed below in their existing execution order.
**Prepared for:** a demonstration of individual API validation to the mentor, Boopalan. Fill in *Actual result* and *PASS/FAIL* while you test.

> **Read this first.** The product `Phase 22 E2E Washing Machine` already exists, so this collection cannot be replayed end to end. B02 (the rerun guard) will fail, and that failure is the correct, protective behaviour.
>
> Use **Session plan A** below, which is read-only apart from logins. Requests that create or change data are marked **⚠ CHANGES DATA**. Do not send them unless you have approved a separate plan (`phase22-testing-safety-review.md`).

---

## How to use this in the Postman app

1. Import the collection and environment from `claude/newman/`, **not** from `Claude outputs/`.
2. In the imported environment, keep `sellerLoginPassword` and `customerIdentifier` in **Current value** only. Clear their **Initial value** so they are not synced to your Postman account.
3. Select the environment in the top-right selector.
4. Start the backend yourself (`npm run dev`) and check that exactly one process is listening on port 5000.
5. Send requests **one at a time** with **Send**. Do **not** use *Run collection*: the Runner would try to send every request, including C01, E01, E02 and F01.
6. After each request, open the **Test Results** tab. It lists every automated assertion with pass/fail. Record the status code and outcome below.
7. **Do not resend A01 in the middle of a session.** Its pre-request script blanks every runtime variable (ids, baselines, gates).

## Session plan A: read-only demonstration on the current data (recommended)

| Step | Send | Purpose | Expected on current data |
|---|---|---|---|
| 1 | A01 | Seller login | 200, 3/3 tests pass |
| 2 | A02 → A03 (within 10 minutes) | Customer OTP login | 200 each, 3/3 tests pass each |
| 3 | A04, A05, A06, A07 | Address and category discovery | 200; all tests pass |
| 4 | B01 | Cart precondition | Passes only if the cart has no active items (record the result) |
| 5 | B02 | **Rerun guard demonstration** | 200, but the test `RERUN GUARD: no product named exactly …` **fails**: the guard detects the existing product. Show this to the mentor as the safety feature working. |
| 6 | B03 | Leaf precondition | 200; the test fails because the existing E2E product is listed |
| 7 | B04, B05, B06 | Read-only baselines | 200. B06 *every value needed* fails because B02 did not store fingerprints, so the **create gate stays closed** (correct). |
| 8 | **Stop: do not send C01, E01, E02 or F01** | | |
| 9 | Optional read-only checks of the existing product and order | See *Session plan A, step 9* below | |

**Step 9 (read-only, optional).** The D and G requests need `e2eProductId` / `e2eOrderId`, which only C01 and F01 set. To show them on the existing data:
- copy the `_id` of `Phase 22 E2E Washing Machine` from the **B02 response body** into the environment's `e2eProductId` **Current value**;
- copy the matching order `_id` from the **B04 response body** (the order whose item is that product) into `e2eOrderId`.

Then send D01, D02, D03, G01, G02, G04, G05 and G06. The responses are real and read-only. Some exact-count assertions are written for a fresh run and may fail on today's data, for example `exactly one row`, `newest row` or `baseline + 1`. Record them as **observed** rather than as defects. D04 adds one product view on each send, so leave it out unless you accept that.

## Progress tracker

| # | ID | Request | Method | Changes data | Run on current data? | Status code | Tests passed | PASS/FAIL |
|---|---|---|---|---|---|---|---|---|
| 1 | A01 | Seller login | POST | No | Yes (resets env) | | /3 | |
| 2 | A02 | Customer login - request OTP | POST | minor (OTP) | Yes (writes OTP) | | /3 | |
| 3 | A03 | Customer login - verify OTP | POST | minor (OTP) | Yes (clears OTP) | | /3 | |
| 4 | A04 | Discover the customer's delivery address | GET | No | Yes | | /4 | |
| 5 | A05 | Discover Appliance | GET | No | Yes | | /3 | |
| 6 | A06 | Discover Large Appliances | GET | No | Yes | | /3 | |
| 7 | A07 | Discover Washing machine | GET | No | Yes | | /3 | |
| 8 | B01 | PRECONDITION - customer cart has no active items | GET | No | Yes | | /3 | |
| 9 | B02 | RERUN GUARD + fingerprint of every existing product | GET | No | Yes, **expected to FAIL** (guard) | | /4 | |
| 10 | B03 | PRECONDITION - the Washing machine leaf lists no product yet | GET | No | Yes, expected to FAIL | | /3 | |
| 11 | B04 | Baseline - customer order history | GET | No | Yes | | /3 | |
| 12 | B05 | Baseline - seller sales-report total | GET | No | Yes | | /3 | |
| 13 | B06 | Baseline - seller dashboard; opens the create gate | GET | No | Yes, gate stays closed | | /5 | |
| 14 | C01 | CREATE the dedicated product - Phase 22 E2E Washing Machine | POST | ⚠ Yes | **No** (creates product) | | /6 | |
| 15 | D01 | Browse by Washing machine leaf - exactly the E2E product | GET | No | Yes (read-only) | | /3 | |
| 16 | D02 | Browse by Appliance category - contains the E2E product once | GET | No | Yes (read-only) | | /3 | |
| 17 | D03 | Composite filter - Appliance + brand + effective price 35999..36001 + hasDiscount + excludeOutOfStock + discountDesc | GET | No | Yes (read-only) | | /4 | |
| 18 | D04 | GUEST product detail - specifications null, viewCount 1; opens the cart gate | GET | ⚠ Yes | Optional (viewCount +1) | | /5 | |
| 19 | E01 | Add quantity 1 to the customer cart | POST | ⚠ Yes | **No** (cart write) | | /4 | |
| 20 | E02 | Update the cart item to quantity 2 | PUT | ⚠ Yes | **No** (cart write) | | /3 | |
| 21 | E03 | GATE - cart holds only the E2E product at quantity 2; opens the checkout gate | GET | No | Read-only, but meaningless without E02 | | /5 | |
| 22 | F01 | CHECKOUT (COD) | POST | ⚠ Yes | **No** (places order) | | /8 | |
| 23 | F02 | Cart is emptied after checkout | GET | No | Yes (read-only) | | /3 | |
| 24 | G01 | Seller product read - stock 5 -> 3 | GET | No | Yes (read-only) | | /4 | |
| 25 | G02 | Customer reads the order | GET | No | Yes, needs order id | | /5 | |
| 26 | G03 | Customer order list - exactly one new order, newest first | GET | No | Yes (count check needs B04 of a full run) | | /4 | |
| 27 | G04 | Seller reads the order | GET | No | Yes, needs order id | | /3 | |
| 28 | G05 | Seller sales report (no filter) - the new order is the newest row | GET | No | Yes (read-only) | | /6 | |
| 29 | G06 | Seller sales report filter=pending & paymentMode=cod - contains the order | GET | No | Yes (read-only) | | /4 | |
| 30 | G07 | Seller dashboard accounting relative to the pre-creation baseline | GET | No | Yes (accounting checks need a full run) | | /10 | |
| 31 | G08 | Final - every pre-existing product unchanged; the E2E product is the only new one | GET | No | Yes (read-only) | | /5 | |

---

## Request cards


### Folder 0 Authentication and discovery

#### 1. A01 Seller login

| | Field | Value |
|---|---|---|
| 1 | Request name | A01 Seller login |
| 2 | HTTP method | `POST` |
| 3 | Endpoint | `http://localhost:5000/api/seller/login` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | `{ "email": "{{sellerLoginEmail}}", "password": "{{sellerLoginPassword}}" }` |
| 6 | Expected response | **200**. Seller logs in; the seller JWT is stored as `token`. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ seller token received |
| 8 | Possible errors | 400 `Please provide email and password`; 401 `Invalid email or password`; 500 server error |
| 9 | Dependencies | None. Its pre-request script blanks all 23 runtime variables. (variables: `sellerLoginEmail`, `sellerLoginPassword`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Sending A01 again **resets the whole run state** (all ids and baselines become empty). Send it only at the start.
>
> **Run on current data?** Yes (resets env)

#### 2. A02 Customer login - request OTP

| | Field | Value |
|---|---|---|
| 1 | Request name | A02 Customer login - request OTP |
| 2 | HTTP method | `POST` |
| 3 | Endpoint | `http://localhost:5000/api/user/login/request-otp` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | `{ "identifier": "{{customerIdentifier}}" }` |
| 6 | Expected response | **200**. Customer asks for a login OTP. The development API returns the OTP in the response, and the test stores it as `customerOtp`. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ OTP returned by the development API |
| 8 | Possible errors | 400 `Please enter your username, email, or phone number`; 404 `No account found with this username, email, or phone number` |
| 9 | Dependencies | `customerIdentifier` in the environment (variables: `customerIdentifier`) |
| 10 | Changes database data? | Yes (minor): writes `otp` and `otpExpiry` on the customer's user document |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** The OTP expires after 10 minutes (`OTP_EXPIRES_MINUTES`, default 10). Send A03 straight after.
>
> **Run on current data?** Yes (writes OTP)

#### 3. A03 Customer login - verify OTP

| | Field | Value |
|---|---|---|
| 1 | Request name | A03 Customer login - verify OTP |
| 2 | HTTP method | `POST` |
| 3 | Endpoint | `http://localhost:5000/api/user/login/verify-otp` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | `{ "identifier": "{{customerIdentifier}}", "otp": "{{customerOtp}}" }` |
| 6 | Expected response | **200**. Customer verifies the OTP; the customer JWT is stored as `userToken`, plus `customerId` and `customerName`. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ customer token received |
| 8 | Possible errors | 400 `Please provide your identifier and the OTP`; 400 `No OTP request found. Please request a new OTP`; 400 `OTP has expired. Please request a new one`; 400 `Invalid OTP` |
| 9 | Dependencies | A02 (`customerOtp`) (variables: `customerIdentifier`, `customerOtp`) |
| 10 | Changes database data? | Yes (minor): clears `otp` and `otpExpiry` |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** If you see 400 Invalid or expired OTP, send A02 again and then A03.
>
> **Run on current data?** Yes (clears OTP)

#### 4. A04 Discover the customer's delivery address

| | Field | Value |
|---|---|---|
| 1 | Request name | A04 Discover the customer's delivery address |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/user/addresses` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Reads the customer's saved addresses. The first one becomes the delivery address (`addressId`, `addressSnapshot`). |
| 7 | Assertions to verify (4) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ customer has at least one saved address<br>☐ first address (default first) has the fields checkout snapshots |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | A03 (`userToken`) (variables: `userToken`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** The customer must already have at least one address with all 9 fields filled.
>
> **Run on current data?** Yes

#### 5. A05 Discover Appliance

| | Field | Value |
|---|---|---|
| 1 | Request name | A05 Discover Appliance |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/categories` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Finds the `Appliance` category id (exactly one must exist). |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ exactly one Appliance category |
| 8 | Possible errors | 500 server error; test fails if Appliance is missing or duplicated |
| 9 | Dependencies | Phase 22 Appliance category seed applied |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Run on current data?** Yes

#### 6. A06 Discover Large Appliances

| | Field | Value |
|---|---|---|
| 1 | Request name | A06 Discover Large Appliances |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/subcategories?categoryId={{applianceId}}` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Finds `Large Appliances` under Appliance. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ exactly one Large Appliances under Appliance |
| 8 | Possible errors | 400 `Please provide a categoryId` / `Invalid categoryId` (A05 not sent or failed) |
| 9 | Dependencies | A05 (`applianceId`) (variables: `applianceId`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Run on current data?** Yes

#### 7. A07 Discover Washing machine

| | Field | Value |
|---|---|---|
| 1 | Request name | A07 Discover Washing machine |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/subsubcategories?subcategoryId={{largeSubId}}` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Finds the `Washing machine` leaf under Large Appliances. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ exactly one Washing machine under Large Appliances |
| 8 | Possible errors | 400 `Please provide a subcategoryId` / `Invalid subcategoryId` (A06 not sent or failed) |
| 9 | Dependencies | A06 (`largeSubId`) (variables: `largeSubId`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Run on current data?** Yes


### Folder 1 Guards and baselines (no catalog, cart or order change)

#### 8. B01 PRECONDITION - customer cart has no active items

| | Field | Value |
|---|---|---|
| 1 | Request name | B01 PRECONDITION - customer cart has no active items |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/user/cart` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. PRECONDITION: the customer's cart has no active items (checkout orders *every* active item). |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ PRECONDITION: no active cart item (checkout orders every active item). Nothing is removed; the run stops here if this fails. |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | A03 (variables: `userToken`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** If the cart is not empty, stop. Nothing is removed automatically.
>
> **Run on current data?** Yes

#### 9. B02 RERUN GUARD + fingerprint of every existing product

| | Field | Value |
|---|---|---|
| 1 | Request name | B02 RERUN GUARD + fingerprint of every existing product |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/products/my` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. RERUN GUARD: no product named exactly `Phase 22 E2E Washing Machine` may exist. It also fingerprints every existing product (`baselineFingerprints`, `baselineProductCount`, `sellerId`). |
| 7 | Assertions to verify (4) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ RERUN GUARD: no product named exactly "Phase 22 E2E Washing Machine" exists. Nothing is deleted; the run stops here if this fails.<br>☐ the seller has existing products to fingerprint |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | A01 (`token`) (variables: `token`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** **On your current data this assertion FAILS by design, because the product already exists.** That is the correct, safe result. Do not continue to C01. See `phase22-testing-safety-review.md`.
>
> **Run on current data?** Yes, **expected to FAIL** (guard)

#### 10. B03 PRECONDITION - the Washing machine leaf lists no product yet

| | Field | Value |
|---|---|---|
| 1 | Request name | B03 PRECONDITION - the Washing machine leaf lists no product yet |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/products?subSubCategoryId={{washingLeafId}}` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | None |
| 6 | Expected response | **200**. PRECONDITION: the Washing machine leaf lists no active product yet. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ no active product is listed under Washing machine, so the E2E product will be the only one there |
| 8 | Possible errors | 400 `Invalid subSubCategoryId` if `washingLeafId` is empty |
| 9 | Dependencies | A07 (variables: `washingLeafId`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** On current data this also fails (the existing E2E product is listed there).
>
> **Run on current data?** Yes, expected to FAIL

#### 11. B04 Baseline - customer order history

| | Field | Value |
|---|---|---|
| 1 | Request name | B04 Baseline - customer order history |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/user/orders` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Baseline: the customer's order count. Also decides whether `totalCustomers` should change (`expectedCustomerDelta`). |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ order list is an array |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | A03, B02 (`sellerId`) (variables: `sellerId`, `userToken`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Run on current data?** Yes

#### 12. B05 Baseline - seller sales-report total

| | Field | Value |
|---|---|---|
| 1 | Request name | B05 Baseline - seller sales-report total |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/seller/dashboard/sales-report?limit=1` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Baseline: the total number of rows in the seller sales report. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ pagination total is a number |
| 8 | Possible errors | 400 `limit must be a whole number of at least 1`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | A01 (variables: `token`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Run on current data?** Yes

#### 13. B06 Baseline - seller dashboard; opens the create gate

| | Field | Value |
|---|---|---|
| 1 | Request name | B06 Baseline - seller dashboard; opens the create gate |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/seller/dashboard/overview` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Baseline: dashboard statistics. On success it sets `gApplianceId`, which **opens the create gate** for C01. |
| 7 | Assertions to verify (5) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ dashboard statistics are numbers<br>☐ dashboard product count equals the seller product list (same moment, before any change)<br>☐ every value needed by the run is present |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | A01–B05 (every required variable must be non-empty) (variables: `applianceId`, `baselineProductCount`, `token`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** The gate opens only if every check passes. In manual mode, if B02 failed, `baselineFingerprints` is empty, so this check fails and the gate stays closed. That is good.
>
> **Run on current data?** Yes, gate stays closed


### Folder 2 Create the dedicated product

#### 14. C01 CREATE the dedicated product - Phase 22 E2E Washing Machine ⚠ CHANGES DATA

| | Field | Value |
|---|---|---|
| 1 | Request name | C01 CREATE the dedicated product - Phase 22 E2E Washing Machine |
| 2 | HTTP method | `POST` |
| 3 | Endpoint | `http://localhost:5000/api/products` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | `{ "productName": "Phase 22 E2E Washing Machine", "categoryId": "{{gApplianceId}}", "subcategoryId": "{{largeSubId}}", "subsubcategoryId": "{{washingLeafId}}", "categoryLevel": "subSubCategory", "size": "7 kg", "quantity": 5, "color": "White", "brand": "Bosch", "actualPrice": 40000, "discountPrice": 36000, "returnStatus": "Returnable (Within 7 days)", "description": "Phase 22 final Appliance commerce E2E product. Created by the final E2E Newman suite." }` |
| 6 | Expected response | **201**. CREATE the dedicated product `Phase 22 E2E Washing Machine` (Bosch, 7 kg, stock 5, 40000 → 36000). |
| 7 | Assertions to verify (6) | ☐ No 5xx server error<br>☐ Status code is 201<br>☐ name, brand, leaf level<br>☐ path = Appliance / Large Appliances / Washing machine<br>☐ stock 5, actualPrice 40000, discountPrice 36000<br>☐ active, viewCount 0, owned by the logged-in seller, a new id |
| 8 | Possible errors | 400 `Please provide productName, categoryId, subcategoryId, quantity and actualPrice` (gate closed / empty ids); 400 `Invalid categoryId, subcategoryId or subsubcategoryId`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | B06 (`gApplianceId`); A06, A07 (variables: `applianceId`, `baselineFingerprints`, `gApplianceId`, `largeSubId`, `sellerId`, `token`, `washingLeafId`) |
| 10 | Changes database data? | **YES: inserts 1 product** |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** **Do not send on current data.** A second product with the same name would break the suite's guarantees (D01 `exactly one row`, G08 `exactly one with that name`).
>
> **Run on current data?** **No** (creates product)


### Folder 3 Public discovery and guest detail

#### 15. D01 Browse by Washing machine leaf - exactly the E2E product

| | Field | Value |
|---|---|---|
| 1 | Request name | D01 Browse by Washing machine leaf - exactly the E2E product |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/products?subSubCategoryId={{washingLeafId}}` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Public browse by the Washing machine leaf returns exactly the E2E product. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ exactly one row and it is the E2E product |
| 8 | Possible errors | 400 `Invalid subSubCategoryId` |
| 9 | Dependencies | C01 (`e2eProductId`) (variables: `e2eProductId`, `washingLeafId`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only. Safe to demonstrate at any time; it checks the existing product.
>
> **Run on current data?** Yes (read-only)

#### 16. D02 Browse by Appliance category - contains the E2E product once

| | Field | Value |
|---|---|---|
| 1 | Request name | D02 Browse by Appliance category - contains the E2E product once |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/products?categoryId={{applianceId}}` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Public browse by Appliance category contains the E2E product once, with no duplicate ids. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ listed exactly once; no duplicate ids; all rows active |
| 8 | Possible errors | 400 `Invalid categoryId` |
| 9 | Dependencies | C01 (variables: `applianceId`, `e2eProductId`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only.
>
> **Run on current data?** Yes (read-only)

#### 17. D03 Composite filter - Appliance + brand + effective price 35999..36001 + hasDiscount + excludeOutOfStock + discountDesc

| | Field | Value |
|---|---|---|
| 1 | Request name | D03 Composite filter - Appliance + brand + effective price 35999..36001 + hasDiscount + excludeOutOfStock + discountDesc |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/products?categoryId={{applianceId}}&brand=Bosch&minPrice=35999&maxPrice=36001&hasDiscount=true&excludeOutOfStock=true&sort=discountDesc` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Composite filter (Appliance + brand Bosch + effective price 35999–36001 + hasDiscount + excludeOutOfStock + sort discountDesc) returns the product exactly once. |
| 7 | Assertions to verify (4) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ the E2E product is returned exactly once<br>☐ every returned row satisfies all the filters (real discount, in stock, brand Bosch, discount price inside the window) |
| 8 | Possible errors | 400 `minPrice must not be greater than maxPrice`, `brand must not be empty`, `excludeOutOfStock must be either "true" or "false"` |
| 9 | Dependencies | C01 (variables: `applianceId`, `e2eProductId`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only. If stock is now 0 because of later orders, `excludeOutOfStock` hides the product.
>
> **Run on current data?** Yes (read-only)

#### 18. D04 GUEST product detail - specifications null, viewCount 1; opens the cart gate ⚠ CHANGES DATA

| | Field | Value |
|---|---|---|
| 1 | Request name | D04 GUEST product detail - specifications null, viewCount 1; opens the cart gate |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/products/view/{{e2eProductId}}` |
| 4 | Required authentication | None (No Auth) |
| 5 | Required request body | None |
| 6 | Expected response | **200**. GUEST product detail: `specifications` is `null` and `viewCount` is exactly 1. On success it sets `gCartProductId` (**opens the cart gate**). |
| 7 | Assertions to verify (5) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ detail matches the E2E product<br>☐ specifications exists and is exactly null (Stage 3 behaviour; also proves the current backend is running)<br>☐ viewCount is exactly 1 after this first view |
| 8 | Possible errors | 400 `Invalid product id`; 404 `Product not found` |
| 9 | Dependencies | C01 (variables: `e2eProductId`) |
| 10 | Changes database data? | **YES: `viewCount` +1** (and a Recently Viewed write if a customer token is sent) |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Keep Authorization = **No Auth**. On current data `viewCount` is already ≥ 1, so the `exactly 1` check fails; each send adds one more view.
>
> **Run on current data?** Optional (viewCount +1)


### Folder 4 Cart

#### 19. E01 Add quantity 1 to the customer cart ⚠ CHANGES DATA

| | Field | Value |
|---|---|---|
| 1 | Request name | E01 Add quantity 1 to the customer cart |
| 2 | HTTP method | `POST` |
| 3 | Endpoint | `http://localhost:5000/api/user/cart/items` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | `{ "productId": "{{gCartProductId}}", "quantity": 1 }` |
| 6 | Expected response | **200**. Adds quantity 1 of the E2E product to the customer's cart (`gCartItemId` saved). |
| 7 | Assertions to verify (4) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ cart holds exactly one active item: the E2E product, quantity 1<br>☐ unit price is the discount price 36000 |
| 8 | Possible errors | 400 `Please provide a valid productId` (gate closed); 404 `Product not found`; 400 `This product is currently unavailable…`; 400 `Only N unit(s) of this product are in stock`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | D04 (`gCartProductId`) (variables: `e2eProductId`, `gCartProductId`, `userToken`) |
| 10 | Changes database data? | **YES: creates a cart item** |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Changes data. Not part of the read-only demo.
>
> **Run on current data?** **No** (cart write)

#### 20. E02 Update the cart item to quantity 2 ⚠ CHANGES DATA

| | Field | Value |
|---|---|---|
| 1 | Request name | E02 Update the cart item to quantity 2 |
| 2 | HTTP method | `PUT` |
| 3 | Endpoint | `http://localhost:5000/api/user/cart/items/{{gCartItemId}}` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | `{ "quantity": 2 }` |
| 6 | Expected response | **200**. Updates the cart item to quantity 2 (line total 72000). |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ still one item; quantity 2; line total 72000 |
| 8 | Possible errors | 404 `Route /api/user/cart/items/ not found` (gate closed, empty id); 400 `Invalid cart item id`; 404 `Cart item not found`; 400 `Only N unit(s)…`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | E01 (`gCartItemId`) (variables: `e2eProductId`, `gCartItemId`, `userToken`) |
| 10 | Changes database data? | **YES: updates the cart item** |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Changes data.
>
> **Run on current data?** **No** (cart write)

#### 21. E03 GATE - cart holds only the E2E product at quantity 2; opens the checkout gate

| | Field | Value |
|---|---|---|
| 1 | Request name | E03 GATE - cart holds only the E2E product at quantity 2; opens the checkout gate |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/user/cart` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. GATE: the cart holds only the E2E product at quantity 2 (subtotal 80000, discount 8000, total 72000). Sets `gCheckoutAddressId` (**opens the checkout gate**). |
| 7 | Assertions to verify (5) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ GATE: exactly one active cart item and it is the E2E product<br>☐ quantity 2, unit price 36000 (effective price), line total 72000, available, stock still 5<br>☐ summary: subtotal 80000, discount 8000, totalAmount 72000, 1 active item |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | E02, A04 (variables: `addressId`, `e2eProductId`, `gCartItemId`, `userToken`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Run on current data?** Read-only, but meaningless without E02


### Folder 5 Checkout

#### 22. F01 CHECKOUT (COD) ⚠ CHANGES DATA

| | Field | Value |
|---|---|---|
| 1 | Request name | F01 CHECKOUT (COD) |
| 2 | HTTP method | `POST` |
| 3 | Endpoint | `http://localhost:5000/api/user/checkout` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | `{ "addressId": "{{gCheckoutAddressId}}", "paymentMethod": "cod" }` |
| 6 | Expected response | **201**. CHECKOUT (COD): creates exactly one order (pending, COD, 2 × 36000 = 72000) with the address snapshot. |
| 7 | Assertions to verify (8) | ☐ No 5xx server error<br>☐ Status code is 201<br>☐ message and exactly one order<br>☐ order pending; payment COD and pending (current behaviour - there is no payment-completion flow)<br>☐ order belongs to the product's seller<br>☐ exactly one item: the E2E product, quantity 2, snapshotted price 36000<br>☐ totalAmount 72000, platformFee 0<br>☐ delivery address is a snapshot of the discovered address |
| 8 | Possible errors | 400 `Your cart is empty`; 400 `Please provide a valid addressId` (gate closed); 404 `Address not found`; 400 `paymentMethod must be one of: …`; 400 `Only N unit(s) of "…" are in stock`; 409 `Stock is no longer available for "…"`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | E03 (`gCheckoutAddressId`) (variables: `addressSnapshot`, `e2eProductId`, `gCheckoutAddressId`, `sellerId`, `userToken`) |
| 10 | Changes database data? | **YES: inserts 1 order + 1 payment (cod, pending), stock −2, cart emptied** |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** **Irreversible within this suite.** It places a real order in your local database.
>
> **Run on current data?** **No** (places order)

#### 23. F02 Cart is emptied after checkout

| | Field | Value |
|---|---|---|
| 1 | Request name | F02 Cart is emptied after checkout |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/user/cart` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. The cart has no active items after checkout. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ no active cart items remain |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | F01 (variables: `userToken`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only.
>
> **Run on current data?** Yes (read-only)


### Folder 6 Final read-only verification

#### 24. G01 Seller product read - stock 5 -> 3

| | Field | Value |
|---|---|---|
| 1 | Request name | G01 Seller product read - stock 5 -> 3 |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/products/{{e2eProductId}}` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Seller reads the product: stock 3 (5 − 2), still active, viewCount 1, prices unchanged, no `specifications` key in the seller view. |
| 7 | Assertions to verify (4) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ stock is exactly 3 (was 5, 2 purchased)<br>☐ still active, viewCount still 1, prices unchanged, no specifications key on the seller shape |
| 8 | Possible errors | 400 `Invalid product id`; 404 `Product not found`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | C01, F01 (variables: `e2eProductId`, `token`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only. You can send it with the existing product's id.
>
> **Run on current data?** Yes (read-only)

#### 25. G02 Customer reads the order

| | Field | Value |
|---|---|---|
| 1 | Request name | G02 Customer reads the order |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/user/orders/{{e2eOrderId}}` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Customer reads the order (ids, item, totals, pending/cod/pending). |
| 7 | Assertions to verify (5) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ order id, customer and seller<br>☐ item: E2E product, quantity 2, price 36000; totalAmount 72000<br>☐ orderStatus pending, paymentMethod cod, paymentStatus pending |
| 8 | Possible errors | 400 `Invalid order id`; 404 `Order not found`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | F01 (`e2eOrderId`) (variables: `customerId`, `e2eOrderId`, `e2eProductId`, `sellerId`, `userToken`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only.
>
> **Run on current data?** Yes, needs order id

#### 26. G03 Customer order list - exactly one new order, newest first

| | Field | Value |
|---|---|---|
| 1 | Request name | G03 Customer order list - exactly one new order, newest first |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/user/orders` |
| 4 | Required authentication | Customer JWT: `Bearer {{userToken}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Customer order list: the count is baseline + 1 and the new order is first. |
| 7 | Assertions to verify (4) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ order count is baseline + 1<br>☐ the new order is first and appears exactly once |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (customer token missing or expired: resend A02 → A03) |
| 9 | Dependencies | B04, F01 (variables: `baselineCustomerOrderCount`, `e2eOrderId`, `userToken`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only; the count check needs the B04 baseline from the same run.
>
> **Run on current data?** Yes (count check needs B04 of a full run)

#### 27. G04 Seller reads the order

| | Field | Value |
|---|---|---|
| 1 | Request name | G04 Seller reads the order |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/orders/{{e2eOrderId}}` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Seller reads the same order. |
| 7 | Assertions to verify (3) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ seller sees the order: ids, item, total 72000, pending |
| 8 | Possible errors | 400 `Invalid order id`; 404 `Order not found`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | F01 (variables: `customerId`, `e2eOrderId`, `e2eProductId`, `sellerId`, `token`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only.
>
> **Run on current data?** Yes, needs order id

#### 28. G05 Seller sales report (no filter) - the new order is the newest row

| | Field | Value |
|---|---|---|
| 1 | Request name | G05 Seller sales report (no filter) - the new order is the newest row |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/seller/dashboard/sales-report` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Sales report: the new order is the newest row (COD, pending, 72000); the total is baseline + 1. |
| 7 | Assertions to verify (6) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ the order row is present and is the newest row<br>☐ productDetails: E2E product, quantity 2, price 36000<br>☐ totalAmount 72000; paymentMode COD; paymentStatus pending; orderStatus pending; customerName<br>☐ report total increased by exactly 1 |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | B05, F01, A03 (`customerName`) (variables: `baselineSalesTotal`, `customerName`, `e2eOrderId`, `e2eProductId`, `token`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only.
>
> **Run on current data?** Yes (read-only)

#### 29. G06 Seller sales report filter=pending & paymentMode=cod - contains the order

| | Field | Value |
|---|---|---|
| 1 | Request name | G06 Seller sales report filter=pending & paymentMode=cod - contains the order |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/seller/dashboard/sales-report?filter=pending&paymentMode=cod` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Sales report filtered by `filter=pending&paymentMode=cod` contains the order; every row is pending/COD. |
| 7 | Assertions to verify (4) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ the order row is present<br>☐ every row is pending and COD |
| 8 | Possible errors | 400 `filter must be one of: …` / `paymentMode must be one of: …`; 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | F01 (variables: `e2eOrderId`, `token`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only.
>
> **Run on current data?** Yes (read-only)

#### 30. G07 Seller dashboard accounting relative to the pre-creation baseline

| | Field | Value |
|---|---|---|
| 1 | Request name | G07 Seller dashboard accounting relative to the pre-creation baseline |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/seller/dashboard/overview` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Dashboard accounting against the B06 baseline: orders +1; customers +0/+1; products +1; low stock +1; revenue **unchanged**; views +1. |
| 7 | Assertions to verify (10) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ orders: totalOrders = baseline + 1<br>☐ customers: totalCustomers changes only if this customer had no earlier order with this seller<br>☐ products: totalProducts + 1 and activeProducts + 1; inactiveProducts unchanged<br>☐ stock buckets: lowStockProducts + 1 (the new product, stock 3); inStock and noStock unchanged<br>☐ stockAlerts.lowStock lists the E2E product exactly once with quantity 3; it was not there before<br>☐ stockAlerts: every earlier low-stock and no-stock entry is still listed; one new low-stock entry; no-stock list unchanged<br>☐ REVENUE UNCHANGED: totalRevenue and totalCompletedPayments equal the baseline (the payment is pending; nothing completes it)<br>☐ product views: totalViews = baseline + 1 (the one guest detail call) |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | B06, B04, F01 (variables: `baselineOverview`, `e2eProductId`, `expectedCustomerDelta`, `token`) |
| 10 | Changes database data? | No |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only; it only means something inside one complete run.
>
> **Run on current data?** Yes (accounting checks need a full run)

#### 31. G08 Final - every pre-existing product unchanged; the E2E product is the only new one

| | Field | Value |
|---|---|---|
| 1 | Request name | G08 Final - every pre-existing product unchanged; the E2E product is the only new one |
| 2 | HTTP method | `GET` |
| 3 | Endpoint | `http://localhost:5000/api/products/my` |
| 4 | Required authentication | Seller JWT: `Bearer {{token}}` |
| 5 | Required request body | None |
| 6 | Expected response | **200**. Final: every product that existed before the run is unchanged; the E2E product is the only new one. Blanks the tokens and customer data in the environment. |
| 7 | Assertions to verify (5) | ☐ No 5xx server error<br>☐ Status code is 200<br>☐ product count is baseline + 1<br>☐ every product that existed before the run is present and unchanged (stock, prices, status, viewCount, path, updatedAt)<br>☐ the only new product is the E2E product: exactly one with that name, and it is the single id not in the baseline |
| 8 | Possible errors | 401 `Not authorized, no token provided` / `Not authorized, token failed or expired` (seller token missing or expired: resend A01) |
| 9 | Dependencies | B02, C01 (variables: `baselineFingerprints`, `baselineProductCount`, `e2eProductId`, `token`) |
| 10 | Changes database data? | No (environment only) |
| 11 | Actual result | |
| 12 | PASS / FAIL | ☐ PASS  ☐ FAIL |

> **Manual note:** Read-only.
>
> **Run on current data?** Yes (read-only)


---

## Sign-off

| Item | Value |
|---|---|
| Tester | |
| Date / time | |
| Backend started at (time) | |
| Requests sent | |
| Assertions passed / total | |
| Data-changing requests sent (should be none in plan A) | |
| Mentor (Boopalan) remarks | |
