const express = require("express");
const router = express.Router();

const {
  getSubcategoriesByCategory,
  createSubcategory,
  updateSubcategory,
  deleteSubcategory,
} = require("../controllers/subcategoryController");
const { protect } = require("../../seller/middleware/authMiddleware");

// Public — customer-facing subcategory listing
// Existing (query string) — unchanged
router.get("/", getSubcategoriesByCategory);
// New (Phase 3 — cascading dropdown, path param)
router.get("/:categoryId", getSubcategoriesByCategory);

// Protected — only an authenticated seller can create/edit/delete subcategories
router.post("/", protect, createSubcategory);
router.put("/:id", protect, updateSubcategory);
router.delete("/:id", protect, deleteSubcategory);

module.exports = router;
