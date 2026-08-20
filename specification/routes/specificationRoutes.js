const express = require("express");
const router = express.Router();

const {
  createSpecification,
  getSpecification,
  updateSpecification,
  deleteSpecification,
} = require("../controllers/specificationController");
const { protect } = require("../../seller/middleware/authMiddleware");

router.post("/:productId", protect, createSpecification);
router.get("/:productId", protect, getSpecification);
router.put("/:productId", protect, updateSpecification);
router.delete("/:productId", protect, deleteSpecification);

module.exports = router;
