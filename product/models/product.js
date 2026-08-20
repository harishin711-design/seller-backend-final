const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    // NOTE: "productName" from the Seller Inventory spec maps to this
    // existing field — same concept, no duplicate field added.
    name: {
      type: String,
      required: [true, "Product name is required"],
      trim: true,
    },
    // Full hierarchy chain. categoryId/subcategoryId are new — added
    // for the Seller Inventory module's create/edit form. subSubCategoryId
    // already existed and covers the spec's "subsubcategoryId".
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
    subSubCategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SubSubcategory",
      required: [true, "Sub-subcategory is required"],
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      required: [true, "Seller is required"],
    },
    // Kept for backward compatibility with the existing public catalog
    // route, which returns whatever is in this field. No longer
    // required at the schema level — the Inventory controller sets
    // this automatically from actualPrice on create/update.
    price: {
      type: Number,
    },
    actualPrice: {
      type: Number,
      required: [true, "Actual price is required"],
    },
    discountPrice: {
      type: Number,
      default: null,
    },
    // NOTE: "quantity" from the Seller Inventory spec maps to this
    // existing field — same concept, no duplicate field added.
    stock: {
      type: Number,
      default: 0,
    },
    size: {
      type: String,
      default: "",
      trim: true,
    },
    color: {
      type: String,
      default: "",
      trim: true,
    },
    brand: {
      type: String,
      default: "",
      trim: true,
    },
    returnStatus: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    images: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    // Added for Phase 11 dashboard product-view statistics. Defaults
    // to 0 for every product, existing and new. NOTE: nothing in the
    // current project increments this yet — there is no public
    // "view a single product" endpoint in scope to attach an
    // increment call to. The field exists and is safe to read/report
    // on now; wiring up the actual increment is a separate, later
    // task once that endpoint exists.
    viewCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);
