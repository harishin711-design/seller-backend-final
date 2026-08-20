const BankDetails = require("../models/bankDetails");

const REQUIRED_FIELDS = ["accountHolderName", "bankName", "ifscCode", "state"];

// ------------------------------------------------------------------
// @route   POST /api/onboarding/bank-details
// @desc    Create bank & payment details for the logged-in seller (India only)
// @access  Private
// ------------------------------------------------------------------
const createBankDetails = async (req, res) => {
  try {
    const sellerId = req.seller._id;
    const body = req.body;

    for (const field of REQUIRED_FIELDS) {
      if (!body[field]) {
        return res.status(400).json({
          success: false,
          message: `Please provide ${field}`,
        });
      }
    }

    if (body.country && body.country !== "India") {
      return res.status(400).json({
        success: false,
        message: "Only India is supported at this time",
      });
    }

    const existing = await BankDetails.findOne({ sellerId });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Bank details already exist. Use update instead",
      });
    }

    const bankDetails = await BankDetails.create({
      sellerId,
      accountHolderName: body.accountHolderName,
      bankName: body.bankName,
      country: "India",
      ifscCode: body.ifscCode,
      state: body.state,
      upiId: body.upiId || "",
    });

    return res.status(201).json({
      success: true,
      message: "Bank details created successfully",
      data: bankDetails,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while creating bank details",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/onboarding/bank-details
// @desc    Get bank & payment details for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const getBankDetails = async (req, res) => {
  try {
    const bankDetails = await BankDetails.findOne({ sellerId: req.seller._id });

    if (!bankDetails) {
      return res.status(404).json({
        success: false,
        message: "Bank details not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Bank details fetched successfully",
      data: bankDetails,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching bank details",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/onboarding/bank-details
// @desc    Update bank & payment details for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const updateBankDetails = async (req, res) => {
  try {
    const bankDetails = await BankDetails.findOne({ sellerId: req.seller._id });

    if (!bankDetails) {
      return res.status(404).json({
        success: false,
        message: "Bank details not found",
      });
    }

    const body = req.body;

    if (body.country && body.country !== "India") {
      return res.status(400).json({
        success: false,
        message: "Only India is supported at this time",
      });
    }

    if (body.accountHolderName !== undefined) bankDetails.accountHolderName = body.accountHolderName;
    if (body.bankName !== undefined) bankDetails.bankName = body.bankName;
    if (body.ifscCode !== undefined) bankDetails.ifscCode = body.ifscCode;
    if (body.state !== undefined) bankDetails.state = body.state;
    if (body.upiId !== undefined) bankDetails.upiId = body.upiId;

    await bankDetails.save();

    return res.status(200).json({
      success: true,
      message: "Bank details updated successfully",
      data: bankDetails,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating bank details",
      error: error.message,
    });
  }
};

module.exports = {
  createBankDetails,
  getBankDetails,
  updateBankDetails,
};
