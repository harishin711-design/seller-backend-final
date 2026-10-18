const TravelBus = require("../models/travelBus");
const { AC_TYPES, AC_TYPE_KEYS, SEAT_TYPES, SEAT_TYPE_KEYS, SORT_OPTIONS, SORT_KEYS, LIMITS, DEFAULTS, CATEGORY_FILTERS } = require("../constants/busConstants");
const H = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 5 — public, read-only bus catalogue APIs.
// Fictitious internal catalogue data only. No booking, seat selection,
// ticketing or payment. Catalogue seats are never returned.
// ------------------------------------------------------------------
const SEARCH_PARAMS = ["from", "to", "departureDate", "travellers", "acType", "seatType", "volvo", "sort", "limit", "page"];
const ROUTES_PARAMS = ["limit"];
const DETAIL_PARAMS = ["travellers"];

const EFFECTIVE = { $addFields: { effectiveFare: { $ifNull: ["$discountFare", "$baseFare"] } } };
const SORT_STAGES = {
  priceAsc: { effectiveFare: 1, departureTime: 1, _id: 1 },
  departureAsc: { departureTime: 1, effectiveFare: 1, _id: 1 },
  durationAsc: { durationMinutes: 1, effectiveFare: 1, _id: 1 },
};

const stop = (value) => ({ city: value.city, slug: value.slug, state: value.state });

const toPublicBus = (bus) => ({
  _id: bus._id,
  operatorName: bus.operatorName,
  serviceNumber: bus.serviceNumber,
  origin: stop(bus.origin),
  destination: stop(bus.destination),
  departureDate: bus.departureDate,
  departureTime: bus.departureTime,
  arrivalDate: bus.arrivalDate,
  arrivalTime: bus.arrivalTime,
  durationMinutes: bus.durationMinutes,
  acType: bus.acType,
  seatType: bus.seatType,
  isVolvo: bus.isVolvo,
  fare: H.priceBlock(bus.baseFare, bus.discountFare, ["baseFare", "discountFare", "effectiveFare"], "traveller"),
});

const withTravellers = (bus, travellers) =>
  Object.assign(toPublicBus(bus), { travellers, totalFare: H.effectiveOf(bus.baseFare, bus.discountFare) * travellers });

// @route GET /api/travel/buses/options — static; query parameters ignored
const getBusOptions = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Bus search options fetched successfully",
    data: {
      dataSource: H.DATA_SOURCE,
      acTypes: AC_TYPES,
      seatTypes: SEAT_TYPES,
      sortOptions: SORT_OPTIONS,
      travellers: LIMITS.travellers,
      defaults: DEFAULTS,
      categories: CATEGORY_FILTERS,
      pricing: { currency: H.CURRENCY, per: "traveller", taxesAndFeesIncluded: false },
      dateRules: { timeZone: H.TIME_ZONE, pastDatesAllowed: false },
    },
  });

