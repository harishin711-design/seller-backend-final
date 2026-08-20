const BusinessInfo = require("../models/businessInfo");

const REQUIRED_FIELDS = [
  "businessPersonName",
  "businessName",
  "personalContactNumber",
  "businessContactNumber",
  "businessType",
  "businessTaxId",
  "addressLine1",
  "city",
  "state",
  "country",
  "pincode",
];

// ------------------------------------------------------------------
// @route   POST /api/onboarding/business-info
// @desc    Create business information for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const createBusinessInfo = async (req, res) => {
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

    const existing = await BusinessInfo.findOne({ sellerId });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Business information already exists. Use update instead",
      });
    }

    const businessInfo = await BusinessInfo.create({
      sellerId,
      businessPersonName: body.businessPersonName,
      businessName: body.businessName,
      personalContactNumber: body.personalContactNumber,
      businessContactNumber: body.businessContactNumber,
      businessType: body.businessType,
      businessTaxId: body.businessTaxId,
      addressLine1: body.addressLine1,
      addressLine2: body.addressLine2 || "",
      city: body.city,
      state: body.state,
      country: body.country,
      pincode: body.pincode,
    });

    return res.status(201).json({
      success: true,
      message: "Business information created successfully",
      data: businessInfo,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while creating business information",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/onboarding/business-info
// @desc    Get business information for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const getBusinessInfo = async (req, res) => {
  try {
    const businessInfo = await BusinessInfo.findOne({ sellerId: req.seller._id });

    if (!businessInfo) {
      return res.status(404).json({
        success: false,
        message: "Business information not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Business information fetched successfully",
      data: businessInfo,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching business information",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/onboarding/business-info
// @desc    Update business information for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const updateBusinessInfo = async (req, res) => {
  try {
    const businessInfo = await BusinessInfo.findOne({ sellerId: req.seller._id });

    if (!businessInfo) {
      return res.status(404).json({
        success: false,
        message: "Business information not found",
      });
    }

    const body = req.body;

    for (const field of REQUIRED_FIELDS) {
      if (body[field] !== undefined) {
        businessInfo[field] = body[field];
      }
    }
    if (body.addressLine2 !== undefined) {
      businessInfo.addressLine2 = body.addressLine2;
    }

    await businessInfo.save();

    return res.status(200).json({
      success: true,
      message: "Business information updated successfully",
      data: businessInfo,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating business information",
      error: error.message,
    });
  }
};

module.exports = {
  createBusinessInfo,
  getBusinessInfo,
  updateBusinessInfo,
};
