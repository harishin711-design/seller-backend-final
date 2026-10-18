const mongoose = require("mongoose");
const fs = require("fs");
const Advertisement = require("../models/advertisement");
const Product = require("../../product/models/product");
const ProductCategoryLink = require("../../productCategoryLink/models/productCategoryLink");
const upload = require("../middleware/uploadMiddleware");
const {
  parseCategoryLevel,
  validateCategoryPath,
  samePath,
} = require("../../shared/utils/categoryPath");

const ALLOWED_AD_TYPES = ["weekend_sale", "monthly_sale", "seasonal_sale"];
const ALLOWED_STATUS_UPDATES = ["active", "paused"];

// Kept verbatim — Phase 20 Newman assertions depend on this exact text.
const PRODUCT_PATH_MISMATCH_MESSAGE =
  "Product's category, subcategory and sub-subcategory must match the submitted values";

// Deletes a file multer has already written to disk — used when the
// upload must be rejected AFTER multer has run (validation failure
// further down the request), so no orphaned file is left behind. Same
// pattern as product/controllers/productController.js's
// cleanupUploadedFiles, adapted for a single file instead of an array.
const cleanupUploadedFile = (file) => {
  if (!file) return;
  fs.unlink(file.path, () => {}); // best-effort cleanup, ignore errors
};

// Derives mediaType from the actual uploaded file's mimetype — never
// from any client-supplied field, per the approved scope ("Never
// trust a client-provided mediaType"). fileFilter in
// advertisement/middleware/uploadMiddleware.js already restricts
// uploads to these exact mime types, so an unmatched mimetype here
// should not be reachable in practice; it is still handled explicitly
// rather than assumed.
const deriveMediaType = (mimetype) => {
  if (upload.ALLOWED_IMAGE_MIME_TYPES.includes(mimetype)) return "image";
  if (upload.ALLOWED_VIDEO_MIME_TYPES.includes(mimetype)) return "video";
  return null;
};

