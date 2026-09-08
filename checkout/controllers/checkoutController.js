const mongoose = require("mongoose");
const Cart = require("../../cart/models/cart");
const Product = require("../../product/models/product");
const Address = require("../../address/models/address");
const Order = require("../../order/models/order");
const Payment = require("../../payment/models/payment");

const ALLOWED_PAYMENT_METHODS = ["cod", "upi", "card"];

// Same "effective selling price" rule Cart already uses — discountPrice
// wins when set (non-null), otherwise actualPrice. Duplicated here
// (rather than imported from cartController, which doesn't export it)
// so checkout's own price derivation is self-contained and never
// trusts a client-sent price.
const getEffectivePrice = (product) =>
  product.discountPrice !== null && product.discountPrice !== undefined
    ? product.discountPrice
    : product.actualPrice;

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

// Copies only the fields an order's address snapshot is allowed to
// carry — explicitly excludes isDefault, which is a property of the
// user's address book, not of this historical order.
const buildDeliveryAddressSnapshot = (address) => {
  const snapshot = {};
  ADDRESS_SNAPSHOT_FIELDS.forEach((field) => {
    snapshot[field] = address[field];
  });
  return snapshot;
};

// Restores stock for every item this checkout attempt had already
// decremented, in the event a later item fails the guarded decrement
// or a later step (Order/Payment creation) fails. Best-effort — logs
// but does not throw, so the caller's own error response still goes
// out even if a rollback write hiccups.
const restoreDecrementedStock = async (decrementedStock) => {
  await Promise.all(
    decrementedStock.map(({ productId, quantity }) =>
      Product.findByIdAndUpdate(productId, { $inc: { stock: quantity } }).catch((err) => {
        console.error(
          `Stock rollback failed for product ${productId} (+${quantity}): ${err.message}`
        );
      })
    )
  );
};

