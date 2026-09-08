const mongoose = require("mongoose");
const Order = require("../models/order");
const Payment = require("../../payment/models/payment");

// Kept in a separate file from orderController.js on purpose — that
// file is seller-auth only (req.seller). This one is user-auth only
// (req.user). Neither file mixes the two auth types, matching the
// project's existing convention of never combining seller- and
// user-facing logic in one controller.

// Joins each order with its own Payment record so paymentMethod/
// paymentStatus can be shown safely — Payment remains the single
// source of truth for that data, never duplicated onto Order.
const attachPaymentInfo = async (orders) => {
  const orderIds = orders.map((order) => order._id);
  const payments = await Payment.find({ orderId: { $in: orderIds } });
  const paymentByOrderId = new Map(payments.map((p) => [p.orderId.toString(), p]));

  return orders.map((order) => {
    const payment = paymentByOrderId.get(order._id.toString());
    return {
      ...order.toObject(),
      paymentMethod: payment ? payment.paymentMethod : null,
      paymentStatus: payment ? payment.paymentStatus : null,
    };
  });
};

// ------------------------------------------------------------------
// @route   GET /api/user/orders
// @desc    Get all orders placed by the logged-in user, newest first,
//          each joined with its own Payment for method/status display.
// @access  Private (user)
// ------------------------------------------------------------------
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ customerId: req.user._id }).sort({ createdAt: -1 });
    const data = await attachPaymentInfo(orders);

    return res.status(200).json({
      success: true,
      message: "Orders fetched successfully",
      data,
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
// @route   GET /api/user/orders/:orderId
// @desc    Get a single order belonging to the logged-in user.
// @access  Private (user)
// ------------------------------------------------------------------
const getMyOrderById = async (req, res) => {
  try {
    const { orderId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order id",
      });
    }

    const order = await Order.findOne({ _id: orderId, customerId: req.user._id });

    // Not found at all, OR belongs to a different user — both return
    // 404, same ownership-check pattern used for addresses/products.
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    const [data] = await attachPaymentInfo([order]);

    return res.status(200).json({
      success: true,
      message: "Order fetched successfully",
      data,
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
  getMyOrderById,
};
