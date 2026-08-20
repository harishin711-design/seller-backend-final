const express = require("express");
const router = express.Router();

const {
  requestOtp,
  verifyOtp,
  resendOtp,
} = require("../controllers/userAuthController");

// Matches the three screens in the Figma flow:
// User Login (enter identifier) -> OTP Verification -> Verify
router.post("/login/request-otp", requestOtp);
router.post("/login/verify-otp", verifyOtp);
router.post("/login/resend-otp", resendOtp);

module.exports = router;
