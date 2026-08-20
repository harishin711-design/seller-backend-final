const mongoose = require("mongoose");
const Specification = require("../models/specification");
const Product = require("../../product/models/product");

// Shared ownership check, mirroring the exact pattern already used in
// product/controllers/productController.js — a product not found OR
// belonging to a different seller both return the same 404, so a
// seller can't tell the difference between "doesn't exist" and
// "not yours".
const findOwnedProduct = async (productId, sellerId) => {
  const product = await Product.findById(productId);
  if (!product || product.sellerId.toString() !== sellerId.toString()) {
    return null;
  }
  return product;
};

// ------------------------------------------------------------------
// @route   POST /api/specification/:productId
// @desc    Create specifications for a product owned by the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const createSpecification = async (req, res) => {
  try {
    const { productId } = req.params;
    const { specifications } = req.body;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    if (!specifications || typeof specifications !== "object") {
      return res.status(400).json({
        success: false,
        message: "Please provide specifications",
      });
    }

    const product = await findOwnedProduct(productId, req.seller._id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const existing = await Specification.findOne({ productId });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Specifications already exist for this product. Use update instead",
      });
    }

    const specification = await Specification.create({
      productId,
      sellerId: req.seller._id,
      specifications,
    });

    return res.status(201).json({
      success: true,
      message: "Specifications created successfully",
      data: specification,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Specifications already exist for this product. Use update instead",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while creating specifications",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/specification/:productId
// @desc    Get specifications for a product owned by the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const getSpecification = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await findOwnedProduct(productId, req.seller._id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const specification = await Specification.findOne({
      productId,
      sellerId: req.seller._id,
    });

    if (!specification) {
      return res.status(404).json({
        success: false,
        message: "Specifications not found for this product",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Specifications fetched successfully",
      data: specification,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching specifications",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/specification/:productId
// @desc    Update (merge) specifications for a product owned by the seller
// @access  Private
// ------------------------------------------------------------------
const updateSpecification = async (req, res) => {
  try {
    const { productId } = req.params;
    const { specifications } = req.body;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    if (!specifications || typeof specifications !== "object") {
      return res.status(400).json({
        success: false,
        message: "Please provide specifications",
      });
    }

    const product = await findOwnedProduct(productId, req.seller._id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const specification = await Specification.findOne({
      productId,
      sellerId: req.seller._id,
    });

    if (!specification) {
      return res.status(404).json({
        success: false,
        message: "Specifications not found. Create specifications first",
      });
    }

    // Merge (not replace) — keeps any existing fields not included in
    // this request, so a seller can update just one spec value (e.g.
    // Storage) without needing to resend every other field.
    specification.specifications = {
      ...specification.specifications,
      ...specifications,
    };
    specification.markModified("specifications"); // required for Mixed type
    await specification.save();

    return res.status(200).json({
      success: true,
      message: "Specifications updated successfully",
      data: specification,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating specifications",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/specification/:productId
// @desc    Delete specifications for a product owned by the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const deleteSpecification = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await findOwnedProduct(productId, req.seller._id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const specification = await Specification.findOne({
      productId,
      sellerId: req.seller._id,
    });

    if (!specification) {
      return res.status(404).json({
        success: false,
        message: "Specifications not found for this product",
      });
    }

    await Specification.deleteOne({ productId });

    return res.status(200).json({
      success: true,
      message: "Specifications deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while deleting specifications",
      error: error.message,
    });
  }
};

module.exports = {
  createSpecification,
  getSpecification,
  updateSpecification,
  deleteSpecification,
};
