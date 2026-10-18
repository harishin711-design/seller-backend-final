const mongoose = require("mongoose");
const Refund = require("../models/refund");
const Order = require("../../order/models/order");
const { RETURN_REASONS, REASON_KEYS, isValidReasonSubReasonPair } = require("../constants/returnReasons");

// Kept in a separate file from refund/controllers/refundController.js on
// purpose — that file is seller-auth only (req.seller) and read/process
// only. This one is user-auth only (req.user) and is the only place a
// Refund document is ever created. Matches the project's existing
// convention of never combining seller- and user-facing logic in one
// controller (see order/controllers/customerOrderController.js).

// A request blocks a new one for the same order item while it's in any
// of these statuses. A previously "rejected" request does NOT block —
// the customer may submit again. Per LOCKED BUSINESS RULES §3.
const BLOCKING_STATUSES = ["pending", "approved", "processed"];

const ALLOWED_REQUESTED_ACTIONS = ["return", "exchange"];
const ALLOWED_REFUND_METHODS = ["balance", "upi", "bank"];

const ADDRESS_SNAPSHOT_FIELDS = [
  "fullName",
  "phone",
  "alternatePhone",
  "flatNumber",
  "addressLine",
  "city",
  "pincode",
  "district",
  "state",
  "landmark",
  "addressType",
];

// Same snapshot pattern checkout/controllers/checkoutController.js uses
// for Order.deliveryAddress — copies only the known field list, never
// the whole document, and never a live Address reference.
//
// Returns null if the order has no deliveryAddress at all. This is a
// real, pre-existing state in this project: Order.deliveryAddress only
// became a required field in Phase 17, and Mongoose only enforces
// `required` on save/validate — not on read — so a legacy Order
// document written before that field existed (or inserted directly,
// bypassing the model) loads back with deliveryAddress: undefined
// rather than being rejected. Every caller below must treat a null
// return as "no pickup address on record", never crash on it, and
// never fall back to inventing or looking up an address.
const buildPickupAddressSnapshot = (order) => {
  if (!order.deliveryAddress) return null;
  const snapshot = {};
  ADDRESS_SNAPSHOT_FIELDS.forEach((field) => {
    snapshot[field] = order.deliveryAddress[field];
  });
  return snapshot;
};

// Masks a UPI id for safe display/storage — keeps the first 2 chars of
// the local part, replaces the rest with asterisks, keeps the handle
// (the part after "@") intact so the destination is still recognizable
// without ever persisting the full raw value. Returns null if the input
// doesn't look like a UPI id at all (no "@").
const maskUpiId = (upiId) => {
  if (typeof upiId !== "string" || !upiId.includes("@")) return null;
  const [local, handle] = upiId.split("@");
  if (!local || !handle) return null;
  const visible = local.slice(0, 2);
  const maskedLen = Math.max(local.length - visible.length, 3);
  return `${visible}${"*".repeat(maskedLen)}@${handle}`;
};

// Last 4 digits only — never persists or returns the full account
// number. Strips whitespace first so "1234 5678 9012" behaves the same
// as "123456789012".
const lastFourDigits = (accountNumber) => {
  const digitsOnly = String(accountNumber).replace(/\s+/g, "");
  return digitsOnly.slice(-4);
};

// Finds the order (must belong to req.user) and the specific line item
// within it, in one place — every endpoint below needs exactly this
// same ownership + item-belongs-to-order check. Returns
// { status, message } on failure (caller returns that response as-is),
// or { order, orderItem } on success.
const resolveOwnedOrderItem = async (orderId, orderItemId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(orderId) || !mongoose.Types.ObjectId.isValid(orderItemId)) {
    return { status: 400, message: "Invalid orderId or orderItemId" };
  }

  const order = await Order.findOne({ _id: orderId, customerId: userId });
  if (!order) {
    return { status: 404, message: "Order not found" };
  }

  const orderItem = order.items.find((item) => item._id.toString() === orderItemId);
  if (!orderItem) {
    return { status: 404, message: "Order item not found" };
  }

  return { order, orderItem };
};

