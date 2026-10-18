const { GROUP_KEY, GROUP_LABEL, ACTIVITY_CATEGORIES, NOTICE } = require("../constants/activityConstants");
const H = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 8 — Activities & Experiences, read-only and static.
// Taxonomy/frontend support only: no database access, no catalogue,
// no booking, ticketing or payment.
// ------------------------------------------------------------------
const STATIC_SOURCE = "static-taxonomy";

// @route GET /api/travel/activities/categories — query parameters ignored
const getActivityCategories = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Activity categories fetched successfully",
    data: {
      dataSource: STATIC_SOURCE,
      group: { key: GROUP_KEY, label: GROUP_LABEL },
      listingsAvailable: false,
      bookingAvailable: false,
      notice: NOTICE,
      categories: ACTIVITY_CATEGORIES,
    },
  });

// @route GET /api/travel/activities/categories/:key — query parameters ignored
const getActivityCategory = (req, res) => {
  const { key } = req.params;
  if (!H.SLUG_PATTERN.test(key)) return H.badRequest(res, "Invalid activity category key");
  const category = ACTIVITY_CATEGORIES.find((entry) => entry.key === key);
  if (!category) return H.notFound(res, "Activity category not found");
  return res.status(200).json({
    success: true,
    message: "Activity category fetched successfully",
    data: { dataSource: STATIC_SOURCE, listingsAvailable: false, bookingAvailable: false, notice: NOTICE, category },
  });
};

module.exports = { getActivityCategories, getActivityCategory };
