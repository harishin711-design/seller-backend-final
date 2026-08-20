const mongoose = require("mongoose");

const subSubcategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Sub-subcategory name is required"],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, "Slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    // Both refs are stored (not just subcategory) so the full chain can
    // be read back in a single query without an extra lookup through
    // Subcategory -> Category. Consistency between the two (this
    // subcategory must actually belong to this category) is enforced
    // wherever SubSubcategory documents are created/updated — see
    // note in the controller/README; no write endpoint exists yet in
    // this task's scope, so there's nothing to enforce it against yet.
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      required: [true, "Category is required"],
    },
    subcategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subcategory",
      required: [true, "Subcategory is required"],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SubSubcategory", subSubcategorySchema);
