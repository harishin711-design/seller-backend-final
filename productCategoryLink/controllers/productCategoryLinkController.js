const mongoose = require("mongoose");
const ProductCategoryLink = require("../models/productCategoryLink");
const Product = require("../../product/models/product");
const Advertisement = require("../../advertisement/models/advertisement");
const {
  CATEGORY_PATH_MESSAGES,
  parseCategoryLevel,
  validateCategoryPath,
  samePath,
} = require("../../shared/utils/categoryPath");

const DUPLICATE_LINK_MESSAGE = "This product is already listed under this category path";

// Same non-leaking ownership check used across the project (see
// specificationController.js's findOwnedProduct): "doesn't exist" and
// "belongs to another seller" are indistinguishable to the caller.
const findOwnedProduct = async (productId, sellerId) => {
  const product = await Product.findById(productId);
  if (!product || product.sellerId.toString() !== sellerId.toString()) {
    return null;
  }
  return product;
};

// ------------------------------------------------------------------
// @route   POST /api/products/:id/category-links
// @desc    Add a SECONDARY category path to the logged-in seller's own
//          product. Body: { categoryId, subcategoryId, subsubcategoryId?,
//          categoryLevel? } — same field names and categoryLevel rules
//          as POST /api/products.
// @access  Private (seller)
// ------------------------------------------------------------------
const createCategoryLink = async (req, res) => {
  try {
    const { id } = req.params;
    const { categoryId, subcategoryId, subsubcategoryId, categoryLevel } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await findOwnedProduct(id, req.seller._id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const levelResult = parseCategoryLevel(categoryLevel);
    if (!levelResult.ok) {
      return res.status(levelResult.status).json({
        success: false,
        message: levelResult.message,
      });
    }
    const level = levelResult.level;

    if (level === "subcategory") {
      if (subsubcategoryId !== undefined) {
        return res.status(400).json({
          success: false,
          message: CATEGORY_PATH_MESSAGES.subSubNotAllowed,
        });
      }
      if (!categoryId || !subcategoryId) {
        return res.status(400).json({
          success: false,
          message: "Please provide categoryId and subcategoryId",
        });
      }
      if (
        !mongoose.Types.ObjectId.isValid(categoryId) ||
        !mongoose.Types.ObjectId.isValid(subcategoryId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId or subcategoryId",
        });
      }
    } else {
      if (!categoryId || !subcategoryId || !subsubcategoryId) {
        return res.status(400).json({
          success: false,
          message: "Please provide categoryId, subcategoryId and subsubcategoryId",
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
    }

    const path = {
      categoryLevel: level,
      categoryId,
      subcategoryId,
      subSubCategoryId: level === "subcategory" ? null : subsubcategoryId,
    };

    const chain = await validateCategoryPath(path);
    if (!chain.ok) {
      return res.status(chain.status).json({
        success: false,
        message: chain.message,
      });
    }

    const isPrimaryPath = samePath(path, {
      categoryLevel: product.categoryLevel,
      categoryId: product.categoryId,
      subcategoryId: product.subcategoryId,
      subSubCategoryId: product.subSubCategoryId,
    });
    if (isPrimaryPath) {
      return res.status(409).json({
        success: false,
        message: "This category path is already the product's primary category",
      });
    }

    const duplicate = await ProductCategoryLink.exists({
      productId: product._id,
      categoryId: path.categoryId,
      subcategoryId: path.subcategoryId,
      subSubCategoryId: path.subSubCategoryId,
    });
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: DUPLICATE_LINK_MESSAGE,
      });
    }

    const link = await ProductCategoryLink.create({
      productId: product._id,
      sellerId: req.seller._id,
      categoryId: path.categoryId,
      subcategoryId: path.subcategoryId,
      categoryLevel: level,
      subSubCategoryId: path.subSubCategoryId,
    });

    return res.status(201).json({
      success: true,
      message: "Category link created successfully",
      data: link,
    });
  } catch (error) {
    // Unique-index backstop for a duplicate created concurrently.
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: DUPLICATE_LINK_MESSAGE,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while creating category link",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/products/:id/category-links
// @desc    Public list of a product's secondary category paths. Same
//          visibility rule as GET /api/products/view/:id: only active
//          products are visible; an inactive or missing product is 404.
// @access  Public
// ------------------------------------------------------------------
const listCategoryLinks = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findOne({ _id: id, status: "active" });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const links = await ProductCategoryLink.find({ productId: product._id })
      .populate("categoryId", "name")
      .populate("subcategoryId", "name")
      .populate("subSubCategoryId", "name")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      message: "Category links fetched successfully",
      data: links,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching category links",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/products/:id/category-links/:linkId
// @desc    Remove one secondary category path from the logged-in
//          seller's own product. Blocked (409) while any non-removed
//          advertisement (active or paused) was created against this
//          link; removed advertisements don't block. The primary path
//          can't be removed here — it is changed via PUT /api/products/:id.
// @access  Private (seller)
// ------------------------------------------------------------------
const deleteCategoryLink = async (req, res) => {
  try {
    const { id, linkId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }
    if (!mongoose.Types.ObjectId.isValid(linkId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category link id",
      });
    }

    const product = await findOwnedProduct(id, req.seller._id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Scoped by product AND seller, so a link id belonging to any other
    // product (even another of this seller's own) is simply not found.
    const link = await ProductCategoryLink.findOne({
      _id: linkId,
      productId: product._id,
      sellerId: req.seller._id,
    });
    if (!link) {
      return res.status(404).json({
        success: false,
        message: "Category link not found",
      });
    }

    const blockingAdvertisement = await Advertisement.exists({
      categoryLinkId: link._id,
      status: { $ne: "removed" },
    });
    if (blockingAdvertisement) {
      return res.status(409).json({
        success: false,
        message: "Cannot remove this category link while an advertisement is using it",
      });
    }

    await ProductCategoryLink.deleteOne({ _id: link._id });

    return res.status(200).json({
      success: true,
      message: "Category link removed successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while removing category link",
      error: error.message,
    });
  }
};

module.exports = {
  createCategoryLink,
  listCategoryLinks,
  deleteCategoryLink,
};