// @route GET /api/travel/buses/search?from=&to=&departureDate=&travellers=&acType=&seatType=&volvo=&sort=&limit=&page=
const searchBuses = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, SEARCH_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    const missing = H.missingParams(query, ["from", "to", "departureDate"]);
    if (missing.length > 0) return H.badRequest(res, `Missing required parameter(s): ${missing.join(", ")}`);

    const from = H.parsePlace(query.from, "from");
    if (from.error) return H.badRequest(res, from.error);
    const to = H.parsePlace(query.to, "to");
    if (to.error) return H.badRequest(res, to.error);
    if (from.value === to.value) return H.badRequest(res, "from and to must be different cities");
    const departureDate = H.parseUpcomingDate(query.departureDate, "departureDate", H.todayInTimeZone());
    if (departureDate.error) return H.badRequest(res, departureDate.error);
    const travellers = H.parseWholeNumber(query.travellers, DEFAULTS.travellers, LIMITS.travellers.min, LIMITS.travellers.max,
      `travellers must be a whole number between ${LIMITS.travellers.min} and ${LIMITS.travellers.max}`);
    if (travellers.error) return H.badRequest(res, travellers.error);
    const acType = H.parseEnum(query.acType, AC_TYPE_KEYS, null, "acType");
    if (acType.error) return H.badRequest(res, acType.error);
    const seatType = H.parseEnum(query.seatType, SEAT_TYPE_KEYS, null, "seatType");
    if (seatType.error) return H.badRequest(res, seatType.error);
    const volvo = H.parseBooleanFlag(query.volvo, "volvo");
    if (volvo.error) return H.badRequest(res, volvo.error);
    const sort = H.parseEnum(query.sort, SORT_KEYS, DEFAULTS.sort, "sort");
    if (sort.error) return H.badRequest(res, sort.error);
    const limit = H.parseWholeNumber(query.limit, LIMITS.search.defaultLimit, 1, LIMITS.search.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.search.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);
    const page = H.parseWholeNumber(query.page, 1, 1, null, "page must be a whole number of at least 1");
    if (page.error) return H.badRequest(res, page.error);

    const match = {
      status: "active",
      "origin.slug": from.value,
      "destination.slug": to.value,
      departureDate: departureDate.value,
      seatsAvailable: { $gte: travellers.value },
    };
    if (acType.value !== null) match.acType = acType.value;
    if (seatType.value !== null) match.seatType = seatType.value;
    if (volvo.value === true) match.isVolvo = true;

    const [result] = await TravelBus.aggregate([
      { $match: match }, EFFECTIVE, { $sort: SORT_STAGES[sort.value] }, H.pageFacet(page.value, limit.value),
    ]);
    const { total, rows } = H.readFacet(result);
    return res.status(200).json({
      success: true,
      message: "Buses fetched successfully",
      data: {
        search: {
          from: from.value, to: to.value, departureDate: departureDate.value, travellers: travellers.value,
          acType: acType.value, seatType: seatType.value, volvo: volvo.value, sort: sort.value,
        },
        dataSource: H.DATA_SOURCE,
        buses: rows.map((bus) => withTravellers(bus, travellers.value)),
        pagination: H.paginationOf(page.value, limit.value, total),
      },
    });
  } catch (error) {
    return H.serverError(res, "Server error while searching buses", error);
  }
};

// @route GET /api/travel/buses/routes?limit= — lowest upcoming catalogue fare per route
const getBusRoutes = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, ROUTES_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    const limit = H.parseWholeNumber(query.limit, LIMITS.routes.defaultLimit, 1, LIMITS.routes.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.routes.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);
    const routes = await TravelBus.aggregate([
      { $match: { status: "active", seatsAvailable: { $gte: 1 }, departureDate: { $gte: H.todayInTimeZone() } } },
      EFFECTIVE,
      { $sort: { effectiveFare: 1, departureDate: 1, departureTime: 1, _id: 1 } },
      { $group: { _id: { from: "$origin.slug", to: "$destination.slug" }, cheapest: { $first: "$$ROOT" } } },
      { $replaceRoot: { newRoot: "$cheapest" } },
      { $sort: { effectiveFare: 1, "origin.slug": 1, "destination.slug": 1 } },
      { $limit: limit.value },
    ]);
    return res.status(200).json({
      success: true,
      message: "Bus routes fetched successfully",
      data: { dataSource: H.DATA_SOURCE, routes: routes.map(toPublicBus) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching bus routes", error);
  }
};

// @route GET /api/travel/buses/:id?travellers= — one active catalogue bus fare
const getBusById = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, DETAIL_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    if (!H.isValidId(req.params.id)) return H.badRequest(res, "Invalid bus id");
    const travellers = H.parseWholeNumber(query.travellers, DEFAULTS.travellers, LIMITS.travellers.min, LIMITS.travellers.max,
      `travellers must be a whole number between ${LIMITS.travellers.min} and ${LIMITS.travellers.max}`);
    if (travellers.error) return H.badRequest(res, travellers.error);
    const bus = await TravelBus.findOne({ _id: req.params.id, status: "active" }).lean();
    if (!bus) return H.notFound(res, "Bus not found");
    return res.status(200).json({
      success: true,
      message: "Bus fetched successfully",
      data: { dataSource: H.DATA_SOURCE, bus: withTravellers(bus, travellers.value) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching bus", error);
  }
};

module.exports = { getBusOptions, searchBuses, getBusRoutes, getBusById };
