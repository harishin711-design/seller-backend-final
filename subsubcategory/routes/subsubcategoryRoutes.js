const express = require("express");
const router = express.Router();

const {
  getSubSubcategoriesBySubcategory,
  createSubSubcategory,
  updateSubSubcategory,
  deleteSubSubcategory,
} = require("../controllers/subsubcategoryController");
const { protect } = require("../../seller/middleware/authMiddleware");

// Public — customer-facing sub-subcategory listing
// Existing (query string) — unchanged
router.get("/", getSubSubcategoriesBySubcategory);
// New (Phase 3 — cascading dropdown, path param)
router.get("/:subcategoryId", getSubSubcategoriesBySubcategory);

// Protected — only an authenticated seller can create/edit/delete sub-subcategories
router.post("/", protect, createSubSubcategory);
router.put("/:id", protect, updateSubSubcategory);
router.delete("/:id", protect, deleteSubSubcategory);

module.exports = router;
