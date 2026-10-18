const express = require("express");
const router = express.Router();

const {
  requestOtp,
  verifyOtp,
  resendOtp,
  getMyProfile,
} = require("../controllers/userAuthController");
const { protect } = require("../middleware/userAuthMiddleware");

// Matches the three screens in the Figma flow:
// User Login (enter identifier) -> OTP Verification -> Verify
router.post("/login/request-otp", requestOtp);
router.post("/login/verify-otp", verifyOtp);
router.post("/login/resend-otp", resendOtp);

// Phase 19 — buyer's own profile (landing page profile menu). Mounted
// under /api/user, same as the login routes above, so this resolves
// to GET /api/user/profile. A literal segment distinct from every
// other /api/user/<segment> mount (cart, addresses, checkout, orders,
// returns, recently-viewed) — no route-collision concern.
router.get("/profile", protect, getMyProfile);

module.exports = router;
