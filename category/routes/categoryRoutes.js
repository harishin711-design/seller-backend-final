const express = require("express");
const router = express.Router();

const {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/categoryController");
const { protect } = require("../../seller/middleware/authMiddleware");

// Public — customer-facing category listing
router.get("/", getAllCategories);

// Protected — only an authenticated seller can create/edit/delete categories
router.post("/", protect, createCategory);
router.put("/:id", protect, updateCategory);
router.delete("/:id", protect, deleteCategory);

module.exports = router;
