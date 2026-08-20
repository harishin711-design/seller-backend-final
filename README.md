# Seller Dashboard Backend API

Backend for the Seller Dashboard, built to match the Figma flow:
**Signup → Login → Forgot Password → OTP Verification → Reset Password → Dashboard**

## Tech Stack
- Node.js + Express.js
- MongoDB + Mongoose
- JWT Authentication
- bcryptjs (password hashing)

## Folder Structure
```
seller-dashboard-backend/
  config/db.js              MongoDB connection (shared)
  models/seller.js          Seller schema
  models/user.js            User schema (username, email, otp, otpExpiry)
  controllers/sellerController.js   Seller route logic
  controllers/userController.js     User login route logic
  routes/sellerRoutes.js    Seller API endpoints
  routes/userRoutes.js      User login API endpoints
  middleware/authMiddleware.js      JWT route protection (seller routes)
  utils/generateOTP.js      6-digit OTP generator (shared)
  utils/generateToken.js    JWT signer (shared)
  seed/createTestUser.js    Standalone script to create a test user
                             (NOT an API route — see User Login section)
  models/featureFlag.js     Feature flag schema (key/enabled/label)
  controllers/featureFlagController.js  Get all flags / toggle one flag
  routes/featureFlagRoutes.js           Feature flag API endpoints
  seedFlags.js               Standalone script to seed the 4 dashboard card flags
                              (NOT an API route — run manually once)
  app.js                    App entry point (mounts /api/seller, /api/user, /api/flags)
  .env.example              Environment variable template
```

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Copy `.env.example` to `.env` and fill in your values:
   ```
   cp .env.example .env
   ```
   - `MONGO_URI` — your local or Atlas MongoDB connection string
   - `JWT_SECRET` — any long random string

3. Start MongoDB locally (or use Atlas), then run the server:
   ```
   npm run dev      # with nodemon (auto-restart)
   npm start        # plain node
   ```

4. Server runs at `http://localhost:5000` — both the Seller API and the
   User Login API run on this single server/port.

## API Endpoints — Seller

| Method | Endpoint | Auth Required | Purpose |
|---|---|---|---|
| POST | `/api/seller/register` | No | Create seller account |
| POST | `/api/seller/login` | No | Authenticate seller, return JWT |
| POST | `/api/seller/forgot-password` | No | Generate & "send" OTP |
| POST | `/api/seller/verify-otp` | No | Verify OTP |
| POST | `/api/seller/reset-password` | No (requires prior OTP verify) | Update password |
| GET | `/api/seller/dashboard` | Yes (Bearer token) | Get dashboard data |

## Testing with Thunder Client

### 1. Register
`POST http://localhost:5000/api/seller/register`
```json
{
  "name": "John Doe",
  "email": "john@shop.com",
  "username": "johndoe",
  "password": "Test@123",
  "confirmPassword": "Test@123",
  "phone": "9876543210"
}
```
Returns seller data + JWT token. `email` and `username` must each be unique —
registering with either one already in use returns a `409` with a message
identifying which field conflicted. `password` and `confirmPassword` must
match, or the request is rejected with a `400`.

### 2. Login
`POST http://localhost:5000/api/seller/login`
```json
{
  "email": "john@shop.com",
  "password": "Test@123"
}
```
Returns JWT token. Copy this for the dashboard request.

### 3. Forgot Password
`POST http://localhost:5000/api/seller/forgot-password`
```json
{
  "email": "john@shop.com"
}
```
Response includes the OTP directly (for local testing only — in
production this would be emailed/texted, not returned in the response).
It's also logged to your server console.

### 4. Verify OTP
`POST http://localhost:5000/api/seller/verify-otp`
```json
{
  "email": "john@shop.com",
  "otp": "123456"
}
```

### 5. Reset Password
`POST http://localhost:5000/api/seller/reset-password`
```json
{
  "email": "john@shop.com",
  "newPassword": "NewPass@123"
}
```
Only works after `verify-otp` has succeeded (enforced via the
`isOtpVerified` flag on the seller document).

### 6. Dashboard (Protected)
`GET http://localhost:5000/api/seller/dashboard`
Add header:
```
Authorization: Bearer <token from login>
```

---

## API Endpoints — User Login

