const express = require("express");
const router = express.Router();

const {
  createBankDetails,
  getBankDetails,
  updateBankDetails,
} = require("../controllers/bankDetailsController");
const { protect } = require("../../seller/middleware/authMiddleware");

router.post("/", protect, createBankDetails);
router.get("/", protect, getBankDetails);
router.put("/", protect, updateBankDetails);

module.exports = router;
