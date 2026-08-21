const mongoose = require("mongoose");
const Address = require("../models/address");

const REQUIRED_FIELDS = [
  "fullName",
  "phone",
  "flatNumber",
  "addressLine",
  "city",
  "pincode",
  "district",
  "state",
  "addressType",
];

const ADDRESS_TYPES = ["Home", "Office", "Others"];

// ------------------------------------------------------------------
// @route   POST /api/user/addresses
// @desc    Add a new address for the logged-in user. The very first
//          address a user saves automatically becomes their default
//          (there must always be a usable default once at least one
//          address exists); after that, isDefault is only set when
//          the request explicitly asks for it, and doing so demotes
//          whatever was previously default — "only one default per
//          user" is enforced here, not just at set-default time.
// @access  Private (user)
// ------------------------------------------------------------------
const addAddress = async (req, res) => {
  try {
    const missing = REQUIRED_FIELDS.filter((field) => !req.body[field]);
    if (missing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Please provide: ${missing.join(", ")}`,
      });
    }

    const {
      fullName,
      phone,
      alternatePhone,
      flatNumber,
      addressLine,
      city,
      pincode,
      district,
      state,
      landmark,
      addressType,
      isDefault,
    } = req.body;

    if (!ADDRESS_TYPES.includes(addressType)) {
      return res.status(400).json({
        success: false,
        message: `addressType must be one of: ${ADDRESS_TYPES.join(", ")}`,
      });
    }

    const existingCount = await Address.countDocuments({ userId: req.user._id });
    const shouldBeDefault = existingCount === 0 ? true : Boolean(isDefault);

    if (shouldBeDefault) {
      await Address.updateMany(
        { userId: req.user._id, isDefault: true },
        { $set: { isDefault: false } }
      );
    }

    const address = await Address.create({
      userId: req.user._id,
      fullName,
      phone,
      alternatePhone: alternatePhone || "",
      flatNumber,
      addressLine,
      city,
      pincode,
      district,
      state,
      landmark: landmark || "",
      addressType,
      isDefault: shouldBeDefault,
    });

    return res.status(201).json({
      success: true,
      message: "Address added successfully",
      data: address,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while adding address",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/user/addresses
// @desc    Get all addresses belonging to the logged-in user, default
//          address first.
// @access  Private (user)
// ------------------------------------------------------------------
const getMyAddresses = async (req, res) => {
  try {
    const addresses = await Address.find({ userId: req.user._id }).sort({
      isDefault: -1,
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      message: "Addresses fetched successfully",
      data: addresses,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching addresses",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/user/addresses/:id
// @desc    Get a single address belonging to the logged-in user.
// @access  Private (user)
// ------------------------------------------------------------------
const getAddressById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address id",
      });
    }

    const address = await Address.findById(id);

    // Not found at all, OR belongs to a different user — both return
    // 404, matching the ownership-check pattern used for products/orders.
    if (!address || address.userId.toString() !== req.user._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Address fetched successfully",
      data: address,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching address",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/user/addresses/:id
// @desc    Update an address belonging to the logged-in user.
// @access  Private (user)
// ------------------------------------------------------------------
const updateAddress = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address id",
      });
    }

    const address = await Address.findById(id);

    if (!address || address.userId.toString() !== req.user._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    const {
      fullName,
      phone,
      alternatePhone,
      flatNumber,
      addressLine,
      city,
      pincode,
      district,
      state,
      landmark,
      addressType,
      isDefault,
    } = req.body;

    if (addressType !== undefined && !ADDRESS_TYPES.includes(addressType)) {
      return res.status(400).json({
        success: false,
        message: `addressType must be one of: ${ADDRESS_TYPES.join(", ")}`,
      });
    }

    if (fullName !== undefined) address.fullName = fullName;
    if (phone !== undefined) address.phone = phone;
    if (alternatePhone !== undefined) address.alternatePhone = alternatePhone;
    if (flatNumber !== undefined) address.flatNumber = flatNumber;
    if (addressLine !== undefined) address.addressLine = addressLine;
    if (city !== undefined) address.city = city;
    if (pincode !== undefined) address.pincode = pincode;
    if (district !== undefined) address.district = district;
    if (state !== undefined) address.state = state;
    if (landmark !== undefined) address.landmark = landmark;
    if (addressType !== undefined) address.addressType = addressType;

    if (isDefault === true && !address.isDefault) {
      await Address.updateMany(
        { userId: req.user._id, isDefault: true },
        { $set: { isDefault: false } }
      );
      address.isDefault = true;
    } else if (isDefault === false) {
      // Explicitly un-defaulting the only default address is allowed
      // here, but leaves the user with no default — set-default is
      // how they'd pick a new one. Not auto-promoting another address
      // here on purpose, to keep this endpoint's effect predictable.
      address.isDefault = false;
    }

    await address.save();

    return res.status(200).json({
      success: true,
      message: "Address updated successfully",
      data: address,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating address",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/user/addresses/:id
// @desc    Delete an address belonging to the logged-in user. If the
//          deleted address was the default and other addresses
//          remain, the most recently added remaining address is
//          promoted to default so the user is never left without one.
// @access  Private (user)
// ------------------------------------------------------------------
const deleteAddress = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address id",
      });
    }

    const address = await Address.findById(id);

    if (!address || address.userId.toString() !== req.user._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    const wasDefault = address.isDefault;
    await Address.deleteOne({ _id: id });

    if (wasDefault) {
      const nextDefault = await Address.findOne({ userId: req.user._id }).sort({
        createdAt: -1,
      });
      if (nextDefault) {
        nextDefault.isDefault = true;
        await nextDefault.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: "Address deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while deleting address",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PATCH /api/user/addresses/:id/set-default
// @desc    Set an address as the logged-in user's default, demoting
//          whichever address was previously default.
// @access  Private (user)
// ------------------------------------------------------------------
const setDefaultAddress = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid address id",
      });
    }

    const address = await Address.findById(id);

    if (!address || address.userId.toString() !== req.user._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Address not found",
      });
    }

    await Address.updateMany(
      { userId: req.user._id, isDefault: true },
      { $set: { isDefault: false } }
    );

    address.isDefault = true;
    await address.save();

    return res.status(200).json({
      success: true,
      message: "Default address updated",
      data: address,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while setting default address",
      error: error.message,
    });
  }
};

module.exports = {
  addAddress,
  getMyAddresses,
  getAddressById,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
