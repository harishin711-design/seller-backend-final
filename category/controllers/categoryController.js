const mongoose = require("mongoose");
const Category = require("../models/category");
const Subcategory = require("../../subcategory/models/subcategory");
const slugify = require("../../shared/utils/slugify");

// ------------------------------------------------------------------
// @route   GET /api/categories
// @desc    Get all categories (Level 1 - top of the hierarchy)
// @access  Public
// ------------------------------------------------------------------
const getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find({}).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "Categories fetched successfully",
      data: categories,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching categories",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/categories
// @desc    Create a new category
// @access  Private
// ------------------------------------------------------------------
const createCategory = async (req, res) => {
  try {
    const { name } = req.body;
    let { slug } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Category name is required",
      });
    }

    slug = slug ? slug.toLowerCase().trim() : slugify(name);

    const existingCategory = await Category.findOne({ slug });
    if (existingCategory) {
      return res.status(409).json({
        success: false,
        message: "A category with this name already exists",
      });
    }

    const category = await Category.create({ name: name.trim(), slug });

    return res.status(201).json({
      success: true,
      message: "Category created successfully",
      data: category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A category with this name already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while creating category",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/categories/:id
// @desc    Update an existing category
// @access  Private
// ------------------------------------------------------------------
const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    let { slug } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id",
      });
    }

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Category name is required",
      });
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    slug = slug ? slug.toLowerCase().trim() : slugify(name);

    // Duplicate check excludes this category's own document, so saving
    // an unchanged name/slug doesn't falsely flag as a conflict.
    if (slug !== category.slug) {
      const existingCategory = await Category.findOne({
        slug,
        _id: { $ne: id },
      });
      if (existingCategory) {
        return res.status(409).json({
          success: false,
          message: "A category with this name already exists",
        });
      }
    }

    category.name = name.trim();
    category.slug = slug;
    await category.save();

    return res.status(200).json({
      success: true,
      message: "Category updated successfully",
      data: category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A category with this name already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while updating category",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/categories/:id
// @desc    Delete a category (blocked if it still has subcategories)
// @access  Private
// ------------------------------------------------------------------
const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id",
      });
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    const hasSubcategories = await Subcategory.exists({ category: id });
    if (hasSubcategories) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete category because it contains subcategories.",
      });
    }

    await Category.deleteOne({ _id: id });

    return res.status(200).json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while deleting category",
      error: error.message,
    });
  }
};

module.exports = {
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
