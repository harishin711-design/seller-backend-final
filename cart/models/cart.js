const mongoose = require("mongoose");

// One Cart document per user. Both "active" (in-cart) items and
// "saved for later" items live in the same items[] array,
// distinguished by `status` — this mirrors how Product already uses a
// status enum ("active"/"inactive") in this codebase, so save-for-later
// / move-back-to-cart is just a status flip rather than a second
// collection to keep in sync.
//
// Pricing is deliberately NOT stored/snapshotted here (unlike
// order.js, which snapshots productName/price because an order is a
// completed transaction). A cart is pre-checkout, so price, name and
// stock must always reflect the live Product — the controller derives
// them at read time instead of trusting a possibly-stale copy.
const cartItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: [1, "Quantity must be at least 1"],
    },
    status: {
      type: String,
      enum: ["active", "saved"], // active = in cart, saved = saved for later
      default: "active",
    },
  },
  { timestamps: true }
);

const cartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "User is required"],
      unique: true, // one cart per user
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Cart", cartSchema);
