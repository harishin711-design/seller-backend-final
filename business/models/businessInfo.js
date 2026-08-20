const mongoose = require("mongoose");

const businessInfoSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      required: true,
      unique: true,
    },
    businessPersonName: {
      type: String,
      required: [true, "Business person name is required"],
      trim: true,
    },
    businessName: {
      type: String,
      required: [true, "Business name is required"],
      trim: true,
    },
    personalContactNumber: {
      type: String,
      required: [true, "Personal contact number is required"],
      trim: true,
    },
    businessContactNumber: {
      type: String,
      required: [true, "Business contact number is required"],
      trim: true,
    },
    businessType: {
      type: String,
      required: [true, "Business type is required"],
      trim: true,
    },
    businessTaxId: {
      type: String,
      required: [true, "Business tax ID is required"],
      trim: true,
    },
    addressLine1: {
      type: String,
      required: [true, "Address line 1 is required"],
      trim: true,
    },
    addressLine2: {
      type: String,
      trim: true,
      default: "",
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
    },
    country: {
      type: String,
      required: [true, "Country is required"],
      trim: true,
    },
    pincode: {
      type: String,
      required: [true, "Pincode is required"],
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("BusinessInfo", businessInfoSchema);
