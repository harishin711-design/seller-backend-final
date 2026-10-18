const TravelInsurancePlan = require("../models/travelInsurancePlan");
const { COVERAGE_SCOPES, COVERAGE_SCOPE_KEYS, PLAN_TYPES, PLAN_TYPE_KEYS, SORT_OPTIONS, SORT_KEYS, LIMITS, DEFAULTS, DISCLAIMER, CATEGORY_FILTERS } = require("../constants/insuranceConstants");
const H = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 10 — public, read-only travel insurance catalogue APIs.
// Fictitious demo plans with indicative premiums only. Not a quote;
// no policy is sold or issued; no purchase, payment or claim exists.
// Indicative total = effective premium x travellers x trip days.
// ------------------------------------------------------------------
const SEARCH_PARAMS = ["scope", "startDate", "endDate", "travellers", "planType", "sort", "limit", "page"];
const DETAIL_PARAMS = ["travellers", "tripDays"];

const EFFECTIVE = { $addFields: { effectivePremium: { $ifNull: ["$discountPremium", "$premiumPerTravellerPerDay"] } } };
const SORT_STAGES = {
  priceAsc: { effectivePremium: 1, planName: 1, _id: 1 },
  sumInsuredDesc: { sumInsured: -1, effectivePremium: 1, _id: 1 },
};

const toPublicPlan = (plan) => ({
  _id: plan._id,
  planName: plan.planName,
  providerName: plan.providerName,
  coverageScope: plan.coverageScope,
  planType: plan.planType,
  sumInsured: plan.sumInsured,
  benefits: Array.from(plan.benefits || []),
  minTripDays: plan.minTripDays,
  maxTripDays: plan.maxTripDays,
  maxTravellers: plan.maxTravellers,
  premium: H.priceBlock(plan.premiumPerTravellerPerDay, plan.discountPremium, ["premiumPerTravellerPerDay", "discountPremium", "effectivePremium"], "travellerDay"),
});

const withTrip = (plan, travellers, tripDays) =>
  Object.assign(toPublicPlan(plan), {
    travellers,
    tripDays,
    indicativeTotal: H.effectiveOf(plan.premiumPerTravellerPerDay, plan.discountPremium) * travellers * tripDays,
  });

// @route GET /api/travel/insurance/options — static; query parameters ignored
const getInsuranceOptions = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Travel insurance options fetched successfully",
    data: {
      dataSource: H.DATA_SOURCE,
      disclaimer: DISCLAIMER,
      coverageScopes: COVERAGE_SCOPES,
      planTypes: PLAN_TYPES,
      sortOptions: SORT_OPTIONS,
      limits: { travellers: LIMITS.travellers, tripDays: LIMITS.tripDays },
      defaults: DEFAULTS,
      categories: CATEGORY_FILTERS,
      pricing: { currency: H.CURRENCY, per: "travellerDay", taxesAndFeesIncluded: false },
      dateRules: { timeZone: H.TIME_ZONE, pastDatesAllowed: false },
      policyIssued: false,
    },
  });

