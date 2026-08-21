const mongoose = require("mongoose");

// Field names map directly to the approved Phase 15 UI:
//   Contact Details -> fullName, phone, alternatePhone
//   Address          -> flatNumber, addressLine, city, pincode, district,
//                        state, landmark
//   Address Type     -> addressType (Home / Office / Others)
const addressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
    },
    fullName: {
      type: String,
      required: [true, "Full name is required"],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
    },
    alternatePhone: {
      type: String,
      default: "",
      trim: true,
    },
    flatNumber: {
      type: String,
      required: [true, "Flat number / house number is required"],
      trim: true,
    },
    addressLine: {
      type: String,
      required: [true, "Full address is required"],
      trim: true,
    },
    city: {
      type: String,
      required: [true, "City / town is required"],
      trim: true,
    },
    pincode: {
      type: String,
      required: [true, "Pin code is required"],
      trim: true,
    },
    district: {
      type: String,
      required: [true, "District is required"],
      trim: true,
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
    },
    landmark: {
      type: String,
      default: "",
      trim: true,
    },
    addressType: {
      type: String,
      enum: ["Home", "Office", "Others"],
      required: [true, "Address type is required"],
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Address", addressSchema);