// ------------------------------------------------------------------
// @route   POST /api/seller/advertisements
// @desc    Create a new advertisement for the logged-in seller,
//          against one of that seller's own products, with exactly
//          one media file (image or video).
// @access  Private (seller)
// ------------------------------------------------------------------
const createAdvertisement = async (req, res) => {
  try {
    const {
      categoryId,
      subcategoryId,
      subSubCategoryId,
      productId,
      adType,
      description,
      categoryLevel,
    } = req.body;
    // sourceLink / categoryLinkId are deliberately NOT read from the
    // request — the controller derives them from the matched path
    // below (same rule as mediaType), so a client can't pick a link.

    // Phase 21 — categoryLevel is optional. Omitted => "subSubCategory",
    // which keeps every check and message below exactly as before.
    const levelResult = parseCategoryLevel(categoryLevel);
    if (!levelResult.ok) {
      cleanupUploadedFile(req.file);
      return res.status(levelResult.status).json({
        success: false,
        message: levelResult.message,
      });
    }
    const level = levelResult.level;

    if (level === "subcategory") {
      // Advertisement for a product assigned directly to a Subcategory.
      // A sub-subcategory sent anyway is rejected, never ignored.
      if (subSubCategoryId !== undefined) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: "subSubCategoryId must not be provided when categoryLevel is subcategory",
        });
      }

      if (!categoryId || !subcategoryId || !productId || !adType || !description) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: "Please provide categoryId, subcategoryId, productId, adType and description",
        });
      }

      if (
        !mongoose.Types.ObjectId.isValid(categoryId) ||
        !mongoose.Types.ObjectId.isValid(subcategoryId) ||
        !mongoose.Types.ObjectId.isValid(productId)
      ) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId, subcategoryId or productId",
        });
      }
    } else {
      if (
        !categoryId ||
        !subcategoryId ||
        !subSubCategoryId ||
        !productId ||
        !adType ||
        !description
      ) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message:
            "Please provide categoryId, subcategoryId, subSubCategoryId, productId, adType and description",
        });
      }

      if (
        !mongoose.Types.ObjectId.isValid(categoryId) ||
        !mongoose.Types.ObjectId.isValid(subcategoryId) ||
        !mongoose.Types.ObjectId.isValid(subSubCategoryId) ||
        !mongoose.Types.ObjectId.isValid(productId)
      ) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId, subcategoryId, subSubCategoryId or productId",
        });
      }
    }

    if (!ALLOWED_AD_TYPES.includes(adType)) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: `adType must be one of: ${ALLOWED_AD_TYPES.join(", ")}`,
      });
    }

    const trimmedDescription =
      typeof description === "string" ? description.trim() : "";
    if (!trimmedDescription) {
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: "Description must not be empty",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload one media file (image or video)",
      });
    }

    // Category -> Subcategory (-> SubSubcategory at leaf level) chain
    // validation — same queries, status codes and messages as before,
    // via the shared helper (shared/utils/categoryPath.js).
    const chain = await validateCategoryPath({
      categoryId,
      subcategoryId,
      subSubCategoryId,
      categoryLevel: level,
    });
    if (!chain.ok) {
      cleanupUploadedFile(req.file);
      return res.status(chain.status).json({
        success: false,
        message: chain.message,
      });
    }

    // Product must exist AND belong to the authenticated seller — both
    // "doesn't exist" and "belongs to another seller" return the same
    // 404, matching the non-leaking ownership convention used
    // throughout this project (e.g. getMyProductById/updateProduct).
    const product = await Product.findById(productId);
    if (
      !product ||
      product.sellerId.toString() !== req.seller._id.toString()
    ) {
      cleanupUploadedFile(req.file);
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // The submitted path (including its categoryLevel) must equal either
    // the product's own stored PRIMARY path, or one of this product's
    // SECONDARY paths (a ProductCategoryLink owned by the same seller).
    // sourceLink / categoryLinkId are derived here from what actually
    // matched — never from the request. Null-safe: a subcategory-level
    // path has no subSubCategoryId and is never .toString()-ed.
    let sourceLink = "primary";
    let categoryLinkId = null;

    const matchesPrimaryPath = samePath(
      { categoryLevel: level, categoryId, subcategoryId, subSubCategoryId },
      {
        categoryLevel: product.categoryLevel,
        categoryId: product.categoryId,
        subcategoryId: product.subcategoryId,
        subSubCategoryId: product.subSubCategoryId,
      }
    );

    if (!matchesPrimaryPath) {
      const link = await ProductCategoryLink.findOne({
        productId: product._id,
        sellerId: req.seller._id,
        categoryId,
        subcategoryId,
        categoryLevel: level,
        subSubCategoryId: level === "subcategory" ? null : subSubCategoryId,
      });

      if (!link) {
        cleanupUploadedFile(req.file);
        return res.status(400).json({
          success: false,
          message: PRODUCT_PATH_MISMATCH_MESSAGE,
        });
      }

      sourceLink = "secondary";
      categoryLinkId = link._id;
    }

    const mediaType = deriveMediaType(req.file.mimetype);
    if (!mediaType) {
      // Defensive only — fileFilter should already have rejected
      // anything that reaches here with an unrecognized mimetype.
      cleanupUploadedFile(req.file);
      return res.status(400).json({
        success: false,
        message: "Unsupported media type",
      });
    }

    const advertisement = await Advertisement.create({
      sellerId: req.seller._id,
      categoryId,
      subcategoryId,
      categoryLevel: level,
      subSubCategoryId: level === "subcategory" ? null : subSubCategoryId,
      sourceLink,
      categoryLinkId,
      productId,
      adType,
      description: trimmedDescription,
      media: `uploads/advertisements/${req.file.filename}`,
      mediaType,
    });

    return res.status(201).json({
      success: true,
      message: "Advertisement created successfully",
      data: advertisement,
    });
  } catch (error) {
    cleanupUploadedFile(req.file);
    return res.status(500).json({
      success: false,
      message: "Server error while creating advertisement",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/seller/advertisements
// @desc    List the logged-in seller's own advertisements, newest
//          first. Removed advertisements are excluded by default —
//          "Remove" is a soft status change, not a delete, but the
//          normal seller list should not surface them.
// @access  Private (seller)
// ------------------------------------------------------------------
const listMyAdvertisements = async (req, res) => {
  try {
    const advertisements = await Advertisement.find({
      sellerId: req.seller._id,
      status: { $ne: "removed" },
    })
      .sort({ createdAt: -1 })
      .populate({
        path: "productId",
        select: "name images actualPrice discountPrice status",
      });

    return res.status(200).json({
      success: true,
      message: "Advertisements fetched successfully",
      data: advertisements,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching advertisements",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/seller/advertisements/:id/status
// @desc    Pause an active advertisement or resume a paused one.
//          Only "active"/"paused" are accepted here — "removed" must
//          go through DELETE below, never this endpoint.
// @access  Private (seller)
// ------------------------------------------------------------------
const updateAdvertisementStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid advertisement id",
      });
    }

    if (!status || !ALLOWED_STATUS_UPDATES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'status must be either "active" or "paused"',
      });
    }

    const advertisement = await Advertisement.findById(id);
    if (
      !advertisement ||
      advertisement.sellerId.toString() !== req.seller._id.toString()
    ) {
      return res.status(404).json({
        success: false,
        message: "Advertisement not found",
      });
    }

    // A removed advertisement is treated as terminal — this endpoint
    // only ever toggles active/paused, so a removed ad cannot be
    // silently revived through it. Not explicitly stated in the
    // approved scope; flagged as an assumption in the implementation
    // report.
    if (advertisement.status === "removed") {
      return res.status(400).json({
        success: false,
        message: "This advertisement has been removed and cannot be reactivated",
      });
    }

    advertisement.status = status;
    await advertisement.save();

    return res.status(200).json({
      success: true,
      message: "Advertisement status updated successfully",
      data: {
        advertisementId: advertisement._id,
        status: advertisement.status,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating advertisement status",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/seller/advertisements/:id
// @desc    Soft-remove an advertisement — sets status to "removed"
//          and saves. The document is never deleted from MongoDB.
// @access  Private (seller)
// ------------------------------------------------------------------
const removeAdvertisement = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid advertisement id",
      });
    }

    const advertisement = await Advertisement.findById(id);
    if (
      !advertisement ||
      advertisement.sellerId.toString() !== req.seller._id.toString()
    ) {
      return res.status(404).json({
        success: false,
        message: "Advertisement not found",
      });
    }

    advertisement.status = "removed";
    await advertisement.save();

    return res.status(200).json({
      success: true,
      message: "Advertisement removed successfully",
      data: {
        advertisementId: advertisement._id,
        status: advertisement.status,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while removing advertisement",
      error: error.message,
    });
  }
};

module.exports = {
  createAdvertisement,
  listMyAdvertisements,
  updateAdvertisementStatus,
  removeAdvertisement,
};
