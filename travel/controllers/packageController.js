const TravelPackage = require("../models/travelPackage");
const { PACKAGE_TYPES, PACKAGE_TYPE_KEYS, SCOPES, SCOPE_KEYS, SORT_OPTIONS, SORT_KEYS, LIMITS, DEFAULTS, CATEGORY_FILTERS } = require("../constants/packageConstants");
const H = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 4 — public, read-only holiday package catalogue APIs.
// Fictitious internal catalogue data only. No booking or payment.
// Only packages starting today or later (Asia/Kolkata) are listed.
// ------------------------------------------------------------------
const SEARCH_PARAMS = ["destination", "from", "startDate", "minNights", "maxNights", "travellers", "packageType", "scope", "sort", "limit", "page"];
const TRENDING_PARAMS = ["scope", "limit"];
const DETAIL_PARAMS = ["travellers"];

const EFFECTIVE = { $addFields: { effectivePrice: { $ifNull: ["$discountPrice", "$pricePerPerson"] } } };
const SORT_STAGES = {
  priceAsc: { effectivePrice: 1, startDate: 1, _id: 1 },
  startDateAsc: { startDate: 1, effectivePrice: 1, _id: 1 },
  durationAsc: { durationNights: 1, effectivePrice: 1, _id: 1 },
};

const place = (value) => ({ name: value.name, slug: value.slug, country: value.country });

const toPublicPackage = (pkg) => ({
  _id: pkg._id,
  packageName: pkg.packageName,
  providerName: pkg.providerName,
  packageType: pkg.packageType,
  scope: pkg.scope,
  destination: place(pkg.destination),
  departureCity: place(pkg.departureCity),
  startDate: pkg.startDate,
  endDate: H.addDays(pkg.startDate, pkg.durationNights),
  durationNights: pkg.durationNights,
  durationDays: pkg.durationNights + 1,
  inclusions: Array.from(pkg.inclusions || []),
  price: H.priceBlock(pkg.pricePerPerson, pkg.discountPrice, ["pricePerPerson", "discountPrice", "effectivePrice"], "person"),
});

const withTravellers = (pkg, travellers) =>
  Object.assign(toPublicPackage(pkg), { travellers, totalPrice: H.effectiveOf(pkg.pricePerPerson, pkg.discountPrice) * travellers });

// @route GET /api/travel/packages/options — static; query parameters ignored
const getPackageOptions = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Holiday package options fetched successfully",
    data: {
      dataSource: H.DATA_SOURCE,
      packageTypes: PACKAGE_TYPES,
      scopes: SCOPES,
      sortOptions: SORT_OPTIONS,
      limits: { travellers: LIMITS.travellers, nights: LIMITS.nights },
      defaults: DEFAULTS,
      categories: CATEGORY_FILTERS,
      pricing: { currency: H.CURRENCY, per: "person", taxesAndFeesIncluded: false },
      dateRules: { timeZone: H.TIME_ZONE, pastDatesAllowed: false },
    },
  });

