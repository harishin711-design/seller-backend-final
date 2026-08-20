const Kyc = require("../models/kyc");

// Converts a multer file object into the relative path stored in DB
const toStoredPath = (file) => {
  if (!file) return null;
  return `uploads/kyc/${file.filename}`;
};

// ------------------------------------------------------------------
// @route   POST /api/onboarding/kyc
// @desc    Create KYC verification details for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const createKyc = async (req, res) => {
  try {
    const sellerId = req.seller._id;
    const files = req.files || {};
    const idProofFile = files.idProof ? files.idProof[0] : null;
    const businessProofFile = files.businessProof ? files.businessProof[0] : null;
    const additionalDocumentFile = files.additionalDocument
      ? files.additionalDocument[0]
      : null;

    if (!idProofFile) {
      return res.status(400).json({
        success: false,
        message: "ID proof file is required",
      });
    }

    if (req.body.confirmation === undefined) {
      return res.status(400).json({
        success: false,
        message: "Confirmation is required",
      });
    }

    const existing = await Kyc.findOne({ sellerId });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "KYC details already exist. Use update instead",
      });
    }

    const kyc = await Kyc.create({
      sellerId,
      idProof: toStoredPath(idProofFile),
      businessProof: toStoredPath(businessProofFile),
      additionalDocument: toStoredPath(additionalDocumentFile),
      individualSeller: req.body.individualSeller === "true" || req.body.individualSeller === true,
      confirmation: req.body.confirmation === "true" || req.body.confirmation === true,
    });

    return res.status(201).json({
      success: true,
      message: "KYC details created successfully",
      data: kyc,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while creating KYC details",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/onboarding/kyc
// @desc    Get KYC verification details for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const getKyc = async (req, res) => {
  try {
    const kyc = await Kyc.findOne({ sellerId: req.seller._id });

    if (!kyc) {
      return res.status(404).json({
        success: false,
        message: "KYC details not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "KYC details fetched successfully",
      data: kyc,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching KYC details",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/onboarding/kyc
// @desc    Update KYC verification details for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const updateKyc = async (req, res) => {
  try {
    const kyc = await Kyc.findOne({ sellerId: req.seller._id });

    if (!kyc) {
      return res.status(404).json({
        success: false,
        message: "KYC details not found",
      });
    }

    const files = req.files || {};

    if (files.idProof) {
      kyc.idProof = toStoredPath(files.idProof[0]);
    }
    if (files.businessProof) {
      kyc.businessProof = toStoredPath(files.businessProof[0]);
    }
    if (files.additionalDocument) {
      kyc.additionalDocument = toStoredPath(files.additionalDocument[0]);
    }
    if (req.body.individualSeller !== undefined) {
      kyc.individualSeller =
        req.body.individualSeller === "true" || req.body.individualSeller === true;
    }
    if (req.body.confirmation !== undefined) {
      kyc.confirmation =
        req.body.confirmation === "true" || req.body.confirmation === true;
    }

    await kyc.save();

    return res.status(200).json({
      success: true,
      message: "KYC details updated successfully",
      data: kyc,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating KYC details",
      error: error.message,
    });
  }
};

module.exports = {
  createKyc,
  getKyc,
  updateKyc,
};
