const mongoose = require("mongoose");

const kycSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      required: true,
      unique: true,
    },
    idProof: {
      type: String,
      required: [true, "ID proof is required"],
    },
    businessProof: {
      type: String,
      default: null,
    },
    additionalDocument: {
      type: String,
      default: null,
    },
    individualSeller: {
      type: Boolean,
      default: false,
    },
    confirmation: {
      type: Boolean,
      required: [true, "Confirmation is required"],
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Kyc", kycSchema);