// @route GET /api/travel/packages/search?destination=&from=&startDate=&minNights=&maxNights=&travellers=&packageType=&scope=&sort=&limit=&page=
// Every parameter is optional; without filters it lists all upcoming packages.
const searchPackages = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, SEARCH_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);

    const today = H.todayInTimeZone();
    let destination = null;
    if (query.destination !== undefined) {
      const parsed = H.parsePlace(query.destination, "destination");
      if (parsed.error) return H.badRequest(res, parsed.error);
      destination = parsed.value;
    }
    let from = null;
    if (query.from !== undefined) {
      const parsed = H.parsePlace(query.from, "from");
      if (parsed.error) return H.badRequest(res, parsed.error);
      from = parsed.value;
    }
    let startDate = null;
    if (query.startDate !== undefined) {
      const parsed = H.parseUpcomingDate(query.startDate, "startDate", today);
      if (parsed.error) return H.badRequest(res, parsed.error);
      startDate = parsed.value;
    }
    const nightsMessage = `must be a whole number between ${LIMITS.nights.min} and ${LIMITS.nights.max}`;
    const minNights = H.parseWholeNumber(query.minNights, null, LIMITS.nights.min, LIMITS.nights.max, `minNights ${nightsMessage}`);
    if (minNights.error) return H.badRequest(res, minNights.error);
    const maxNights = H.parseWholeNumber(query.maxNights, null, LIMITS.nights.min, LIMITS.nights.max, `maxNights ${nightsMessage}`);
    if (maxNights.error) return H.badRequest(res, maxNights.error);
    if (minNights.value !== null && maxNights.value !== null && minNights.value > maxNights.value) {
      return H.badRequest(res, "minNights must not be greater than maxNights");
    }
    const travellers = H.parseWholeNumber(query.travellers, DEFAULTS.travellers, LIMITS.travellers.min, LIMITS.travellers.max,
      `travellers must be a whole number between ${LIMITS.travellers.min} and ${LIMITS.travellers.max}`);
    if (travellers.error) return H.badRequest(res, travellers.error);
    const packageType = H.parseEnum(query.packageType, PACKAGE_TYPE_KEYS, null, "packageType");
    if (packageType.error) return H.badRequest(res, packageType.error);
    const scope = H.parseEnum(query.scope, SCOPE_KEYS, null, "scope");
    if (scope.error) return H.badRequest(res, scope.error);
    const sort = H.parseEnum(query.sort, SORT_KEYS, DEFAULTS.sort, "sort");
    if (sort.error) return H.badRequest(res, sort.error);
    const limit = H.parseWholeNumber(query.limit, LIMITS.search.defaultLimit, 1, LIMITS.search.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.search.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);
    const page = H.parseWholeNumber(query.page, 1, 1, null, "page must be a whole number of at least 1");
    if (page.error) return H.badRequest(res, page.error);

    const match = { status: "active", slotsAvailable: { $gte: travellers.value } };
    match.startDate = startDate !== null ? startDate : { $gte: today };
    if (destination !== null) match["destination.slug"] = destination;
    if (from !== null) match["departureCity.slug"] = from;
    if (minNights.value !== null || maxNights.value !== null) {
      match.durationNights = {};
      if (minNights.value !== null) match.durationNights.$gte = minNights.value;
      if (maxNights.value !== null) match.durationNights.$lte = maxNights.value;
    }
    if (packageType.value !== null) match.packageType = packageType.value;
    if (scope.value !== null) match.scope = scope.value;

    const [result] = await TravelPackage.aggregate([
      { $match: match }, EFFECTIVE, { $sort: SORT_STAGES[sort.value] }, H.pageFacet(page.value, limit.value),
    ]);
    const { total, rows } = H.readFacet(result);
    return res.status(200).json({
      success: true,
      message: "Holiday packages fetched successfully",
      data: {
        search: {
          destination, from, startDate, minNights: minNights.value, maxNights: maxNights.value, travellers: travellers.value,
          packageType: packageType.value, scope: scope.value, sort: sort.value,
        },
        dataSource: H.DATA_SOURCE,
        packages: rows.map((pkg) => withTravellers(pkg, travellers.value)),
        pagination: H.paginationOf(page.value, limit.value, total),
      },
    });
  } catch (error) {
    return H.serverError(res, "Server error while searching holiday packages", error);
  }
};

// @route GET /api/travel/packages/trending?scope=&limit= — featured upcoming packages (manager-set flag)
const getTrendingPackages = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, TRENDING_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    const scope = H.parseEnum(query.scope, SCOPE_KEYS, null, "scope");
    if (scope.error) return H.badRequest(res, scope.error);
    const limit = H.parseWholeNumber(query.limit, LIMITS.trending.defaultLimit, 1, LIMITS.trending.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.trending.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);
    const match = { status: "active", isFeatured: true, slotsAvailable: { $gte: 1 }, startDate: { $gte: H.todayInTimeZone() } };
    if (scope.value !== null) match.scope = scope.value;
    const packages = await TravelPackage.aggregate([
      { $match: match }, EFFECTIVE, { $sort: SORT_STAGES.priceAsc }, { $limit: limit.value },
    ]);
    return res.status(200).json({
      success: true,
      message: "Trending packages fetched successfully",
      data: { dataSource: H.DATA_SOURCE, filters: { scope: scope.value }, packages: packages.map(toPublicPackage) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching trending packages", error);
  }
};

// @route GET /api/travel/packages/:id?travellers= — one active catalogue package
const getPackageById = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, DETAIL_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    if (!H.isValidId(req.params.id)) return H.badRequest(res, "Invalid package id");
    const travellers = H.parseWholeNumber(query.travellers, DEFAULTS.travellers, LIMITS.travellers.min, LIMITS.travellers.max,
      `travellers must be a whole number between ${LIMITS.travellers.min} and ${LIMITS.travellers.max}`);
    if (travellers.error) return H.badRequest(res, travellers.error);
    const pkg = await TravelPackage.findOne({ _id: req.params.id, status: "active" }).lean();
    if (!pkg) return H.notFound(res, "Holiday package not found");
    return res.status(200).json({
      success: true,
      message: "Holiday package fetched successfully",
      data: { dataSource: H.DATA_SOURCE, package: withTravellers(pkg, travellers.value) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching holiday package", error);
  }
};

module.exports = { getPackageOptions, searchPackages, getTrendingPackages, getPackageById };
