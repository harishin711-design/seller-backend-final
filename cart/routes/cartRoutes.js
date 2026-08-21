const express = require("express");
const router = express.Router();

const {
  addToCart,
  getMyCart,
  updateQuantity,
  removeItem,
  clearCart,
  saveForLater,
  moveToCart,
} = require("../controllers/cartController");
const { protect } = require("../../user/middleware/userAuthMiddleware");

// All cart routes are for the logged-in customer's own cart —
// user-auth protected, same as the user OTP-login module.
router.get("/", protect, getMyCart);
router.post("/items", protect, addToCart);
router.put("/items/:itemId", protect, updateQuantity);
router.delete("/items/:itemId", protect, removeItem);
router.delete("/", protect, clearCart);
router.patch("/items/:itemId/save", protect, saveForLater);
router.patch("/items/:itemId/move-to-cart", protect, moveToCart);

module.exports = router;
