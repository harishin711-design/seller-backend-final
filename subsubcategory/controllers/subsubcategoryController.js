const mongoose = require("mongoose");
const SubSubcategory = require("../models/subsubcategory");
const Category = require("../../category/models/category");
const Subcategory = require("../../subcategory/models/subcategory");
const slugify = require("../../shared/utils/slugify");

// ------------------------------------------------------------------
// @route   GET /api/subsubcategories?subcategoryId=<id>  (existing, unchanged)
// @route   GET /api/subsubcategories/:subcategoryId       (new, Phase 3 dropdown)
// @desc    Get sub-subcategories that belong to a given subcategory
// @access  Public
// ------------------------------------------------------------------
const getSubSubcategoriesBySubcategory = async (req, res) => {
  try {
    const subcategoryId = req.params.subcategoryId || req.query.subcategoryId;

    if (!subcategoryId) {
      return res.status(400).json({
        success: false,
        message: "Please provide a subcategoryId",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(subcategoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategoryId",
      });
    }

    // Both "category" and "subcategory" refs are already stored on
    // every SubSubcategory document, so the relationship with Category
    // is returned as-is here — no extra lookup needed to confirm which
    // category this branch belongs to.
    const subSubcategories = await SubSubcategory.find({
      subcategory: subcategoryId,
    }).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "Sub-subcategories fetched successfully",
      data: subSubcategories,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching sub-subcategories",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/subsubcategories
// @desc    Create a new sub-subcategory under an existing category +
//          subcategory pair
// @access  Private
// ------------------------------------------------------------------
const createSubSubcategory = async (req, res) => {
  try {
    const { name, category, subcategory } = req.body;
    let { slug } = req.body;

    if (!name || !category || !subcategory) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, category and subcategory",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(category) ||
      !mongoose.Types.ObjectId.isValid(subcategory)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid category or subcategory id",
      });
    }

    const parentCategory = await Category.findById(category);
    if (!parentCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    // Consistency check: the given subcategory must actually belong
    // to the given category — prevents e.g. a Subcategory from
    // Electronics being linked under a Category of Fashion.
    const parentSubcategory = await Subcategory.findOne({
      _id: subcategory,
      category,
    });
    if (!parentSubcategory) {
      return res.status(400).json({
        success: false,
        message: "This subcategory does not belong to the selected category",
      });
    }

    slug = slug ? slug.toLowerCase().trim() : slugify(name);

    // Duplicate check is scoped to the same subcategory — "T-Shirts"
    // can exist under Men and, separately, under some other subcategory.
    const existingSubSubcategory = await SubSubcategory.findOne({
      name: name.trim(),
      subcategory,
    });
    if (existingSubSubcategory) {
      return res.status(409).json({
        success: false,
        message: "A sub-subcategory with this name already exists under the selected subcategory",
      });
    }

    const subSubcategory = await SubSubcategory.create({
      name: name.trim(),
      slug,
      category,
      subcategory,
    });

    return res.status(201).json({
      success: true,
      message: "Sub-subcategory created successfully",
      data: subSubcategory,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A sub-subcategory with this name already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while creating sub-subcategory",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/subsubcategories/:id
// @desc    Update an existing sub-subcategory
// @access  Private
// ------------------------------------------------------------------
const updateSubSubcategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, subcategory } = req.body;
    let { slug } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sub-subcategory id",
      });
    }

    if (!name || !category || !subcategory) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, category and subcategory",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(category) ||
      !mongoose.Types.ObjectId.isValid(subcategory)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid category or subcategory id",
      });
    }

    const subSubcategory = await SubSubcategory.findById(id);
    if (!subSubcategory) {
      return res.status(404).json({
        success: false,
        message: "Sub-subcategory not found",
      });
    }

    const parentCategory = await Category.findById(category);
    if (!parentCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    // Same consistency check as create — re-validated here in case the
    // update is moving this sub-subcategory to a different branch.
    const parentSubcategory = await Subcategory.findOne({
      _id: subcategory,
      category,
    });
    if (!parentSubcategory) {
      return res.status(400).json({
        success: false,
        message: "This subcategory does not belong to the selected category",
      });
    }

    slug = slug ? slug.toLowerCase().trim() : slugify(name);

    const existingSubSubcategory = await SubSubcategory.findOne({
      name: name.trim(),
      subcategory,
      _id: { $ne: id },
    });
    if (existingSubSubcategory) {
      return res.status(409).json({
        success: false,
        message: "A sub-subcategory with this name already exists under the selected subcategory",
      });
    }

    subSubcategory.name = name.trim();
    subSubcategory.slug = slug;
    subSubcategory.category = category;
    subSubcategory.subcategory = subcategory;
    await subSubcategory.save();

    return res.status(200).json({
      success: true,
      message: "Sub-subcategory updated successfully",
      data: subSubcategory,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A sub-subcategory with this name already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while updating sub-subcategory",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   DELETE /api/subsubcategories/:id
// @desc    Delete a sub-subcategory
// @access  Private
// ------------------------------------------------------------------
const deleteSubSubcategory = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sub-subcategory id",
      });
    }

    const subSubcategory = await SubSubcategory.findById(id);
    if (!subSubcategory) {
      return res.status(404).json({
        success: false,
        message: "Sub-subcategory not found",
      });
    }

    // No child-collection check here — Product references
    // subSubCategoryId, but blocking deletes based on Product data
    // is a separate business rule not specified for this task.
    await SubSubcategory.deleteOne({ _id: id });

    return res.status(200).json({
      success: true,
      message: "Sub-subcategory deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while deleting sub-subcategory",
      error: error.message,
    });
  }
};

module.exports = {
  getSubSubcategoriesBySubcategory,
  createSubSubcategory,
  updateSubSubcategory,
  deleteSubSubcategory,
};
