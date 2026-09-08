const mongoose = require("mongoose");
const fs = require("fs");
const Product = require("../models/product");
const Category = require("../../category/models/category");
const Subcategory = require("../../subcategory/models/subcategory");
const SubSubcategory = require("../../subsubcategory/models/subsubcategory");

// ------------------------------------------------------------------
// @route   GET /api/products?subSubCategoryId=<id>
// @desc    Get products under a given sub-subcategory (leaf level)
// @access  Public
// ------------------------------------------------------------------
const getProductsBySubSubCategory = async (req, res) => {
  try {
    const { subSubCategoryId } = req.query;

    if (!subSubCategoryId) {
      return res.status(400).json({
        success: false,
        message: "Please provide a subSubCategoryId query parameter",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(subSubCategoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subSubCategoryId",
      });
    }

    const products = await Product.find({
      subSubCategoryId,
      status: "active",
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching products",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/products
// @desc    Create a new inventory product for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const createProduct = async (req, res) => {
  try {
    const {
      productName,
      categoryId,
      subcategoryId,
      subsubcategoryId,
      size,
      quantity,
      color,
      brand,
      actualPrice,
      discountPrice,
      returnStatus,
      description,
      status,
    } = req.body;

    if (
      !productName ||
      !categoryId ||
      !subcategoryId ||
      !subsubcategoryId ||
      quantity === undefined ||
      actualPrice === undefined
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Please provide productName, categoryId, subcategoryId, subsubcategoryId, quantity and actualPrice",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(categoryId) ||
      !mongoose.Types.ObjectId.isValid(subcategoryId) ||
      !mongoose.Types.ObjectId.isValid(subsubcategoryId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid categoryId, subcategoryId or subsubcategoryId",
      });
    }

    // Category -> Subcategory -> SubSubcategory chain validation.
    // Same pattern already used in subsubcategoryController's
    // createSubSubcategory/updateSubSubcategory — existence is checked,
    // then each level is confirmed to actually belong to its declared
    // parent, so a mismatched hierarchy (e.g. a Fashion subcategory
    // paired with an Electronics category) is rejected before any
    // Product document is created.
    const parentCategory = await Category.findById(categoryId);
    if (!parentCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const parentSubcategory = await Subcategory.findOne({
      _id: subcategoryId,
      category: categoryId,
    });
    if (!parentSubcategory) {
      return res.status(400).json({
        success: false,
        message: "This subcategory does not belong to the selected category",
      });
    }

    const parentSubSubcategory = await SubSubcategory.findOne({
      _id: subsubcategoryId,
      subcategory: subcategoryId,
      category: categoryId,
    });
    if (!parentSubSubcategory) {
      return res.status(400).json({
        success: false,
        message: "This sub-subcategory does not belong to the selected subcategory",
      });
    }

    const product = await Product.create({
      name: productName,
      categoryId,
      subcategoryId,
      subSubCategoryId: subsubcategoryId,
      sellerId: req.seller._id,
      price: actualPrice, // kept in sync for the existing public catalog route
      actualPrice,
      discountPrice: discountPrice !== undefined ? discountPrice : null,
      stock: quantity,
      size: size || "",
      color: color || "",
      brand: brand || "",
      returnStatus: returnStatus || "",
      description: description || "",
      status: status || "active",
    });

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while creating product",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/products/my
// @desc    Get all products belonging to the logged-in seller, newest first
// @access  Private
// ------------------------------------------------------------------
const getMyProducts = async (req, res) => {
  try {
    const products = await Product.find({ sellerId: req.seller._id }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching products",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/products/:id
// @desc    Get a single product belonging to the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const getMyProductById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(id);

    // Product not found at all, OR it belongs to a different seller —
    // both return 404, so a seller can't tell the difference between
    // "doesn't exist" and "not yours" (matches the spec exactly).
    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      data: product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching product",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/products/:id
// @desc    Update a product belonging to the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(id);

    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const {
      productName,
      categoryId,
      subcategoryId,
      subsubcategoryId,
      size,
      quantity,
      color,
      brand,
      actualPrice,
      discountPrice,
      returnStatus,
      description,
      status,
    } = req.body;

    if (categoryId && !mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid categoryId",
      });
    }
    if (subcategoryId && !mongoose.Types.ObjectId.isValid(subcategoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategoryId",
      });
    }
    if (subsubcategoryId && !mongoose.Types.ObjectId.isValid(subsubcategoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subsubcategoryId",
      });
    }

    if (productName !== undefined) product.name = productName;
    if (categoryId !== undefined) product.categoryId = categoryId;
    if (subcategoryId !== undefined) product.subcategoryId = subcategoryId;
    if (subsubcategoryId !== undefined) product.subSubCategoryId = subsubcategoryId;
    if (size !== undefined) product.size = size;
    if (quantity !== undefined) product.stock = quantity;
    if (color !== undefined) product.color = color;
    if (brand !== undefined) product.brand = brand;
    if (actualPrice !== undefined) {
      product.actualPrice = actualPrice;
      product.price = actualPrice; // kept in sync for the existing public catalog route
    }
    if (discountPrice !== undefined) product.discountPrice = discountPrice;
    if (returnStatus !== undefined) product.returnStatus = returnStatus;
    if (description !== undefined) product.description = description;
    if (status !== undefined) product.status = status;

    await product.save();

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating product",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/products/:id
// @desc    Delete a product belonging to the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(id);

    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    await Product.deleteOne({ _id: id });

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while deleting product",
      error: error.message,
    });
  }
};

// Deletes files multer has already written to disk — used when the
// upload must be rejected AFTER multer has run (ownership failure,
// or the 10-image cap), so no orphaned files are left behind.
const cleanupUploadedFiles = (files) => {
  if (!files || files.length === 0) return;
  files.forEach((file) => {
    fs.unlink(file.path, () => {}); // best-effort cleanup, ignore errors
  });
};

// ------------------------------------------------------------------
// @route   POST /api/products/:id/images
// @desc    Upload one or more images for a product belonging to the
//          logged-in seller (max 10 images total per product)
// @access  Private
// ------------------------------------------------------------------
const uploadProductImages = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(id);

    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      cleanupUploadedFiles(req.files);
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please upload at least one image",
      });
    }

    const totalAfterUpload = product.images.length + req.files.length;
    if (totalAfterUpload > 10) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({
        success: false,
        message: `Maximum 10 images allowed per product. This product already has ${product.images.length}, and you tried to add ${req.files.length} more.`,
      });
    }

    const newImagePaths = req.files.map(
      (file) => `uploads/products/${file.filename}`
    );

    product.images = [...product.images, ...newImagePaths];
    await product.save();

    return res.status(200).json({
      success: true,
      message: "Images uploaded successfully",
      data: product,
    });
  } catch (error) {
    cleanupUploadedFiles(req.files);
    return res.status(500).json({
      success: false,
      message: "Server error while uploading images",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/products/view/:id
// @desc    Public "view a single product" endpoint — the actual
//          mechanism that makes product-view statistics real, not a
//          dead field. This is DELIBERATELY separate from all three
//          related-but-different concepts already in this project:
//            - Product CRUD (getMyProductById) — seller's own record,
//              ownership-checked, not a public page view
//            - Inventory statistics (totalProducts, etc.) — counts of
//              how many products exist / their stock state
//            - This endpoint — counts how many times a product's
//              detail page was actually looked at by anyone
//          Every call here increments viewCount by exactly 1 via an
//          atomic $inc (avoids a read-modify-write race under
//          concurrent requests) and returns the product. Only active
//          products are viewable here, matching the existing public
//          catalog browsing convention.
// @access  Public
// ------------------------------------------------------------------
const viewProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findOneAndUpdate(
      { _id: id, status: "active" },
      { $inc: { viewCount: 1 } },
      { new: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      data: product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching product",
      error: error.message,
    });
  }
};

module.exports = {
  getProductsBySubSubCategory,
  createProduct,
  getMyProducts,
  getMyProductById,
  updateProduct,
  deleteProduct,
  uploadProductImages,
  viewProduct,
};
