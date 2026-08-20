# Seller Dashboard Backend — Postman Test Guide

Covers both modules: **Seller** (password-based, with OTP reset) and **User** (OTP-only login). Follow in order for a full clean run-through.

Base URL for every request: `http://localhost:5000`

---

## Setup (one-time)

1. Open Postman → your workspace
2. Create a new request: click **+** → **HTTP Request**
3. For every request below: set the **Method**, paste the **URL**, then for POST requests go to **Body → raw → JSON** and paste the given body
4. Click **Send**, check the response against "Expect"

**Tip — save time on tokens:** after any login/register response, copy the `token` value and keep it in a scratch note. You'll paste it into an `Authorization` header for protected routes later.

---

## PART A — Seller Module

### A1. Register a Seller
`POST /api/seller/register`
```json
{
  "name": "Postman Test",
  "email": "postman@shop.com",
  "username": "postmantest",
  "password": "Test@123",
  "confirmPassword": "Test@123",
  "phone": "9222233334"
}
```
**Expect:** `201`, seller data + `token`. No `shopName` field, no password in response.

### A2. Duplicate Email Check
Same body as A1, but change `username` to something new, keep the same `email`.
**Expect:** `409` — `"A seller with this email already exists"`

### A3. Duplicate Username Check
Same body as A1, but change `email` to something new, keep the same `username`.
**Expect:** `409` — `"This username is already taken"`

### A4. Password Mismatch Check
Same body as A1 with new `email`/`username`, but `confirmPassword` different from `password`.
**Expect:** `400` — `"Password and confirm password do not match"`

### A5. Login
`POST /api/seller/login`
```json
{
  "email": "postman@shop.com",
  "password": "Test@123"
}
```
**Expect:** `200`, seller data + `token`. Copy this token for A9.

### A6. Forgot Password
`POST /api/seller/forgot-password`
```json
{
  "email": "postman@shop.com"
}
```
**Expect:** `200` + an `otp` field. Copy the OTP for A7.

### A7. Verify OTP
`POST /api/seller/verify-otp`
```json
{
  "email": "postman@shop.com",
  "otp": "<paste OTP from A6>"
}
```
**Expect:** `200` — "OTP verified successfully."

### A8. Reset Password
`POST /api/seller/reset-password`
```json
{
  "email": "postman@shop.com",
  "newPassword": "NewTest@123"
}
```
**Expect:** `200` — "Password changed successfully."

**Confirm it worked:**
- Repeat A5 with the *old* password (`Test@123`) → expect `401`
- Repeat A5 with the *new* password (`NewTest@123`) → expect `200` with a fresh token — copy this one for A9

### A9. Dashboard (Protected)
`GET /api/seller/dashboard`

Go to the **Authorization** tab (next to Body) → Type: **Bearer Token** → paste your token from A8 into the Token field.

**Expect:** `200`:
```json
{
  "success": true,
  "message": "Dashboard data fetched successfully",
  "data": {
    "id": "...",
    "name": "Postman Test",
    "email": "postman@shop.com",
    "username": "postmantest",
    "phone": "9222233334",
    "role": "seller"
  }
}
```
Note: no `stats` object — confirmed removed.

### A10. Dashboard Without Token
Remove the token from the Authorization tab (set Type to "No Auth") and resend.
**Expect:** `401` — "Not authorized, no token provided"

---

## PART B — User Module (OTP-only login)

Users aren't self-registered yet — seed one manually in Compass first if you haven't:
```json
{
  "name": "Test User",
  "username": "testuser",
  "email": "testuser@shop.com",
  "phone": "9000000000",
  "role": "user"
}
```
(Insert into the `users` collection in `seller_dashboard` database via Compass → Add Data → Insert Document.)

### B1. Request OTP (by username)
`POST /api/user/login/request-otp`
```json
{ "identifier": "testuser" }
```
**Expect:** `200` + `otp` field. Copy it for B2.

### B2. Verify OTP → Login
`POST /api/user/login/verify-otp`
```json
{ "identifier": "testuser", "otp": "<paste OTP from B1>" }
```
**Expect:** `200`, user data + `token`.

### B3. Replay Same OTP (should fail)
Repeat B2 with the *same* OTP again.
**Expect:** `400` — "No OTP request found. Please request a new OTP"

### B4. Login by Email
Repeat B1 and B2, but use:
```json
{ "identifier": "testuser@shop.com" }
```
**Expect:** same success as B1/B2 — confirms the identifier lookup matches email too.

### B5. Login by Phone
Repeat B1 and B2, but use:
```json
{ "identifier": "9000000000" }
```
**Expect:** same success — confirms the identifier lookup matches phone too.

### B6. Resend OTP
`POST /api/user/login/resend-otp`
```json
{ "identifier": "testuser" }
```
**Expect:** `200` + a new `otp` — behaves identically to B1.

---

## Full Checklist

| # | Test | Expected |
|---|---|---|
| A1 | Register seller | `201` |
| A2 | Duplicate email | `409` |
| A3 | Duplicate username | `409` |
| A4 | Password mismatch | `400` |
| A5 | Login | `200` + token |
| A6 | Forgot password | `200` + otp |
| A7 | Verify OTP | `200` |
| A8 | Reset password | `200`, old pw rejected, new pw works |
| A9 | Dashboard (valid token) | `200`, no `stats` |
| A10 | Dashboard (no token) | `401` |
| B1 | User request OTP | `200` + otp |
| B2 | User verify OTP | `200` + token |
| B3 | Replay used OTP | `400` |
| B4 | Login by email | `200` |
| B5 | Login by phone | `200` |
| B6 | Resend OTP | `200` |

If every row passes, both modules are fully verified in Postman.
