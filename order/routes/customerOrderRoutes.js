const express = require("express");
const router = express.Router();

const { getMyOrders, getMyOrderById } = require("../controllers/customerOrderController");
const { protect } = require("../../user/middleware/userAuthMiddleware");

// Phase 17 — customer-facing order history. Deliberately a separate
// router from orderRoutes.js (seller-auth), mounted at its own path,
// so seller-auth and user-auth never share a router or controller.
router.get("/", protect, getMyOrders);
router.get("/:orderId", protect, getMyOrderById);

module.exports = router;
