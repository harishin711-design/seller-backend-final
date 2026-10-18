const mongoose = require("mongoose");

// Phase 19 — one row per (userId, productId) pair. Viewing the same
// product again updates the existing row's viewedAt rather than
// inserting a duplicate, so a user's history never accumulates
// unbounded repeat entries for one product. Guest views (no user
// token) never create a row here at all — see
// product/controllers/productController.js's viewProduct, which only
// ever calls into this collection when req.user has been set by
// user/middleware/userAuthMiddleware.js's optionalUserAuth.
const recentlyViewedSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    viewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Enforces exactly one row per user+product at the database level —
// re-viewing the same product updates viewedAt on the existing row
// (see recordView in ../controllers/recentlyViewedController.js)
// instead of ever creating a second row for the same pair.
recentlyViewedSchema.index({ userId: 1, productId: 1 }, { unique: true });

module.exports = mongoose.model("RecentlyViewed", recentlyViewedSchema);
