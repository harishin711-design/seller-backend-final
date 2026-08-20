const express = require("express");
const router = express.Router();

const {
  registerSeller,
  loginSeller,
  forgotPassword,
  verifyOtp,
  resetPassword,
  getDashboard,
} = require("../controllers/sellerController");

const { protect } = require("../middleware/authMiddleware");

// Public routes
router.post("/register", registerSeller);
router.post("/login", loginSeller);
router.post("/forgot-password", forgotPassword);
router.post("/verify-otp", verifyOtp);
router.post("/reset-password", resetPassword);

// Protected route — requires valid JWT in Authorization header
router.get("/dashboard", protect, getDashboard);

module.exports = router;
