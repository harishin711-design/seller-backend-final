const mongoose = require("mongoose");
const Subcategory = require("../models/subcategory");
const Category = require("../../category/models/category");
const SubSubcategory = require("../../subsubcategory/models/subsubcategory");
const slugify = require("../../shared/utils/slugify");

// ------------------------------------------------------------------
// @route   GET /api/subcategories?categoryId=<id>  (existing, unchanged)
// @route   GET /api/subcategories/:categoryId       (new, Phase 3 dropdown)
// @desc    Get subcategories that belong to a given category
// @access  Public
// ------------------------------------------------------------------
const getSubcategoriesByCategory = async (req, res) => {
  try {
    const categoryId = req.params.categoryId || req.query.categoryId;

    if (!categoryId) {
      return res.status(400).json({
        success: false,
        message: "Please provide a categoryId",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid categoryId",
      });
    }

    // Valid ObjectId with no matches simply returns an empty array —
    // not treated as an error, per project convention for list endpoints.
    const subcategories = await Subcategory.find({ category: categoryId }).sort({
      name: 1,
    });

    return res.status(200).json({
      success: true,
      message: "Subcategories fetched successfully",
      data: subcategories,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching subcategories",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/subcategories
// @desc    Create a new subcategory under an existing category
// @access  Private
// ------------------------------------------------------------------
const createSubcategory = async (req, res) => {
  try {
    const { name, category } = req.body;
    let { slug } = req.body;

    if (!name || !category) {
      return res.status(400).json({
        success: false,
        message: "Please provide name and category",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id",
      });
    }

    const parentCategory = await Category.findById(category);
    if (!parentCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    slug = slug ? slug.toLowerCase().trim() : slugify(name);

    // Duplicate check is scoped to the same category — "Men" can exist
    // under Fashion and, separately, under some other category too.
    const existingSubcategory = await Subcategory.findOne({
      name: name.trim(),
      category,
    });
    if (existingSubcategory) {
      return res.status(409).json({
        success: false,
        message: "A subcategory with this name already exists under the selected category",
      });
    }

    const subcategory = await Subcategory.create({
      name: name.trim(),
      slug,
      category,
    });

    return res.status(201).json({
      success: true,
      message: "Subcategory created successfully",
      data: subcategory,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A subcategory with this name already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while creating subcategory",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/subcategories/:id
// @desc    Update an existing subcategory
// @access  Private
// ------------------------------------------------------------------
const updateSubcategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category } = req.body;
    let { slug } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategory id",
      });
    }

    if (!name || !category) {
      return res.status(400).json({
        success: false,
        message: "Please provide name and category",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category id",
      });
    }

    const subcategory = await Subcategory.findById(id);
    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: "Subcategory not found",
      });
    }

    const parentCategory = await Category.findById(category);
    if (!parentCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    slug = slug ? slug.toLowerCase().trim() : slugify(name);

    // Duplicate check scoped to the (possibly new) category, excluding
    // this subcategory's own document.
    const existingSubcategory = await Subcategory.findOne({
      name: name.trim(),
      category,
      _id: { $ne: id },
    });
    if (existingSubcategory) {
      return res.status(409).json({
        success: false,
        message: "A subcategory with this name already exists under the selected category",
      });
    }

    subcategory.name = name.trim();
    subcategory.slug = slug;
    subcategory.category = category;
    await subcategory.save();

    return res.status(200).json({
      success: true,
      message: "Subcategory updated successfully",
      data: subcategory,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A subcategory with this name already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while updating subcategory",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/subcategories/:id
// @desc    Delete a subcategory (blocked if it still has sub-subcategories)
// @access  Private
// ------------------------------------------------------------------
const deleteSubcategory = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategory id",
      });
    }

    const subcategory = await Subcategory.findById(id);
    if (!subcategory) {
      return res.status(404).json({
        success: false,
        message: "Subcategory not found",
      });
    }

    const hasSubSubcategories = await SubSubcategory.exists({ subcategory: id });
    if (hasSubSubcategories) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete subcategory because it contains sub-subcategories.",
      });
    }

    await Subcategory.deleteOne({ _id: id });

    return res.status(200).json({
      success: true,
      message: "Subcategory deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while deleting subcategory",
      error: error.message,
    });
  }
};

module.exports = {
  getSubcategoriesByCategory,
  createSubcategory,
  updateSubcategory,
  deleteSubcategory,
};
