const express = require("express");
const router = express.Router();

const { getMyOrders, getOrderById } = require("../controllers/orderController");
const { protect } = require("../../seller/middleware/authMiddleware");

router.get("/", protect, getMyOrders);
router.get("/:orderId", protect, getOrderById);

module.exports = router;
