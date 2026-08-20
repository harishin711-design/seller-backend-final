const mongoose = require("mongoose");
const Order = require("../models/order");

// ------------------------------------------------------------------
// @route   GET /api/orders
// @desc    Get all orders belonging to the logged-in seller, newest
//          first. Kept minimal on purpose — order creation belongs
//          to a customer-facing checkout flow, which is out of scope
//          for this dashboard task. This listing endpoint exists so
//          the folder structure is a real, usable module rather than
//          an empty shell, and so sellers can inspect their own
//          orders directly if needed, separate from the aggregated
//          statistics on the dashboard overview.
// @access  Private
// ------------------------------------------------------------------
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ sellerId: req.seller._id }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      message: "Orders fetched successfully",
      data: orders,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching orders",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/orders/:orderId
// @desc    Get a single order belonging to the logged-in seller.
// @access  Private
// ------------------------------------------------------------------
const getOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id",
      });
    }

    const order = await Order.findById(orderId);

    if (!order || order.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Order fetched successfully",
      data: order,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching order",
      error: error.message,
    });
  }
};

module.exports = {
  getMyOrders,
  getOrderById,
};
