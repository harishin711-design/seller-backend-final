const RecentlyViewed = require("../models/recentlyViewed");

// Called from product/controllers/productController.js's viewProduct
// only when an authenticated user has been identified (never for
// guests, never for a seller token). Upserts a single row per
// (userId, productId) — updates viewedAt if the row already exists,
// otherwise creates it, so repeated views of the same product never
// accumulate duplicate history rows. The caller wraps this in its own
// try/catch and swallows any error, so a failure here can never break
// the public product-detail response.
const recordView = async (userId, productId) => {
  await RecentlyViewed.updateOne(
    { userId, productId },
    { $set: { viewedAt: new Date() } },
    { upsert: true }
  );
};

// ------------------------------------------------------------------
// @route   GET /api/user/recently-viewed
// @desc    The logged-in user's own recently viewed products, newest
//          viewed first. Only that user's own rows are ever returned
//          (same ownership convention used throughout this project —
//          queried by req.user._id, never by a client-supplied id).
//          A product that has since gone inactive (or been deleted)
//          is excluded from the results via the populate() match
//          below — the RecentlyViewed row itself is left untouched,
//          so the product reappears here automatically if it's
//          reactivated later.
// @access  Private (user)
// ------------------------------------------------------------------
const getMyRecentlyViewed = async (req, res) => {
  try {
    const entries = await RecentlyViewed.find({ userId: req.user._id })
      .sort({ viewedAt: -1 })
      .populate({ path: "productId", match: { status: "active" } });

    // populate() leaves productId as null when the match doesn't hit
    // (product inactive or deleted) — drop those rows from the
    // response rather than surfacing a null product.
    const data = entries
      .filter((entry) => entry.productId !== null)
      .map((entry) => ({
        productId: entry.productId._id,
        product: entry.productId,
        viewedAt: entry.viewedAt,
      }));

    return res.status(200).json({
      success: true,
      message: "Recently viewed products fetched successfully",
      data,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching recently viewed products",
      error: error.message,
    });
  }
};

module.exports = { recordView, getMyRecentlyViewed };
