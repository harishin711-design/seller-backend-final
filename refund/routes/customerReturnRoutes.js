const express = require("express");
const router = express.Router();

const {
  getEligibility,
  createReturn,
  getMyReturns,
  getMyReturnById,
} = require("../controllers/customerReturnController");
const { protect } = require("../../user/middleware/userAuthMiddleware");

// "/eligibility/:orderId/:orderItemId" is a distinct two-segment path
// from "/:refundId" below (one segment) — no route-ordering concern,
// same reasoning already used for dashboardRoutes.js's
// "/inventory/statistics" vs "/inventory".
router.get("/eligibility/:orderId/:orderItemId", protect, getEligibility);

router.post("/", protect, createReturn);
router.get("/", protect, getMyReturns);
router.get("/:refundId", protect, getMyReturnById);

module.exports = router;
