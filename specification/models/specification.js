const mongoose = require("mongoose");

const specificationSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
      unique: true, // enforces one specification document per product
    },
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      required: [true, "Seller is required"],
    },
    // Flexible, category-agnostic key/value fields (e.g. RAM/Storage for
    // Electronics, Fabric/Fit for Fashion, Material/Dimensions for Home)
    // — Mixed type so no schema change is needed as new categories with
    // different spec fields are added later.
    specifications: {
      type: mongoose.Schema.Types.Mixed,
      required: [true, "Specifications are required"],
      default: {},
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Specification", specificationSchema);
