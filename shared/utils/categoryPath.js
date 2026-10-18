const mongoose = require("mongoose");
const Category = require("../../category/models/category");
const Subcategory = require("../../subcategory/models/subcategory");
const SubSubcategory = require("../../subsubcategory/models/subsubcategory");

// Phase 21 — shared category-path helpers, so the
// Category -> Subcategory -> SubSubcategory chain check is not
// copy-pasted into every product write path. The queries, status codes
// and messages below are exactly the ones createProduct (and
// createAdvertisement) already used — callers relying on those exact
// messages keep working unchanged.

const CATEGORY_LEVELS = ["subSubCategory", "subcategory"];
const DEFAULT_CATEGORY_LEVEL = "subSubCategory";

const MESSAGES = {
  invalidCategoryLevel: 'categoryLevel must be either "subSubCategory" or "subcategory"',
  subSubNotAllowed: "subsubcategoryId must not be provided when categoryLevel is subcategory",
  subSubRequired: "subsubcategoryId is required when categoryLevel is subSubCategory",
  invalidCategoryId: "Invalid categoryId",
  invalidSubcategoryId: "Invalid subcategoryId",
  invalidSubSubcategoryId: "Invalid subsubcategoryId",
  categoryNotFound: "Category not found",
  subcategoryMismatch: "This subcategory does not belong to the selected category",
  subSubcategoryMismatch: "This sub-subcategory does not belong to the selected subcategory",
  pathInUseByAdvertisement: "Cannot change this product's category path while an advertisement is using it",
  pathIsSecondaryLink: "This category path is already listed as a secondary category for this product",
};

const idStr = (value) => (value === null || value === undefined ? null : value.toString());

// undefined -> default level. Any other value must be one of the two
// allowed levels — a typo is rejected, never silently defaulted.
const parseCategoryLevel = (value) => {
  if (value === undefined) {
    return { ok: true, level: DEFAULT_CATEGORY_LEVEL };
  }
  if (!CATEGORY_LEVELS.includes(value)) {
    return { ok: false, status: 400, message: MESSAGES.invalidCategoryLevel };
  }
  return { ok: true, level: value };
};

// Existence + parent/child checks for a complete path. The
// sub-subcategory step only runs at "subSubCategory" level.
const validateCategoryPath = async ({ categoryId, subcategoryId, subSubCategoryId, categoryLevel }) => {
  const parentCategory = await Category.findById(categoryId);
  if (!parentCategory) {
    return { ok: false, status: 404, message: MESSAGES.categoryNotFound };
  }

  const parentSubcategory = await Subcategory.findOne({
    _id: subcategoryId,
    category: categoryId,
  });
  if (!parentSubcategory) {
    return { ok: false, status: 400, message: MESSAGES.subcategoryMismatch };
  }

  if (categoryLevel !== "subcategory") {
    const parentSubSubcategory = await SubSubcategory.findOne({
      _id: subSubCategoryId,
      subcategory: subcategoryId,
      category: categoryId,
    });
    if (!parentSubSubcategory) {
      return { ok: false, status: 400, message: MESSAGES.subSubcategoryMismatch };
    }
  }

  return { ok: true };
};

// True when two paths are the same placement. The sub-subcategory is
// only compared at "subSubCategory" level. Null-safe — a
// subcategory-level path has no subSubCategoryId at all.
const samePath = (a, b) => {
  const levelA = a.categoryLevel || DEFAULT_CATEGORY_LEVEL;
  const levelB = b.categoryLevel || DEFAULT_CATEGORY_LEVEL;
  if (levelA !== levelB) return false;
  if (idStr(a.categoryId) !== idStr(b.categoryId)) return false;
  if (idStr(a.subcategoryId) !== idStr(b.subcategoryId)) return false;
  if (levelA === "subcategory") return true;
  return idStr(a.subSubCategoryId) === idStr(b.subSubCategoryId);
};

// Used by the partial-update endpoints (PUT /api/products/:id and the
// dashboard's PUT /api/seller/dashboard/product/:productId). Builds the
// path the product WILL have after this request — fields present in the
// body override the stored ones — and validates that whole resulting
// path, so a partial update can never leave a broken chain behind.
//
// Returns:
//   { ok: true, touched: false }                    — no category field sent
//   { ok: true, touched: true, changed, path }      — valid resulting path
//   { ok: false, status, message }                  — reject the request
const resolveUpdatedCategoryPath = async (product, body) => {
  const { categoryId, subcategoryId, subsubcategoryId, categoryLevel } = body;

  const touched = [categoryId, subcategoryId, subsubcategoryId, categoryLevel].some(
    (value) => value !== undefined
  );
  if (!touched) {
    return { ok: true, touched: false };
  }

  let level = product.categoryLevel || DEFAULT_CATEGORY_LEVEL;
  if (categoryLevel !== undefined) {
    const parsed = parseCategoryLevel(categoryLevel);
    if (!parsed.ok) return parsed;
    level = parsed.level;
  }

  if (level === "subcategory" && subsubcategoryId !== undefined) {
    return { ok: false, status: 400, message: MESSAGES.subSubNotAllowed };
  }

  const path = {
    categoryLevel: level,
    categoryId: categoryId !== undefined ? categoryId : product.categoryId,
    subcategoryId: subcategoryId !== undefined ? subcategoryId : product.subcategoryId,
    subSubCategoryId:
      level === "subcategory"
        ? null
        : subsubcategoryId !== undefined
          ? subsubcategoryId
          : product.subSubCategoryId,
  };

  if (!path.categoryId || !mongoose.Types.ObjectId.isValid(path.categoryId)) {
    return { ok: false, status: 400, message: MESSAGES.invalidCategoryId };
  }
  if (!path.subcategoryId || !mongoose.Types.ObjectId.isValid(path.subcategoryId)) {
    return { ok: false, status: 400, message: MESSAGES.invalidSubcategoryId };
  }
  if (level === "subSubCategory") {
    if (path.subSubCategoryId === null || path.subSubCategoryId === undefined || path.subSubCategoryId === "") {
      return { ok: false, status: 400, message: MESSAGES.subSubRequired };
    }
    if (!mongoose.Types.ObjectId.isValid(path.subSubCategoryId)) {
      return { ok: false, status: 400, message: MESSAGES.invalidSubSubcategoryId };
    }
  }

  const chain = await validateCategoryPath(path);
  if (!chain.ok) return chain;

  const changed = !samePath(path, {
    categoryLevel: product.categoryLevel,
    categoryId: product.categoryId,
    subcategoryId: product.subcategoryId,
    subSubCategoryId: product.subSubCategoryId,
  });

  return { ok: true, touched: true, changed, path };
};

module.exports = {
  CATEGORY_LEVELS,
  DEFAULT_CATEGORY_LEVEL,
  CATEGORY_PATH_MESSAGES: MESSAGES,
  parseCategoryLevel,
  validateCategoryPath,
  samePath,
  resolveUpdatedCategoryPath,
};
