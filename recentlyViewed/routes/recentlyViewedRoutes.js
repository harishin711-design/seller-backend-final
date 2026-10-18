const express = require("express");
const router = express.Router();

const { getMyRecentlyViewed } = require("../controllers/recentlyViewedController");
const { protect } = require("../../user/middleware/userAuthMiddleware");

// Retrieval only — writes happen exclusively inside
// product/controllers/productController.js's viewProduct, never here.
router.get("/", protect, getMyRecentlyViewed);

module.exports = router;
