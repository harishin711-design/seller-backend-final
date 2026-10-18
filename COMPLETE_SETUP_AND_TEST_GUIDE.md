# Seller Dashboard Backend — Complete Setup & Test Guide

Full walkthrough from a fresh machine to a fully tested API. Follow in order.

---

## PART 1 — Install Prerequisites (one-time only)

### 1.1 Node.js
- Download the **LTS** version from [nodejs.org](https://nodejs.org)
- Run the installer, accept defaults
- Verify in a terminal (Command Prompt or VS Code terminal):
```
node -v
npm -v
```

### 1.2 MongoDB
Pick one:

**Option A — MongoDB Community Server (local)**
- Download from [mongodb.com/try/download/community](https://www.mongodb.com/try/download/community)
- Install with default options — it runs as a Windows service and starts automatically
- Connection string will be: `mongodb://127.0.0.1:27017/seller_dashboard`

**Option B — MongoDB Atlas (cloud)**
- Sign up free at [mongodb.com/cloud/atlas](https://www.mongodb.com/cloud/atlas)
- Create a free cluster → Connect → Drivers → copy the connection string
- Looks like: `mongodb+srv://<USERNAME>:<PASSWORD>@<CLUSTER_HOST>/<DATABASE_NAME>`

### 1.3 MongoDB Compass (GUI to view your data)
- Download from [mongodb.com/products/compass](https://www.mongodb.com/products/compass)
- Install with defaults, open it

### 1.4 VS Code + Thunder Client
- VS Code: [code.visualstudio.com](https://code.visualstudio.com)
- In VS Code: Extensions icon (`Ctrl+Shift+X`) → search "Thunder Client" → Install

---

## PART 2 — Project Setup (one-time only)

### 2.1 Open the project folder
`File` → `Open Folder` → select your project folder (e.g. `D:\stackly\seller-backend-final`)

### 2.2 Open the integrated terminal
`` Ctrl+` `` — this opens already pointed at your project folder.

### 2.3 Install dependencies
```
npm install
```
Wait until it finishes (creates a `node_modules` folder — you'll see it appear in the file explorer on the left).

### 2.4 Create your `.env` file
```
copy .env.example .env
```
Open the new `.env` file in VS Code and fill in:
```
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/seller_dashboard
JWT_SECRET=any_long_random_string_you_make_up
JWT_EXPIRES_IN=7d
OTP_EXPIRES_MINUTES=10
```
(Replace `MONGO_URI` with your Atlas string if using Option B above.)

### 2.5 Connect Compass to the same database
- Open Compass → **Add new connection**
- Local: paste `mongodb://localhost:27017` → Connect
- Atlas: paste your full connection string with password filled in → Connect
- Nothing will show up yet — the `seller_dashboard` database only appears after your app writes its first document.

---

## PART 3 — Start the Server

In the VS Code terminal:
```
npm run dev
```

You should see:
```
[nodemon] starting `node app.js`
Server running on http://localhost:5000
MongoDB connected: 127.0.0.1
```

Leave this terminal running. `nodemon` auto-restarts the server whenever you save a code change, so you normally only run this once per session.

**If you get `'nodemon' is not recognized`:** it means `node_modules` is missing or you're in the wrong folder — go back to Step 2.3 (`npm install`) in the correct project folder.

---

## PART 4 — Test Every Endpoint in Thunder Client

Open Thunder Client in VS Code (lightning bolt icon in the sidebar). For each step below: **New Request** → set method/URL → Body tab → select **JSON** → paste the body → **Send**.

### 4.1 Register
`POST http://localhost:5000/api/seller/register`
```json
{
  "name": "Jane Doe",
  "email": "jane@shop.com",
  "username": "janedoe",
  "password": "Test@123",
  "confirmPassword": "Test@123",
  "phone": "9998887777"
}
```
Expect: `201`, seller data + a `token`.

**Check in Compass:** click `sellers` collection → click **Find** → you should see the new document. Confirm `password` is a long `$2a$10$...` hash, not plain text.

### 4.2 Confirm the new validations work

**Duplicate username** — same request, different email, same `username: "janedoe"`:
Expect: `409` — `"This username is already taken"`

**Duplicate email** — same request, different username, same `email: "jane@shop.com"`:
Expect: `409` — `"A seller with this email already exists"`

**Mismatched passwords** — new email/username, but `password` and `confirmPassword` different:
Expect: `400` — `"Password and confirm password do not match"`

### 4.3 Login
`POST http://localhost:5000/api/seller/login`
```json
{
  "email": "jane@shop.com",
  "password": "Test@123"
}
```
Expect: `200`, seller data + a fresh `token`. **Copy this token** — you'll need it for Step 4.6.

### 4.4 Forgot Password
`POST http://localhost:5000/api/seller/forgot-password`
```json
{
  "email": "jane@shop.com"
}
```
Expect: `200` + an `otp` field in the response (also printed in your terminal).

**Check in Compass:** refresh the `sellers` collection — `otp` and `otpExpiry` fields should now appear on the document.

### 4.5 Verify OTP
`POST http://localhost:5000/api/seller/verify-otp`
```json
{
  "email": "jane@shop.com",
  "otp": "<paste the OTP from step 4.4>"
}
```
Expect: `200` — "OTP verified successfully."

**Check in Compass:** refresh — `isOtpVerified` should now be `true`.

### 4.6 Reset Password
`POST http://localhost:5000/api/seller/reset-password`
```json
{
  "email": "jane@shop.com",
  "newPassword": "NewPass@123"
}
```
Expect: `200` — "Password changed successfully."

**Check in Compass:** refresh — `password` hash has changed, `otp`/`otpExpiry` are gone, `isOtpVerified` is back to `false`.

**Prove it actually worked:**
- Login with the *old* password (`Test@123`) → should now get `401`
- Login with the *new* password (`NewPass@123`) → should get `200` with a fresh token. **Copy this new token.**

### 4.7 Dashboard (Protected Route)
`GET http://localhost:5000/api/seller/dashboard`

Add a header:
- Key: `Authorization`
- Value: `Bearer <paste the fresh token from 4.6>`

Expect: `200` with seller info + placeholder `stats`.

**Prove it's actually protected:** remove the header (or set the value to `Bearer garbage123`) and send again → expect `401` — "Not authorized, no token provided" (or "token failed").

---

## PART 5 — Full Checklist

| Step | Endpoint | Expected Result |
|---|---|---|
| 4.1 | `POST /register` | `201`, document created, password hashed |
| 4.2 | `POST /register` (dupes) | `409`/`400` for duplicate email, duplicate username, mismatched passwords |
| 4.3 | `POST /login` | `200`, token issued |
| 4.4 | `POST /forgot-password` | `200`, OTP written to DB |
| 4.5 | `POST /verify-otp` | `200`, `isOtpVerified` → `true` |
| 4.6 | `POST /reset-password` | `200`, password changed, old password rejected |
| 4.7 | `GET /dashboard` | `200` with valid token, `401` without |

If every row passes, the backend is fully working and fully verified — you've watched the data change in Compass at each step rather than just trusting the API responses.
