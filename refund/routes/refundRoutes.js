const express = require("express");
const router = express.Router();

const { getSellerRefunds, getRefundById, processRefund } = require("../controllers/refundController");
const { protect } = require("../../seller/middleware/authMiddleware");

router.get("/", protect, getSellerRefunds);
router.get("/:refundId", protect, getRefundById);
router.put("/:refundId", protect, processRefund);

module.exports = router;
