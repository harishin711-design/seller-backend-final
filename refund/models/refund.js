const mongoose = require("mongoose");
const { REASON_KEYS, isValidReasonSubReasonPair } = require("../constants/returnReasons");

// Phase 18 — pickup address snapshot, same field shape as
// order/models/order.js's deliveryAddressSchema (copied, not
// referenced/shared, so this model has no compile-time dependency on
// the order module — matches how Order itself snapshots Address rather
// than referencing it). Not required at the schema level: existing
// pre-Phase-18 Refund documents have no pickup address and must remain
// saveable by the existing seller processRefund() flow.
const pickupAddressSchema = new mongoose.Schema(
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

// Phase 18 — safe-to-display refund destination only. Deliberately has
// NO field for a raw bank account number or raw UPI ID anywhere in
// this schema — accountLast4 / maskedUpiId are the only persisted
// representations, computed once by the controller at request-creation
// time. Mirrors the existing bank/models/bankDetails.js precedent of
// never persisting a raw account number.
const refundDestinationSchema = new mongoose.Schema(
  {
    accountHolderName: { type: String, trim: true },
    bankName: { type: String, trim: true },
    ifscCode: { type: String, trim: true, uppercase: true },
    accountLast4: { type: String, trim: true },
    maskedUpiId: { type: String, trim: true },
  },
  { _id: false }
);

const refundSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: [true, "Order is required"],
    },
    // References the specific line item's subdocument _id within
    // Order.items — a refund is always against one product line, not
    // the whole order at once.
    orderItemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Order item is required"],
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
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
    reason: {
      type: String,
      required: [true, "Reason is required"],
      trim: true,
      // Phase 18 — constrained to the six locked reason values, but
      // ONLY for brand-new documents or when reason is itself being
      // changed. Existing seeded Refund documents (created before this
      // locked list existed, with arbitrary free-text reasons) must
      // stay saveable through the existing seller processRefund() flow,
      // which calls refund.save() to change status/amounts without
      // touching reason at all — re-validating their old reason text
      // against the new enum on every such save would break that flow
      // for unrelated reasons.
      validate: {
        validator: function (value) {
          if (!this.isNew && !this.isModified("reason")) return true;
          return REASON_KEYS.includes(value);
        },
        message: () => `reason must be one of: ${REASON_KEYS.join(", ")}`,
      },
    },
    // Phase 18 — optional; validated as belonging to `reason` under the
    // same isNew/isModified guard as reason above, for the same
    // pre-existing-document compatibility reason.
    subReason: {
      type: String,
      trim: true,
      validate: {
        validator: function (value) {
          if (!this.isNew && !this.isModified("subReason")) return true;
          if (value === undefined || value === null) return true;
          return isValidReasonSubReasonPair(this.reason, value);
        },
        message: "subReason does not belong to the selected reason",
      },
    },
    // Phase 18 — "return" default keeps this backward-compatible with
    // every existing Refund document, which are all implicitly returns
    // (exchange didn't exist as a concept before this phase).
    requestedAction: {
      type: String,
      enum: ["return", "exchange"],
      default: "return",
    },
    // Phase 18 — deliberately no `default`, so the field is legitimately
    // absent (undefined) for exchange requests per LOCKED BUSINESS
    // RULES §5, and for every pre-Phase-18 document. Required-for-return
    // is enforced by the validator below, guarded to new documents only
    // so old seeded records (no refundMethod at all) don't fail
    // validation on an unrelated processRefund() save.
    refundMethod: {
      type: String,
      enum: {
        values: ["balance", "upi", "bank"],
        message: "refundMethod must be one of: balance, upi, bank",
      },
      validate: {
        validator: function (value) {
          if (!this.isNew) return true;
          if (this.requestedAction === "return") {
            return value === "balance" || value === "upi" || value === "bank";
          }
          return true; // exchange: optional, per LOCKED BUSINESS RULES §5
        },
        message: 'refundMethod is required and must be one of balance, upi, bank when requestedAction is "return"',
      },
    },
    // Phase 18 — snapshot of Order.deliveryAddress taken at request
    // creation, same "copy not reference" pattern Order itself uses for
    // Address. Not required at schema level for the same pre-existing-
    // document compatibility reason as above.
    pickupAddress: {
      type: pickupAddressSchema,
      default: undefined,
    },
    // Phase 18 — safe-to-display destination only; see
    // refundDestinationSchema comment above for what is deliberately
    // never stored here.
    refundDestination: {
      type: refundDestinationSchema,
      default: undefined,
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "processed"],
      default: "pending",
    },
    refundAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    shippingAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    additionalCharges: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRefundAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    internalNote: {
      type: String,
      default: "",
      trim: true,
    },
    processedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Refund", refundSchema);
