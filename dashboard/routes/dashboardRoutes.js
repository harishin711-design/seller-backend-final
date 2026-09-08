const express = require("express");
const router = express.Router();

const {
  getDashboardProfile,
  getDashboardBusiness,
  getDashboardBank,
  getDashboardSettings,
  getDashboardInventory,
  editProduct,
  updateListingStatus,
  getInventoryStatistics,
  getDashboardOverview,
  getSalesReport,
} = require("../controllers/dashboardController");
const { protect } = require("../../seller/middleware/authMiddleware");

// Reused directly from their owning modules — no duplicate business
// logic written for these two PUT routes, just re-exposed under the
// dashboard's own path per the mentor's route-structure requirement.
const { updateBankDetails } = require("../../bank/controllers/bankDetailsController");
const { changePassword } = require("../../seller/controllers/sellerController");

router.get("/profile", protect, getDashboardProfile);
router.get("/business", protect, getDashboardBusiness);
router.get("/bank", protect, getDashboardBank);
router.get("/settings", protect, getDashboardSettings);
// Phase 11 — combined dashboard overview
router.get("/overview", protect, getDashboardOverview);

// Phase 9 — statistics is a distinct literal path from "/inventory",
// no route-ordering concern either way.
router.get("/inventory/statistics", protect, getInventoryStatistics);
// Phase 17 — seller Sales Report, reads existing Order/Payment/Refund
router.get("/sales-report", protect, getSalesReport);
// Phase 4 (unchanged when no query params) + Phase 8 (optional filters)
router.get("/inventory", protect, getDashboardInventory);

router.put("/bank", protect, updateBankDetails);
router.put("/change-password", protect, changePassword);
router.put("/product/:productId", protect, editProduct);
// Phase 7 — distinct path from "/product/:productId" (one extra segment)
router.put("/product/:productId/status", protect, updateListingStatus);

module.exports = router;
