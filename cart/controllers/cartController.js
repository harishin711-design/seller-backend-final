const mongoose = require("mongoose");
const Cart = require("../models/cart");
const Product = require("../../product/models/product");

// Derives the current selling price straight from the Product model —
// discountPrice wins when it's set (non-null), otherwise actualPrice.
// Cart never stores its own copy of price, so this always reflects
// whatever the seller has live right now.
const getEffectivePrice = (product) =>
  product.discountPrice !== null && product.discountPrice !== undefined
    ? product.discountPrice
    : product.actualPrice;

// Finds (or lazily creates) the single cart document for a user.
const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = await Cart.create({ userId, items: [] });
  }
  return cart;
};

// Shapes a cart document into the response payload: each item is
// joined with its live Product so name/price/stock/status are never
// stale. Items whose product no longer exists (deleted) are dropped
// from the output rather than crashing the response.
const buildCartResponse = async (cart) => {
  const productIds = cart.items.map((item) => item.productId);
  const products = await Product.find({ _id: { $in: productIds } });
  const productMap = new Map(products.map((p) => [p._id.toString(), p]));

  const shapeItem = (item) => {
    const product = productMap.get(item.productId.toString());
    if (!product) return null; // product was deleted — skip

    const unitPrice = getEffectivePrice(product);
    const inStock = product.status === "active" && product.stock >= item.quantity;

    return {
      itemId: item._id,
      productId: product._id,
      name: product.name,
      images: product.images,
      unitPrice,
      quantity: item.quantity,
      lineTotal: unitPrice * item.quantity,
      stock: product.stock,
      status: product.status, // product's own active/inactive status
      available: inStock, // false if product went inactive or stock dropped below the cart quantity
    };
  };

  const activeItems = cart.items
    .filter((item) => item.status === "active")
    .map(shapeItem)
    .filter(Boolean);

  const savedForLater = cart.items
    .filter((item) => item.status === "saved")
    .map(shapeItem)
    .filter(Boolean);

  // Price Details block for the cart UI. Never trusts client-sent
  // prices — everything here is recomputed from the live Product on
  // every read. Saved-for-later items are excluded on purpose (they
  // are filtered out of activeItems above already).
  //   subtotal    = sum(actualPrice x quantity)      — original/base price
  //   totalAmount = sum(effective selling price x quantity) — same as
  //                 the per-item lineTotal above (discountPrice wins
  //                 when set, else actualPrice)
  //   discount    = subtotal - totalAmount
  const subtotal = activeItems.reduce((sum, item) => {
    const product = productMap.get(item.productId.toString());
    return sum + product.actualPrice * item.quantity;
  }, 0);
  const totalAmount = activeItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const discount = subtotal - totalAmount;

  return {
    items: activeItems,
    savedForLater,
    summary: {
      activeItemCount: activeItems.length, // number of distinct active line items, not summed quantity
      subtotal,
      discount,
      totalAmount,
    },
  };
};

