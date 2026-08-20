const express = require("express");
const router = express.Router();

const {
  createBusinessInfo,
  getBusinessInfo,
  updateBusinessInfo,
} = require("../controllers/businessInfoController");
const { protect } = require("../../seller/middleware/authMiddleware");

router.post("/", protect, createBusinessInfo);
router.get("/", protect, getBusinessInfo);
router.put("/", protect, updateBusinessInfo);

module.exports = router;
