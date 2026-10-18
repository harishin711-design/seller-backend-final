const mongoose = require("mongoose");
const Refund = require("../models/refund");
const Order = require("../../order/models/order");
const Product = require("../../product/models/product");
const User = require("../../user/models/user");

// Refund requests are NOT created by an endpoint in this phase — per
// the task scope, refund creation belongs to a customer-facing flow
// that hasn't been built yet. These endpoints are read/process only.
// To test Phase 12/13, refund + order documents need to be inserted
// directly (e.g. via Compass), the same way category/product test
// data was seeded earlier in this project.
//
// Phase 18 update: refund creation now exists at
// refund/controllers/customerReturnController.js (user-auth only,
// mounted at /api/user/returns). No changes were needed in THIS file —
// getSellerRefunds/getRefundById already return the full Refund
// document (no .select() projection anywhere below), so the new
// reason/subReason/requestedAction/refundMethod/refundDestination/
// pickupAddress/totalRefundAmount fields are already included in their
// responses automatically. refundDestination never holds a raw account
// number or raw UPI id in the first place (see
// refund/models/refund.js), so nothing further needs to be redacted
// here before it reaches the seller.

const ALLOWED_REFUND_STATUSES = ["pending", "approved", "rejected", "processed"];

// Which status transitions are allowed. "processed" and "rejected"
// are terminal — once there, no further status change is accepted.
const ALLOWED_TRANSITIONS = {
  pending: ["approved", "rejected"],
  approved: ["processed", "rejected"],
  rejected: [],
  processed: [],
};

// ------------------------------------------------------------------
// PHASE 12
// @route   GET /api/seller/dashboard/refunds
// @desc    List all refund requests belonging to the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const getSellerRefunds = async (req, res) => {
  try {
    const refunds = await Refund.find({ sellerId: req.seller._id }).sort({
      requestedAt: -1,
    });

    return res.status(200).json({
      success: true,
      message: "Refund requests fetched successfully",
      data: refunds,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching refund requests",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// PHASE 12
// @route   GET /api/seller/dashboard/refunds/:refundId
// @desc    Get one refund request with related order/product/customer
//          info the frontend needs (order details, product name,
//          customer name/email), so the UI doesn't need three
//          separate round-trips.
// @access  Private
// ------------------------------------------------------------------
const getRefundById = async (req, res) => {
  try {
    const { refundId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(refundId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid refund id",
      });
    }

    const refund = await Refund.findById(refundId);

    if (!refund || refund.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Refund request not found",
      });
    }

    const [order, product, customer] = await Promise.all([
      Order.findById(refund.orderId),
      Product.findById(refund.productId),
      User.findById(refund.customerId),
    ]);

    const orderItem = order
      ? order.items.find((item) => item._id.toString() === refund.orderItemId.toString())
      : null;

    return res.status(200).json({
      success: true,
      message: "Refund request fetched successfully",
      data: {
        refund,
        order: order
          ? {
              orderId: order._id,
              orderStatus: order.orderStatus,
              totalAmount: order.totalAmount,
              orderDate: order.createdAt,
            }
          : null,
        orderItem: orderItem || null,
        product: product ? { productId: product._id, name: product.name } : null,
        customer: customer
          ? { customerId: customer._id, name: customer.name, email: customer.email }
          : null,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching refund request",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// PHASE 13
// @route   PUT /api/seller/dashboard/refunds/:refundId
// @desc    Process a refund — update status, amounts, internal note.
// @access  Private
// ------------------------------------------------------------------
const processRefund = async (req, res) => {
  try {
    const { refundId } = req.params;
    const { status, refundAmount, shippingAmount, additionalCharges, totalRefundAmount, internalNote } =
      req.body;

    if (!mongoose.Types.ObjectId.isValid(refundId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid refund id",
      });
    }

    const refund = await Refund.findById(refundId);

    if (!refund || refund.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Refund request not found",
      });
    }

    // Validate status + transition, if a new status was sent.
    if (status !== undefined) {
      if (!ALLOWED_REFUND_STATUSES.includes(status)) {
        return res.status(400).json({
          success: false,
          message: `status must be one of: ${ALLOWED_REFUND_STATUSES.join(", ")}`,
        });
      }

      const allowedNextStatuses = ALLOWED_TRANSITIONS[refund.status];
      if (status !== refund.status && !allowedNextStatuses.includes(status)) {
        return res.status(409).json({
          success: false,
          message: `Cannot change refund status from "${refund.status}" to "${status}"`,
        });
      }
    }

    // Validate numeric amount fields, if sent.
    for (const [fieldName, value] of Object.entries({
      refundAmount,
      shippingAmount,
      additionalCharges,
      totalRefundAmount,
    })) {
      if (value !== undefined && (typeof value !== "number" || value < 0 || Number.isNaN(value))) {
        return res.status(400).json({
          success: false,
          message: `${fieldName} must be a non-negative number`,
        });
      }
    }

    if (refundAmount !== undefined) refund.refundAmount = refundAmount;
    if (shippingAmount !== undefined) refund.shippingAmount = shippingAmount;
    if (additionalCharges !== undefined) refund.additionalCharges = additionalCharges;

    // ------------------------------------------------------------
    // ASSUMPTION (explicitly stated, since the business rule wasn't
    // fully specified):
    //
    //   totalRefundAmount = refundAmount + shippingAmount + additionalCharges
    //
    // Rationale: totalRefundAmount represents the TOTAL money handed
    // back to the customer, not a net-of-costs figure. refundAmount
    // is what the product itself is worth; shippingAmount is the
    // return/original shipping cost being refunded on top of that
    // (e.g. a free return policy); additionalCharges covers any
    // extra compensation the seller chooses to add (goodwill credit,
    // etc.). All three are amounts flowing TO the customer, so they
    // are summed, not subtracted from one another. If the actual
    // business rule differs (e.g. shipping should be deducted because
    // it was never charged to the customer in the first place), this
    // is the one place to change — the calculation is centralized
    // here, not duplicated anywhere else.
    //
    // An explicit totalRefundAmount in the request always overrides
    // this calculation, so a seller can hand-correct a specific case
    // without fighting the auto-calculation.
    // ------------------------------------------------------------
    if (totalRefundAmount !== undefined) {
      refund.totalRefundAmount = totalRefundAmount;
    } else if (
      refundAmount !== undefined ||
      shippingAmount !== undefined ||
      additionalCharges !== undefined
    ) {
      refund.totalRefundAmount = refund.refundAmount + refund.shippingAmount + refund.additionalCharges;
    }

    if (internalNote !== undefined) refund.internalNote = internalNote;

    if (status !== undefined) {
      refund.status = status;
      if (status === "processed") {
        refund.processedAt = new Date();
      }
    }

    await refund.save();

    return res.status(200).json({
      success: true,
      message: "Refund request updated successfully",
      data: refund,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while processing refund",
      error: error.message,
    });
  }
};

module.exports = {
  getSellerRefunds,
  getRefundById,
  processRefund,
};