// ------------------------------------------------------------------
// @route   POST /api/user/cart/items
// @desc    Add a product to the logged-in user's cart. If the product
//          is already an active cart item, its quantity is
//          incremented instead of creating a duplicate entry.
// @access  Private (user)
// ------------------------------------------------------------------
const addToCart = async (req, res) => {
  try {
    const { productId, quantity } = req.body;
    const qtyToAdd = quantity !== undefined ? Number(quantity) : 1;

    if (!productId || !mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid productId",
      });
    }

    if (!Number.isInteger(qtyToAdd) || qtyToAdd < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number of at least 1",
      });
    }

    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    if (product.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "This product is currently unavailable and cannot be added to cart",
      });
    }

    const cart = await getOrCreateCart(req.user._id);

    const existingItem = cart.items.find(
      (item) =>
        item.status === "active" && item.productId.toString() === productId
    );

    const newQuantity = existingItem ? existingItem.quantity + qtyToAdd : qtyToAdd;

    if (newQuantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock} unit(s) of this product are in stock`,
      });
    }

    if (existingItem) {
      existingItem.quantity = newQuantity;
    } else {
      cart.items.push({ productId, quantity: qtyToAdd, status: "active" });
    }

    await cart.save();

    const data = await buildCartResponse(cart);
    return res.status(200).json({
      success: true,
      message: "Product added to cart",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while adding to cart",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/user/cart
// @desc    Get the logged-in user's cart (active items + saved for
//          later), with pricing derived live from the Product model.
// @access  Private (user)
// ------------------------------------------------------------------
const getMyCart = async (req, res) => {
  try {
    const cart = await getOrCreateCart(req.user._id);
    const data = await buildCartResponse(cart);

    return res.status(200).json({
      success: true,
      message: "Cart fetched successfully",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching cart",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/user/cart/items/:itemId
// @desc    Update the quantity of a cart item (active or saved).
// @access  Private (user)
// ------------------------------------------------------------------
const updateQuantity = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { quantity } = req.body;
    const newQuantity = Number(quantity);

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item id",
      });
    }

    if (!Number.isInteger(newQuantity) || newQuantity < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number of at least 1",
      });
    }

    const cart = await getOrCreateCart(req.user._id);
    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    const product = await Product.findById(item.productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product for this cart item no longer exists",
      });
    }

    if (product.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "This product is currently unavailable",
      });
    }

    if (newQuantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock} unit(s) of this product are in stock`,
      });
    }

    item.quantity = newQuantity;
    await cart.save();

    const data = await buildCartResponse(cart);
    return res.status(200).json({
      success: true,
      message: "Cart item quantity updated",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating cart item",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/user/cart/items/:itemId
// @desc    Remove a single item (active or saved) from the cart.
// @access  Private (user)
// ------------------------------------------------------------------
const removeItem = async (req, res) => {
  try {
    const { itemId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item id",
      });
    }

    const cart = await getOrCreateCart(req.user._id);
    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    item.deleteOne();
    await cart.save();

    const data = await buildCartResponse(cart);
    return res.status(200).json({
      success: true,
      message: "Item removed from cart",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while removing cart item",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/user/cart
// @desc    Clear all ACTIVE items from the cart. Saved-for-later items
//          are intentionally left untouched — "clear cart" empties
//          what you're about to buy, not the list you set aside.
// @access  Private (user)
// ------------------------------------------------------------------
const clearCart = async (req, res) => {
  try {
    const cart = await getOrCreateCart(req.user._id);
    cart.items = cart.items.filter((item) => item.status !== "active");
    await cart.save();

    const data = await buildCartResponse(cart);
    return res.status(200).json({
      success: true,
      message: "Cart cleared",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while clearing cart",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PATCH /api/user/cart/items/:itemId/save
// @desc    Move an active cart item to "saved for later".
// @access  Private (user)
// ------------------------------------------------------------------
const saveForLater = async (req, res) => {
  try {
    const { itemId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item id",
      });
    }

    const cart = await getOrCreateCart(req.user._id);
    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    item.status = "saved";
    await cart.save();

    const data = await buildCartResponse(cart);
    return res.status(200).json({
      success: true,
      message: "Item saved for later",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while saving item for later",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PATCH /api/user/cart/items/:itemId/move-to-cart
// @desc    Move a saved-for-later item back into the active cart. If
//          an active item for the same product already exists (e.g.
//          the user re-added it while this one was saved), quantities
//          are merged into that existing item instead of creating a
//          duplicate, same rule as addToCart.
// @access  Private (user)
// ------------------------------------------------------------------
const moveToCart = async (req, res) => {
  try {
    const { itemId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(itemId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid cart item id",
      });
    }

    const cart = await getOrCreateCart(req.user._id);
    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    const product = await Product.findById(item.productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product for this cart item no longer exists",
      });
    }

    if (product.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "This product is currently unavailable and cannot be moved back to cart",
      });
    }

    const existingActiveItem = cart.items.find(
      (i) =>
        i.status === "active" &&
        i.productId.toString() === item.productId.toString() &&
        i._id.toString() !== item._id.toString()
    );

    const mergedQuantity = existingActiveItem
      ? existingActiveItem.quantity + item.quantity
      : item.quantity;

    if (mergedQuantity > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock} unit(s) of this product are in stock`,
      });
    }

    if (existingActiveItem) {
      existingActiveItem.quantity = mergedQuantity;
      item.deleteOne();
    } else {
      item.status = "active";
    }

    await cart.save();

    const data = await buildCartResponse(cart);
    return res.status(200).json({
      success: true,
      message: "Item moved back to cart",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while moving item back to cart",
      error: error.message,
    });
  }
};

module.exports = {
  addToCart,
  getMyCart,
  updateQuantity,
  removeItem,
  clearCart,
  saveForLater,
  moveToCart,
};
