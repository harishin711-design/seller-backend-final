const mongoose = require("mongoose");
const TravelListing = require("../models/travelListing");
const { TRAVEL_TAXONOMY, LISTABLE_VERTICALS } = require("../constants/travelTaxonomy");

// ------------------------------------------------------------------
// Travel Stage 1 — public, read-only landing/discovery APIs.
//
// Every handler in this file only reads. Nothing here creates,
// updates or deletes a document in any collection, and nothing here
// touches the physical-product domain (Product, categories, Cart,
// Order, Payment, Refund, Advertisement, RecentlyViewed, Dashboard).
// ------------------------------------------------------------------

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const ALLOWED_SORTS = ["newest"];
const ALLOWED_LISTING_QUERY_PARAMS = [
  "vertical",
  "featured",
  "hasDiscount",
  "sort",
  "limit",
  "page",
];

// A plain non-negative whole number written in digits only — so "1e1",
// "10.0", " 10", "+10" and "" are all rejected rather than coerced.
const WHOLE_NUMBER_PATTERN = /^\d+$/;

const hasDiscount = (listing) =>
  listing.discountPrice !== null && listing.discountPrice !== undefined;

// The one public shape of a listing, used by both the feed and the
// detail endpoint. Built field by field so that ownerId, status and
// __v can never leak, whatever is later added to the schema.
const toPublicListing = (listing) => {
  const discounted = hasDiscount(listing);
  const effectivePrice = discounted ? listing.discountPrice : listing.basePrice;
  const discountPercent = discounted
    ? Math.round(((listing.basePrice - listing.discountPrice) / listing.basePrice) * 100)
    : 0;

  return {
    _id: listing._id,
    vertical: listing.vertical,
    title: listing.title,
    providerName: listing.providerName,
    description: listing.description,
    images: listing.images,
    basePrice: listing.basePrice,
    discountPrice: discounted ? listing.discountPrice : null,
    effectivePrice,
    discountPercent,
    hasDiscount: discounted,
    currency: listing.currency,
    priceUnit: listing.priceUnit,
    isFeatured: listing.isFeatured,
    createdAt: listing.createdAt,
    updatedAt: listing.updatedAt,
  };
};

const badRequest = (res, message) => res.status(400).json({ success: false, message });

// ------------------------------------------------------------------
// @route   GET /api/travel/taxonomy
// @desc    The static Travel Booking taxonomy: 9 groups and their
//          entries, for "Browse Travel Categories" and navigation.
//          Served from code — no database access. Query parameters
//          are ignored.
// @access  Public
// ------------------------------------------------------------------
const getTaxonomy = (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Travel taxonomy fetched successfully",
    data: { groups: TRAVEL_TAXONOMY },
  });
};

// ------------------------------------------------------------------
// @route   GET /api/travel/listings?vertical=&featured=&hasDiscount=&sort=&limit=&page=
// @desc    Landing-page listing feed. Active listings only. Every
//          parameter is optional:
//            vertical     one listable vertical key (exact match)
//            featured     "true" keeps isFeatured listings; "false" applies no filter
//            hasDiscount  "true" keeps listings with a discount price; "false" applies no filter
//            sort         "newest" (the default and only order): createdAt desc, then _id desc
//            limit        whole number 1-50, default 10
//            page         whole number >= 1, default 1
//          Any other query parameter is rejected with 400. This is a
//          landing feed, NOT a travel search: it has no from/to/date/
//          class filtering and reports no availability.
// @access  Public
// ------------------------------------------------------------------
const listListings = async (req, res) => {
  try {
    const query = req.query || {};

    // ---- All validation happens before any database query ----
    const unsupported = Object.keys(query).filter(
      (name) => !ALLOWED_LISTING_QUERY_PARAMS.includes(name)
    );
    if (unsupported.length > 0) {
      return badRequest(
        res,
        `Unsupported query parameter(s): ${unsupported.join(", ")}. Supported parameters are: ${ALLOWED_LISTING_QUERY_PARAMS.join(", ")}`
      );
    }

    // Each parameter must be one plain string — never an array
    // (?a=1&a=2) or an object (?a[b]=1).
    for (const name of ALLOWED_LISTING_QUERY_PARAMS) {
      if (query[name] !== undefined && typeof query[name] !== "string") {
        return badRequest(res, `${name} must be provided only once as a single value`);
      }
    }

    const { vertical, featured, hasDiscount: hasDiscountParam, sort, limit, page } = query;

    if (vertical !== undefined && !LISTABLE_VERTICALS.includes(vertical)) {
      return badRequest(res, `vertical must be one of: ${LISTABLE_VERTICALS.join(", ")}`);
    }

    if (featured !== undefined && featured !== "true" && featured !== "false") {
      return badRequest(res, 'featured must be either "true" or "false"');
    }

    if (
      hasDiscountParam !== undefined &&
      hasDiscountParam !== "true" &&
      hasDiscountParam !== "false"
    ) {
      return badRequest(res, 'hasDiscount must be either "true" or "false"');
    }

    if (sort !== undefined && !ALLOWED_SORTS.includes(sort)) {
      return badRequest(res, `sort must be one of: ${ALLOWED_SORTS.join(", ")}`);
    }

    let limitNum = DEFAULT_LIMIT;
    if (limit !== undefined) {
      limitNum = WHOLE_NUMBER_PATTERN.test(limit) ? Number(limit) : NaN;
      if (!Number.isSafeInteger(limitNum) || limitNum < 1 || limitNum > MAX_LIMIT) {
        return badRequest(res, `limit must be a whole number between 1 and ${MAX_LIMIT}`);
      }
    }

    let pageNum = 1;
    if (page !== undefined) {
      pageNum = WHOLE_NUMBER_PATTERN.test(page) ? Number(page) : NaN;
      if (!Number.isSafeInteger(pageNum) || pageNum < 1) {
        return badRequest(res, "page must be a whole number of at least 1");
      }
    }

    // ---- Filter: built only from fixed, validated values ----
    const filter = { status: "active" };
    if (vertical !== undefined) filter.vertical = vertical;
    if (featured === "true") filter.isFeatured = true;
    if (hasDiscountParam === "true") filter.discountPrice = { $ne: null };

    const total = await TravelListing.countDocuments(filter);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limitNum);

    const listings = await TravelListing.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum);

    return res.status(200).json({
      success: true,
      message: "Travel listings fetched successfully",
      data: {
        listings: listings.map(toPublicListing),
        pagination: { page: pageNum, limit: limitNum, total, totalPages },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching travel listings",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/travel/listings/:id
// @desc    One active listing, in the same shape as a feed entry.
//          An inactive listing is reported exactly like a missing one.
//          Read-only: no view counter, no Recently Viewed write.
// @access  Public
// ------------------------------------------------------------------
const getListingById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return badRequest(res, "Invalid travel listing id");
    }

    const listing = await TravelListing.findOne({ _id: id, status: "active" });

    if (!listing) {
      return res.status(404).json({
        success: false,
        message: "Travel listing not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Travel listing fetched successfully",
      data: toPublicListing(listing),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching travel listing",
      error: error.message,
    });
  }
};

module.exports = { getTaxonomy, listListings, getListingById };