// ------------------------------------------------------------------
// @route   GET /api/user/returns/eligibility/:orderId/:orderItemId
// @desc    Report whether the logged-in user can open a return/exchange
//          request for this order line item — eligibility, an
//          order/item snapshot, the fixed reason list, the pickup
//          address that would be used, and any existing request that
//          would block a new one. Read-only, never creates anything.
// @access  Private (user)
// ------------------------------------------------------------------
const getEligibility = async (req, res) => {
  try {
    const { orderId, orderItemId } = req.params;

    const resolved = await resolveOwnedOrderItem(orderId, orderItemId, req.user._id);
    if (resolved.status) {
      return res.status(resolved.status).json({ success: false, message: resolved.message });
    }
    const { order, orderItem } = resolved;

    // Per LOCKED BUSINESS RULES §1 — delivered only, no return-window
    // duration, no deliveredAt. Eligibility is a single boolean check.
    const deliveredEligible = order.orderStatus === "delivered";

    const blockingRefund = await Refund.findOne({
      orderId: order._id,
      orderItemId: orderItem._id,
      status: { $in: BLOCKING_STATUSES },
    }).sort({ requestedAt: -1 });

    const pickupAddress = buildPickupAddressSnapshot(order);
    const hasPickupAddress = pickupAddress !== null;

    const eligible = deliveredEligible && !blockingRefund && hasPickupAddress;

    // Checked in this order — not-delivered and already-blocked are the
    // more common/expected ineligibility reasons, so they take priority
    // over the legacy-data case below.
    let ineligibleReason = null;
    if (!deliveredEligible) {
      ineligibleReason = `Order status is "${order.orderStatus}"; only delivered orders are eligible`;
    } else if (blockingRefund) {
      ineligibleReason = `A return/exchange request for this item already exists with status "${blockingRefund.status}"`;
    } else if (!hasPickupAddress) {
      // Legacy order predating Phase 17's Order.deliveryAddress field —
      // see buildPickupAddressSnapshot's comment. Not a bug in this
      // request; the order itself has no address to snapshot from.
      ineligibleReason =
        "This order has no delivery address on record (likely a legacy order created before Phase 17's Order.deliveryAddress field) and cannot be used to create a return/exchange request";
    }

    return res.status(200).json({
      success: true,
      message: "Eligibility checked successfully",
      data: {
        eligible,
        ineligibleReason,
        order: {
          orderId: order._id,
          orderStatus: order.orderStatus,
        },
        orderItem: {
          orderItemId: orderItem._id,
          productId: orderItem.productId,
          productName: orderItem.productName,
          quantity: orderItem.quantity,
          price: orderItem.price,
          lineTotal: orderItem.price * orderItem.quantity,
        },
        returnReasons: RETURN_REASONS,
        pickupAddress,
        blockingRequest: blockingRefund
          ? {
              refundId: blockingRefund._id,
              status: blockingRefund.status,
              requestedAction: blockingRefund.requestedAction,
              requestedAt: blockingRefund.requestedAt,
            }
          : null,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while checking return eligibility",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/user/returns
// @desc    Create a return/exchange request for one order line item.
//          Only reads orderId, orderItemId, reason, subReason,
//          requestedAction, refundMethod, refundDestination from the
//          request body — customerId, sellerId, productId, refund
//          amounts, pickupAddress, status and processedAt are always
//          server-derived and are never read from req.body, even if
//          present.
// @access  Private (user)
// ------------------------------------------------------------------
const createReturn = async (req, res) => {
  try {
    const { orderId, orderItemId, reason, subReason, requestedAction, refundMethod, refundDestination } =
      req.body;

    const resolved = await resolveOwnedOrderItem(orderId, orderItemId, req.user._id);
    if (resolved.status) {
      return res.status(resolved.status).json({ success: false, message: resolved.message });
    }
    const { order, orderItem } = resolved;

    // ---- Eligibility (§1) ----
    if (order.orderStatus !== "delivered") {
      return res.status(400).json({
        success: false,
        message: `Order status is "${order.orderStatus}"; only delivered orders are eligible for return/exchange`,
      });
    }

    // ---- Pickup address must exist on the order (see
    // buildPickupAddressSnapshot's comment) — checked up front, before
    // any further validation, so a legacy order predating Phase 17's
    // Order.deliveryAddress field is rejected cleanly rather than
    // crashing later when the snapshot would otherwise be built. Never
    // invents an address and never falls back to a live Address
    // document — this order simply cannot support a Phase 18 request.
    if (!order.deliveryAddress) {
      return res.status(400).json({
        success: false,
        message:
          "This order has no delivery address on record (likely a legacy order created before Phase 17's Order.deliveryAddress field) and cannot be used to create a return/exchange request",
      });
    }

    // ---- requestedAction (§4) ----
    if (!requestedAction || !ALLOWED_REQUESTED_ACTIONS.includes(requestedAction)) {
      return res.status(400).json({
        success: false,
        message: `requestedAction must be one of: ${ALLOWED_REQUESTED_ACTIONS.join(", ")}`,
      });
    }

    // ---- reason / subReason (§8) ----
    if (!reason || !REASON_KEYS.includes(reason)) {
      return res.status(400).json({
        success: false,
        message: `reason must be one of: ${REASON_KEYS.join(", ")}`,
      });
    }
    if (!subReason || !isValidReasonSubReasonPair(reason, subReason)) {
      return res.status(400).json({
        success: false,
        message: `subReason must be a valid sub-reason of "${reason}"`,
      });
    }

    // ---- Duplicate prevention (§3) ----
    const blockingRefund = await Refund.findOne({
      orderId: order._id,
      orderItemId: orderItem._id,
      status: { $in: BLOCKING_STATUSES },
    });
    if (blockingRefund) {
      return res.status(409).json({
        success: false,
        message: `A return/exchange request for this item already exists with status "${blockingRefund.status}"`,
      });
    }

    // ---- refundMethod (§5) ----
    if (requestedAction === "return") {
      if (!refundMethod || !ALLOWED_REFUND_METHODS.includes(refundMethod)) {
        return res.status(400).json({
          success: false,
          message: `refundMethod is required for return requests and must be one of: ${ALLOWED_REFUND_METHODS.join(", ")}`,
        });
      }
    } else if (refundMethod !== undefined && refundMethod !== null && !ALLOWED_REFUND_METHODS.includes(refundMethod)) {
      // Optional for exchange, but if the client does send one it must
      // still be a real value.
      return res.status(400).json({
        success: false,
        message: `refundMethod must be one of: ${ALLOWED_REFUND_METHODS.join(", ")}`,
      });
    }

    // ---- refundDestination (§5, §9) ----
    // No branch below ever stores a raw account number or raw UPI id,
    // and no branch ever logs req.body / refundDestination.
    let storedDestination;
    const effectiveMethod = requestedAction === "return" ? refundMethod : refundMethod || null;

    if (effectiveMethod === "bank") {
      const dest = refundDestination || {};
      const missing = ["accountHolderName", "bankName", "accountNumber", "ifscCode"].filter(
        (field) => !dest[field]
      );
      if (missing.length > 0) {
        return res.status(400).json({
          success: false,
          message: `refundDestination is missing required field(s): ${missing.join(", ")}`,
        });
      }
      storedDestination = {
        accountHolderName: dest.accountHolderName,
        bankName: dest.bankName,
        ifscCode: dest.ifscCode,
        accountLast4: lastFourDigits(dest.accountNumber),
        // accountNumber itself is intentionally never assigned here.
      };
    } else if (effectiveMethod === "upi") {
      const dest = refundDestination || {};
      const masked = maskUpiId(dest.upiId);
      if (!masked) {
        return res.status(400).json({
          success: false,
          message: "refundDestination.upiId is required and must be a valid UPI id for refundMethod \"upi\"",
        });
      }
      storedDestination = { maskedUpiId: masked };
      // dest.upiId itself is intentionally never assigned here.
    } else {
      // "balance" (label only, no wallet — §5), or no refundMethod at
      // all (exchange with none provided). Nothing sensitive to store.
      storedDestination = undefined;
    }

    // ---- Server-derived amount (§2) — never trusts a client value ----
    const derivedAmount = orderItem.price * orderItem.quantity;

    // ---- Pickup address snapshot (§7) — never from client input ----
    const pickupAddress = buildPickupAddressSnapshot(order);

    const refund = await Refund.create({
      orderId: order._id,
      orderItemId: orderItem._id,
      productId: orderItem.productId,
      sellerId: order.sellerId,
      customerId: req.user._id,
      reason,
      subReason,
      requestedAction,
      refundMethod: requestedAction === "return" ? refundMethod : refundMethod || undefined,
      refundDestination: storedDestination,
      pickupAddress,
      refundAmount: derivedAmount,
      shippingAmount: 0,
      additionalCharges: 0,
      totalRefundAmount: derivedAmount,
      status: "pending",
      requestedAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      message: "Return/exchange request submitted successfully",
      data: refund,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while submitting return/exchange request",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/user/returns
// @desc    List all return/exchange requests belonging to the logged-in
//          user, newest first.
// @access  Private (user)
// ------------------------------------------------------------------
const getMyReturns = async (req, res) => {
  try {
    const refunds = await Refund.find({ customerId: req.user._id }).sort({ requestedAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Return/exchange requests fetched successfully",
      data: refunds,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching return/exchange requests",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/user/returns/:refundId
// @desc    Get a single return/exchange request belonging to the
//          logged-in user. Same not-found-or-not-owned convention used
//          throughout the project (identical 404 either way).
// @access  Private (user)
// ------------------------------------------------------------------
const getMyReturnById = async (req, res) => {
  try {
    const { refundId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(refundId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid refund id",
      });
    }

    const refund = await Refund.findOne({ _id: refundId, customerId: req.user._id });

    if (!refund) {
      return res.status(404).json({
        success: false,
        message: "Return/exchange request not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Return/exchange request fetched successfully",
      data: refund,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching return/exchange request",
      error: error.message,
    });
  }
};

module.exports = {
  getEligibility,
  createReturn,
  getMyReturns,
  getMyReturnById,
};
