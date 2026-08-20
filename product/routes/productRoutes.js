const express = require("express");
const router = express.Router();

const {
  getProductsBySubSubCategory,
  createProduct,
  getMyProducts,
  getMyProductById,
  updateProduct,
  deleteProduct,
  uploadProductImages,
  viewProduct,
} = require("../controllers/productController");
const { protect } = require("../../seller/middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

// Wraps multer so its errors (invalid file type, too many files) come
// back in the project's standard { success, message } format instead
// of Express's default error page.
const handleImageUpload = (req, res, next) => {
  upload.array("images", 10)(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || "Error uploading images",
      });
    }
    next();
  });
};

// Public — customer-facing product listing by sub-subcategory (existing, unchanged)
router.get("/", getProductsBySubSubCategory);

// Public — records a real product view (Phase 11 view-tracking mechanism, new)
router.get("/view/:id", viewProduct);

// Protected — Seller Inventory CRUD (Phase 1, unchanged)
router.post("/", protect, createProduct);
router.get("/my", protect, getMyProducts);
router.get("/:id", protect, getMyProductById);
router.put("/:id", protect, updateProduct);
router.delete("/:id", protect, deleteProduct);

// Protected — Product Image Upload (Phase 2, new)
router.post("/:id/images", protect, handleImageUpload, uploadProductImages);

module.exports = router;
