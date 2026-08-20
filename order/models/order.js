const mongoose = require("mongoose");

// Kept intentionally simple, per "do not over-engineer this model" —
// one Order belongs to exactly one seller (a multi-seller cart would
// be split into one Order per seller at checkout time, which is a
// frontend/checkout-flow concern, not something this schema needs to
// solve). items[] holds the individual product lines within that
// single-seller order, with a small snapshot of product info so the
// order still displays sensibly even if the product is later edited,
// deleted, or its price changes.
const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    productName: {
      type: String, // snapshot — survives future product edits/deletes
      required: [true, "Product name snapshot is required"],
    },
    quantity: {
      type: Number,
      required: [true, "Quantity is required"],
      min: 1,
    },
    price: {
      type: Number, // price at the time of the order, not the live product price
      required: [true, "Price is required"],
    },
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      required: [true, "Seller is required"],
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Customer is required"],
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: "Order must contain at least one item",
      },
    },
    totalAmount: {
      type: Number,
      required: [true, "Total amount is required"],
    },
    orderStatus: {
      type: String,
      enum: ["pending", "confirmed", "delivered", "cancelled"],
      default: "pending",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