A separate, later-assigned task: **User Login API only** (no user
signup/register endpoint — that's out of scope for this task).
Authentication supports **username or email**, verified via OTP.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/user/login/request-otp` | Authenticate identifier (username or email), send OTP |
| POST | `/api/user/login/verify-otp` | Verify OTP, authenticate user, return JWT |

### Response cases

| Case | Status | Message |
|---|---|---|
| OTP sent successfully | 200 | "OTP sent successfully" |
| Invalid username/email | 404 | "Invalid username or email. No account found" |
| Login success | 200 | "Login successful" + JWT |
| Invalid OTP | 400 | "Invalid OTP. Please try again" |
| Expired OTP | 400 | "OTP has expired. Please request a new OTP" |
| Missing fields | 400 | "Please provide your username or email" / "...username/email and the OTP" |

### Creating a test user (since there's no register endpoint in scope)

```
node seed/createTestUser.js
```
This is a standalone script — **not** an API route, not reachable over
HTTP. It inserts one test user directly into MongoDB:
```
username: testuser
email: testuser@example.com
```

### Testing with Thunder Client

**1. Request OTP — by username**
`POST http://localhost:5000/api/user/login/request-otp`
```json
{ "identifier": "testuser" }
```

**1b. Request OTP — by email (same endpoint)**
```json
{ "identifier": "testuser@example.com" }
```
Returns the OTP directly for local testing (remove once a real SMS/email
service is wired up).

**2. Invalid username/email**
```json
{ "identifier": "doesnotexist" }
```
Expect `404`.

**3. Verify with wrong OTP**
`POST http://localhost:5000/api/user/login/verify-otp`
```json
{ "identifier": "testuser", "otp": "000000" }
```
Expect `400` — "Invalid OTP."

**4. Verify with correct OTP**
```json
{ "identifier": "testuser", "otp": "<OTP from step 1>" }
```
Expect `200`, `"Login successful"`, user data, and a JWT.

**5. Expired OTP** — wait past `OTP_EXPIRES_MINUTES` (default 10 min)
after requesting, then verify — expect `400` — "OTP has expired."

---

## API Endpoints — Feature Flags (Dashboard Card Visibility)

Controls whether the four dashboard status cards (Total Revenue, Total
Orders, Total Stores, Total Delivered) are shown, **without deleting
their code**. The frontend fetches the flags once and conditionally
renders each card.

| Method | Endpoint | Auth Required | Purpose |
|---|---|---|---|
| GET | `/api/flags` | No | Get all flags as `{ key: true/false }` |
| PATCH | `/api/flags/:key` | Yes (Bearer token) | Toggle one flag on/off |

### 1. Seed the four cards (run once)
```
node seedFlags.js
```
Inserts (or updates) these four documents, all starting `enabled: false`:
```
totalRevenue, totalOrders, totalStores, totalDelivered
```
Safe to re-run — it upserts, so it won't create duplicates.

### 2. Get all flags
`GET http://localhost:5000/api/flags`

Response:
```json
{
  "success": true,
  "data": {
    "totalRevenue": false,
    "totalOrders": false,
    "totalStores": false,
    "totalDelivered": false
  }
}
```

### 3. Toggle a flag (e.g. turn Total Revenue back on)
`PATCH http://localhost:5000/api/flags/totalRevenue`
Header: `Authorization: Bearer <token from seller login>`
Body:
```json
{ "enabled": true }
```
Response:
```json
{
  "success": true,
  "message": "Flag 'totalRevenue' updated",
  "data": { "key": "totalRevenue", "enabled": true, ... }
}
```
Call `GET /api/flags` again to confirm `totalRevenue` is now `true`.

### Frontend usage pattern
```jsx
{flags.totalRevenue && <RevenueCard data={revenueData} />}
```
No card component is deleted — each is just wrapped in a condition
driven by data instead of code.

---

## Notes for Mentor Review

**Seller module:**
- **Why JWT?** Stateless authentication — no session storage needed on
  the server; the token itself proves identity on each request.
- **Why bcrypt?** Passwords are hashed with a salt before saving, so
  even a database leak doesn't expose plain-text passwords.
- **Why OTP?** Adds a second verification step before allowing a
  password reset, so knowing the email alone isn't enough.
- **Why Mongoose?** Gives schema validation, easy querying, and a
  clean model layer on top of MongoDB's driver.
- **OTP flow safety:** the `reset-password` endpoint checks an
  `isOtpVerified` flag that's only set true by `verify-otp`, and is
  reset to false after a successful password change — so a stale OTP
  can't be reused to reset the password twice.

**User Login module:**
- **Why `select: false` on otp/otpExpiry?** Same convention as the
  Seller model — hidden from normal queries by default, explicitly
  opted into only in `verify-otp`.
- **Why is OTP cleared after successful verification?** Prevents reuse
  of the same OTP for a second login attempt.
- **Why a single `identifier` field?** Matches the requirement that
  authentication supports both username and email — the query uses
  `$or` to match either field in one lookup.
- **Why no register endpoint?** Assigned scope was "user login API
  only." The seed script exists purely so the login flow has an
  account to test against, without building signup functionality that
  wasn't asked for.
- **Why merged into this project instead of a separate service?** Both
  modules share the same MongoDB connection, JWT setup, and OTP
  utilities — running them as one Express app avoids duplicating
  `config/db.js`, `utils/generateOTP.js`, and `utils/generateToken.js`,
  and means only one `npm run dev` / one port to manage.
