const mongoose = require("mongoose");

// Phase 21 — a SECONDARY category path for a seller's product. The
// product's own categoryId/subcategoryId/subSubCategoryId stay its one
// primary path; each document here lists the same product under one
// additional path. Same categoryLevel convention as Product and
// Advertisement.
const productCategoryLinkSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    // Stored copy of the owning seller (same pattern Specification
    // uses) so every seller-side lookup can be scoped by it directly.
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
  },
  { timestamps: true }
);

// The same product can't be linked to the exact same path twice. A
// subcategory-level link stores subSubCategoryId: null, so two identical
// subcategory-level links collide, while a subcategory-level link and a
// leaf-level link under the same subcategory do not.
productCategoryLinkSchema.index(
  { productId: 1, categoryId: 1, subcategoryId: 1, subSubCategoryId: 1 },
  { unique: true }
);
// For later browse lookups ("which products are linked under X").
productCategoryLinkSchema.index({ categoryId: 1, subcategoryId: 1, subSubCategoryId: 1 });

module.exports = mongoose.model("ProductCategoryLink", productCategoryLinkSchema);
