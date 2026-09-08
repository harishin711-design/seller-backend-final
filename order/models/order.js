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
      // Price at the time of the order — the effective selling price
      // per unit, i.e. discountPrice when set (non-null), otherwise
      // actualPrice. Same "effective price" rule Cart already uses
      // (see cart/controllers/cartController.js getEffectivePrice),
      // just snapshotted here since an order is a completed
      // transaction and must not drift if the product's price changes
      // later. Not the live product price.
      type: Number,
      required: [true, "Price is required"],
    },
  },
  { _id: true }
);

// Snapshot of the delivery address at the time of checkout — a copy,
// not a reference, so the order still shows the correct address even
// if the customer later edits or deletes the Address document it came
// from. Deliberately excludes isDefault: that flag is a property of
// the user's address book, not of this order, and has no meaning
// once copied onto a historical record.
const deliveryAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    alternatePhone: { type: String, default: "" },
    flatNumber: { type: String, required: true },
    addressLine: { type: String, required: true },
    city: { type: String, required: true },
    pincode: { type: String, required: true },
    district: { type: String, required: true },
    state: { type: String, required: true },
    landmark: { type: String, default: "" },
    addressType: { type: String, enum: ["Home", "Office", "Others"], required: true },
  },
  { _id: false }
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
    // Phase 17 — address snapshot taken at checkout time. Required:
    // every order created going forward goes through checkout, which
    // always supplies one.
    deliveryAddress: {
      type: deliveryAddressSchema,
      required: [true, "Delivery address is required"],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
