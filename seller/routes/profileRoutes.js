const express = require("express");
const router = express.Router();

const { getProfile, updateProfile } = require("../controllers/sellerController");
const { protect } = require("../middleware/authMiddleware");

// Both protected — "My Profile" is the logged-in seller's own record,
// identified via the same JWT-based protect middleware used by
// /api/seller/dashboard.
router.get("/", protect, getProfile);
router.put("/", protect, updateProfile);

module.exports = router;
