const express = require("express");
const router = express.Router();

const {
  createAdvertisement,
  listMyAdvertisements,
  updateAdvertisementStatus,
  removeAdvertisement,
} = require("../controllers/advertisementController");
const { protect } = require("../../seller/middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

// Wraps multer so its errors (unsupported file type, more than one
// file, file too large) come back in the project's standard
// { success, message } format instead of Express's default error
// page — same wrapper pattern as
// product/routes/productRoutes.js's handleImageUpload.
const handleMediaUpload = (req, res, next) => {
  upload.single("media")(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || "Error uploading media",
      });
    }
    next();
  });
};

// All routes are seller-only (existing seller/middleware/authMiddleware
// protect) — no user token can reach any endpoint here.
router.post("/", protect, handleMediaUpload, createAdvertisement);
router.get("/", protect, listMyAdvertisements);
router.put("/:id/status", protect, updateAdvertisementStatus);
router.delete("/:id", protect, removeAdvertisement);

module.exports = router;
