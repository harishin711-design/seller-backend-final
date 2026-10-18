const mongoose = require("mongoose");

// Seller Dashboard -> Advertisement Module (new).
// One document per created advertisement. "Remove" is a soft action —
// see status below — the document is never deleted from MongoDB, per
// the approved scope.
const advertisementSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      required: [true, "Seller is required"],
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category is required"],
    },
    subcategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subcategory",
      required: [true, "Subcategory is required"],
    },
    // Phase 21 — same convention as Product.categoryLevel. Default
    // "subSubCategory" is the original 3-level behavior; "subcategory"
    // is for advertisements on products assigned directly to a
    // Subcategory (no sub-subcategory).
    categoryLevel: {
      type: String,
      enum: ["subSubCategory", "subcategory"],
      default: "subSubCategory",
    },
    // Required only at "subSubCategory" level; must stay empty at
    // "subcategory" level.
    subSubCategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SubSubcategory",
      default: null,
      required: [
        function () {
          return this.categoryLevel !== "subcategory";
        },
        "Sub-subcategory is required",
      ],
      validate: {
        validator: function (value) {
          return this.categoryLevel !== "subcategory" || value === null || value === undefined;
        },
        message: "Sub-subcategory must be empty when categoryLevel is subcategory",
      },
    },
    // Phase 21 — which of the product's category paths this
    // advertisement was validated against: "primary" (the product's
    // own path) or "secondary" (one of its ProductCategoryLinks).
    // Always derived by the controller, never taken from the request.
    // NOTE: advertisements created before this field existed have no
    // stored sourceLink at all; queries that mean "primary" must use
    // { sourceLink: { $ne: "secondary" } } so those still count.
    sourceLink: {
      type: String,
      enum: ["primary", "secondary"],
      default: "primary",
    },
    // The ProductCategoryLink a "secondary" advertisement matched;
    // always null for "primary".
    categoryLinkId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductCategoryLink",
      default: null,
      validate: {
        validator: function (value) {
          const hasLink = value !== null && value !== undefined;
          return this.sourceLink === "secondary" ? hasLink : !hasLink;
        },
        message: "categoryLinkId must be set for secondary advertisements and empty for primary ones",
      },
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    adType: {
      type: String,
      enum: ["weekend_sale", "monthly_sale", "seasonal_sale"],
      required: [true, "Ad type is required"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    // Relative/public path only (e.g. "uploads/advertisements/<file>"),
    // matching the convention used by Product.images — never an
    // absolute filesystem path.
    media: {
      type: String,
      required: [true, "Media is required"],
    },
    // Always derived server-side from the uploaded file's actual
    // mimetype in the controller — never taken from client input.
    mediaType: {
      type: String,
      enum: ["image", "video"],
      required: [true, "Media type is required"],
    },
    // "removed" is the soft-remove state — see
    // advertisement/controllers/advertisementController.js's
    // removeAdvertisement, which sets this instead of deleting the
    // document.
    status: {
      type: String,
      enum: ["active", "paused", "removed"],
      default: "active",
    },
  },
  { timestamps: true }
);

// Phase 21 — supports the later "can't delete a category link while a
// non-removed advertisement uses it" lookup.
advertisementSchema.index({ categoryLinkId: 1, status: 1 });

module.exports = mongoose.model("Advertisement", advertisementSchema);
