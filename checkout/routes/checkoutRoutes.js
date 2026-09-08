const express = require("express");
const router = express.Router();

const { checkout } = require("../controllers/checkoutController");
const { protect } = require("../../user/middleware/userAuthMiddleware");

// Phase 17 — single endpoint, user-auth only. Placing an order is
// exclusively a customer action; no seller-auth path exists here.
router.post("/", protect, checkout);

module.exports = router;
