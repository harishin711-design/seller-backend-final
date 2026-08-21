const express = require("express");
const router = express.Router();

const {
  addAddress,
  getMyAddresses,
  getAddressById,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} = require("../controllers/addressController");
const { protect } = require("../../user/middleware/userAuthMiddleware");

router.post("/", protect, addAddress);
router.get("/", protect, getMyAddresses);
router.get("/:id", protect, getAddressById);
router.put("/:id", protect, updateAddress);
router.delete("/:id", protect, deleteAddress);
router.patch("/:id/set-default", protect, setDefaultAddress);

module.exports = router;
