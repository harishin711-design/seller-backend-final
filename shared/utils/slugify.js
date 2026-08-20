// Turns a display name into a URL-safe slug. Shared across the
// Category, Subcategory, and SubSubcategory controllers so slug
// generation stays identical everywhere it's used.
const slugify = (text) => {
  return text
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
};

module.exports = slugify;
