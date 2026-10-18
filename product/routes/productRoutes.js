const express = require("express");
const router = express.Router();

const {
  browsePublicProducts,
  searchProducts,
  createProduct,
  getMyProducts,
  getMyProductById,
  updateProduct,
  deleteProduct,
  uploadProductImages,
  viewProduct,
} = require("../controllers/productController");
const {
  createCategoryLink,
  listCategoryLinks,
  deleteCategoryLink,
} = require("../../productCategoryLink/controllers/productCategoryLinkController");
const { protect } = require("../../seller/middleware/authMiddleware");
const { optionalUserAuth } = require("../../user/middleware/userAuthMiddleware");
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

// Public — customer-facing product browsing (Phase 16 subSubCategoryId
// behavior, unchanged; Phase 19 adds categoryId/hasDiscount/sort)
router.get("/", browsePublicProducts);

// Public — records a real product view (Phase 11 view-tracking mechanism).
// Phase 19 — optionalUserAuth identifies a logged-in user (never a
// seller) for Recently Viewed, without requiring a token; guests are
// unaffected. Must stay before "/:id" below (literal segment).
router.get("/view/:id", optionalUserAuth, viewProduct);

// Public — Phase 19 keyword search. Literal segment, must be
// registered before the protected "/:id" route below so "/search"
// isn't swallowed by it.
router.get("/search", searchProducts);

// Protected — Seller Inventory CRUD (Phase 1, unchanged)
router.post("/", protect, createProduct);
router.get("/my", protect, getMyProducts);
router.get("/:id", protect, getMyProductById);
router.put("/:id", protect, updateProduct);
router.delete("/:id", protect, deleteProduct);

// Protected — Product Image Upload (Phase 2, new)
router.post("/:id/images", protect, handleImageUpload, uploadProductImages);

// Phase 21 — secondary category paths (ProductCategoryLink). One more
// path segment than "/:id", so no ordering conflict with the routes above.
router.post("/:id/category-links", protect, createCategoryLink);
router.get("/:id/category-links", listCategoryLinks); // public
router.delete("/:id/category-links/:linkId", protect, deleteCategoryLink);

module.exports = router;