// ------------------------------------------------------------------
// @route   POST /api/user/checkout
// @desc    Place an order from the logged-in user's active cart items.
//          Validates address ownership and payment method, re-derives
//          every price/stock/seller from the live Product (never
//          trusts the cart or the request body for these), splits the
//          cart into one Order (+ one Payment) per distinct seller,
//          and only clears the ordered cart items after everything
//          else has fully succeeded.
//
//          No MongoDB transactions are used (not guaranteed available
//          in this deployment) — instead: (1) validate everything
//          read-only first, (2) atomically decrement stock for every
//          item across all seller groups with a guarded
//          findOneAndUpdate (stock >= quantity), rolling back any
//          already-decremented items if one fails, (3) create
//          Order+Payment per seller group inside a try/catch that on
//          failure deletes whatever Orders/Payments this attempt
//          already created AND restores all decremented stock, (4)
//          only then remove the ordered items from the cart.
//
//          Never reads cardNumber/cvv/expiry/upiId from the request —
//          those fields are simply never destructured, so they are
//          never stored or logged anywhere.
// @access  Private (user)
// ------------------------------------------------------------------
const checkout = async (req, res) => {
  try {
    const { addressId, paymentMethod } = req.body;

    // ---- 1. Cart must exist and have active items ----
    // Sorted by updatedAt so this is deterministic even if more than
    // one Cart document exists for this userId (e.g. a stale/duplicate
    // cart from an earlier test) — always resolves to the most
    // recently touched one, i.e. the one addToCart/updateQuantity just
    // wrote to. getOrCreateCart() in cartController.js doesn't need
    // this itself since it only ever creates a cart when none exists;
    // this is purely defensive on the read side.
    const cart = await Cart.findOne({ userId: req.user._id }).sort({ updatedAt: -1 });
    const activeItems = cart ? cart.items.filter((item) => item.status === "active") : [];

    if (activeItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Your cart is empty",
      });
    }

    // ---- 2. Address must be valid and owned by this user ----
    if (!addressId || !mongoose.Types.ObjectId.isValid(addressId)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid addressId",
      });
    }

    const address = await Address.findOne({ _id: addressId, userId: req.user._id });
    if (!address) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    // ---- 3. Payment method must be one of the supported values ----
    if (!paymentMethod || !ALLOWED_PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        message: `paymentMethod must be one of: ${ALLOWED_PAYMENT_METHODS.join(", ")}`,
      });
    }

    // ---- 4. Re-validate every cart item against the live Product ----
    // Never trusts cart-cached data — re-reads each product fresh so
    // stock/status/price changes since the item was added are caught
    // here rather than corrupting the order.
    const validatedItems = [];
    for (const item of activeItems) {
      const product = await Product.findById(item.productId);

      if (!product) {
        return res.status(400).json({
          success: false,
          message: "One or more products in your cart are no longer available",
        });
      }

      if (product.status !== "active") {
        return res.status(400).json({
          success: false,
          message: `"${product.name}" is currently unavailable and cannot be ordered`,
        });
      }

      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        return res.status(400).json({
          success: false,
          message: `Invalid quantity for "${product.name}"`,
        });
      }

      if (item.quantity > product.stock) {
        return res.status(400).json({
          success: false,
          message: `Only ${product.stock} unit(s) of "${product.name}" are in stock`,
        });
      }

      validatedItems.push({
        productId: product._id,
        productName: product.name,
        quantity: item.quantity,
        price: getEffectivePrice(product),
        sellerId: product.sellerId,
      });
    }

    // ---- 5. Group validated items by seller — one Order per seller ----
    const groupsBySeller = new Map();
    validatedItems.forEach((item) => {
      const key = item.sellerId.toString();
      if (!groupsBySeller.has(key)) {
        groupsBySeller.set(key, { sellerId: item.sellerId, items: [] });
      }
      groupsBySeller.get(key).items.push(item);
    });

    // ---- 6. Guarded atomic stock decrement, all items, before any Order/Payment exists ----
    const decrementedStock = [];
    for (const item of validatedItems) {
      const updatedProduct = await Product.findOneAndUpdate(
        { _id: item.productId, status: "active", stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { new: true }
      );

      if (!updatedProduct) {
        // Someone else bought the remaining stock between validation
        // and this decrement — roll back everything already
        // decremented in this attempt and stop. No Order/Payment has
        // been created yet, and the cart is untouched.
        await restoreDecrementedStock(decrementedStock);
        return res.status(409).json({
          success: false,
          message: `Stock is no longer available for "${item.productName}". Please review your cart and try again`,
        });
      }

      decrementedStock.push({ productId: item.productId, quantity: item.quantity });
    }

    // ---- 7. Create one Order + one Payment per seller group ----
    const createdOrderIds = [];
    const createdPaymentIds = [];
    const responseOrders = [];
    const deliveryAddress = buildDeliveryAddressSnapshot(address);

    try {
      for (const group of groupsBySeller.values()) {
        const totalAmount = group.items.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        );

        const order = await Order.create({
          sellerId: group.sellerId,
          customerId: req.user._id,
          items: group.items.map(({ productId, productName, quantity, price }) => ({
            productId,
            productName,
            quantity,
            price,
          })),
          totalAmount,
          orderStatus: "pending",
          deliveryAddress,
        });
        createdOrderIds.push(order._id);

        const payment = await Payment.create({
          orderId: order._id,
          sellerId: group.sellerId,
          customerId: req.user._id,
          amount: totalAmount,
          paymentMethod,
          // Always pending in this phase, for every payment method
          // including COD — nothing in the project yet marks a real
          // payment as completed, and inventing that would be faking
          // payment gateway behavior that doesn't exist.
          paymentStatus: "pending",
          paidAt: null,
        });
        createdPaymentIds.push(payment._id);

        responseOrders.push({
          orderId: order._id,
          sellerId: order.sellerId,
          orderStatus: order.orderStatus,
          paymentMethod: payment.paymentMethod,
          paymentStatus: payment.paymentStatus,
          items: order.items,
          totalAmount: order.totalAmount,
          deliveryAddress: order.deliveryAddress,
          platformFee: 0,
        });
      }
    } catch (creationError) {
      // Roll back everything this attempt created — any Orders/Payments
      // already written, plus all decremented stock — so a mid-way
      // failure never leaves partial checkout state behind.
      await Promise.all([
        Order.deleteMany({ _id: { $in: createdOrderIds } }),
        Payment.deleteMany({ _id: { $in: createdPaymentIds } }),
        restoreDecrementedStock(decrementedStock),
      ]);

      return res.status(500).json({
        success: false,
        message: "Server error while placing your order",
        error: creationError.message,
      });
    }

    // ---- 8. Only now clear the ordered (active) cart items ----
    // Saved-for-later items are left untouched, same rule as the
    // existing clearCart endpoint.
    cart.items = cart.items.filter((item) => item.status !== "active");
    await cart.save();

    return res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: { orders: responseOrders },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error during checkout",
      error: error.message,
    });
  }
};

module.exports = { checkout };