// @route GET /api/travel/insurance/search?scope=&startDate=&endDate=&travellers=&planType=&sort=&limit=&page=
const searchInsurancePlans = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, SEARCH_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    const missing = H.missingParams(query, ["scope", "startDate", "endDate"]);
    if (missing.length > 0) return H.badRequest(res, `Missing required parameter(s): ${missing.join(", ")}`);
    const scope = H.parseEnum(query.scope, COVERAGE_SCOPE_KEYS, null, "scope");
    if (scope.error) return H.badRequest(res, scope.error);
    const startDate = H.parseUpcomingDate(query.startDate, "startDate", H.todayInTimeZone());
    if (startDate.error) return H.badRequest(res, startDate.error);
    if (!H.isCalendarDate(query.endDate)) return H.badRequest(res, "endDate must be a real date in YYYY-MM-DD format");
    const tripDays = H.daysBetween(startDate.value, query.endDate) + 1;
    if (tripDays < LIMITS.tripDays.min) return H.badRequest(res, "endDate must not be before startDate");
    if (tripDays > LIMITS.tripDays.max) return H.badRequest(res, `A trip can be at most ${LIMITS.tripDays.max} days`);
    const travellers = H.parseWholeNumber(query.travellers, DEFAULTS.travellers, LIMITS.travellers.min, LIMITS.travellers.max,
      `travellers must be a whole number between ${LIMITS.travellers.min} and ${LIMITS.travellers.max}`);
    if (travellers.error) return H.badRequest(res, travellers.error);
    const planType = H.parseEnum(query.planType, PLAN_TYPE_KEYS, null, "planType");
    if (planType.error) return H.badRequest(res, planType.error);
    const sort = H.parseEnum(query.sort, SORT_KEYS, DEFAULTS.sort, "sort");
    if (sort.error) return H.badRequest(res, sort.error);
    const limit = H.parseWholeNumber(query.limit, LIMITS.search.defaultLimit, 1, LIMITS.search.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.search.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);
    const page = H.parseWholeNumber(query.page, 1, 1, null, "page must be a whole number of at least 1");
    if (page.error) return H.badRequest(res, page.error);

    const match = {
      status: "active",
      coverageScope: scope.value,
      minTripDays: { $lte: tripDays },
      maxTripDays: { $gte: tripDays },
      maxTravellers: { $gte: travellers.value },
    };
    if (planType.value !== null) match.planType = planType.value;

    const [result] = await TravelInsurancePlan.aggregate([
      { $match: match }, EFFECTIVE, { $sort: SORT_STAGES[sort.value] }, H.pageFacet(page.value, limit.value),
    ]);
    const { total, rows } = H.readFacet(result);
    return res.status(200).json({
      success: true,
      message: "Insurance plans fetched successfully",
      data: {
        search: {
          scope: scope.value, startDate: startDate.value, endDate: query.endDate, tripDays,
          travellers: travellers.value, planType: planType.value, sort: sort.value,
        },
        dataSource: H.DATA_SOURCE,
        disclaimer: DISCLAIMER,
        plans: rows.map((plan) => withTrip(plan, travellers.value, tripDays)),
        pagination: H.paginationOf(page.value, limit.value, total),
      },
    });
  } catch (error) {
    return H.serverError(res, "Server error while searching insurance plans", error);
  }
};

// @route GET /api/travel/insurance/:id?travellers=&tripDays= — one active demo plan
const getInsurancePlanById = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, DETAIL_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    if (!H.isValidId(req.params.id)) return H.badRequest(res, "Invalid insurance plan id");
    const travellers = H.parseWholeNumber(query.travellers, DEFAULTS.travellers, LIMITS.travellers.min, LIMITS.travellers.max,
      `travellers must be a whole number between ${LIMITS.travellers.min} and ${LIMITS.travellers.max}`);
    if (travellers.error) return H.badRequest(res, travellers.error);
    const tripDays = H.parseWholeNumber(query.tripDays, 1, LIMITS.tripDays.min, LIMITS.tripDays.max,
      `tripDays must be a whole number between ${LIMITS.tripDays.min} and ${LIMITS.tripDays.max}`);
    if (tripDays.error) return H.badRequest(res, tripDays.error);
    const plan = await TravelInsurancePlan.findOne({ _id: req.params.id, status: "active" }).lean();
    if (!plan) return H.notFound(res, "Insurance plan not found");
    return res.status(200).json({
      success: true,
      message: "Insurance plan fetched successfully",
      data: { dataSource: H.DATA_SOURCE, disclaimer: DISCLAIMER, plan: withTrip(plan, travellers.value, tripDays.value) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching insurance plan", error);
  }
};

module.exports = { getInsuranceOptions, searchInsurancePlans, getInsurancePlanById };
