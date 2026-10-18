const mongoose = require("mongoose");
const TravelFlight = require("../models/travelFlight");
const {
  DATA_SOURCE,
  CURRENCY,
  TIME_ZONE,
  CABIN_CLASSES,
  CABIN_CLASS_KEYS,
  SCOPES,
  SCOPE_KEYS,
  TRIP_TYPES,
  TRIP_TYPE_KEYS,
  SORT_OPTIONS,
  SORT_KEYS,
  TRAVELLERS,
  DEFAULTS,
  SEARCH_PAGINATION,
  CHEAPEST_LIMIT,
  CATEGORY_FILTERS,
  isCalendarDate,
  todayInTimeZone,
} = require("../constants/flightConstants");

// ------------------------------------------------------------------
// Travel Stage 2 — public, read-only flight catalogue APIs.
//
// Every handler here only reads. Nothing creates, updates or deletes
// a document in any collection. Results come from the fictitious
// internal flight catalogue (travelflights) — never from an airline —
// and every response says so with `dataSource: "internal-catalog"`.
// The catalogue seat count is used only to filter by traveller count
// and is never returned. Only one-way search exists.
// ------------------------------------------------------------------

const WHOLE_NUMBER_PATTERN = /^\d+$/;
const AIRPORT_PATTERN = /^[A-Za-z]{3}$/;

const badRequest = (res, message) => res.status(400).json({ success: false, message });

// Rejects unsupported parameters and repeated / nested parameters.
// Returns an error message, or null when the query is acceptable.
const checkQueryShape = (query, allowed) => {
  const unsupported = Object.keys(query).filter((name) => !allowed.includes(name));
  if (unsupported.length > 0) {
    return `Unsupported query parameter(s): ${unsupported.join(", ")}. Supported parameters are: ${allowed.join(", ")}`;
  }
  for (const name of allowed) {
    if (query[name] !== undefined && typeof query[name] !== "string") {
      return `${name} must be provided only once as a single value`;
    }
  }
  return null;
};

// Parses an optional whole-number parameter. Returns { value } or { error }.
const parseWholeNumber = (raw, fallback, min, max, message) => {
  if (raw === undefined) return { value: fallback };
  const value = WHOLE_NUMBER_PATTERN.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value < min || (max !== null && value > max)) {
    return { error: message };
  }
  return { value };
};

const effectiveFareOf = (flight) =>
  flight.discountFare !== null && flight.discountFare !== undefined ? flight.discountFare : flight.baseFare;

const toPublicPlace = (place) => ({
  code: place.code,
  city: place.city,
  airportName: place.airportName,
  country: place.country,
});

// The one public shape of a flight fare. Built field by field so that
// seatsAvailable, status, ownerId, __v and timestamps can never leak.
const toPublicFlight = (flight) => {
  const hasDiscount = flight.discountFare !== null && flight.discountFare !== undefined;
  const effectiveFare = effectiveFareOf(flight);
  return {
    _id: flight._id,
    airlineName: flight.airlineName,
    airlineCode: flight.airlineCode,
    flightNumber: flight.flightNumber,
    origin: toPublicPlace(flight.origin),
    destination: toPublicPlace(flight.destination),
    scope: flight.scope,
    departureDate: flight.departureDate,
    departureTime: flight.departureTime,
    arrivalDate: flight.arrivalDate,
    arrivalTime: flight.arrivalTime,
    durationMinutes: flight.durationMinutes,
    stops: flight.stops,
    cabinClass: flight.cabinClass,
    fare: {
      baseFare: flight.baseFare,
      discountFare: hasDiscount ? flight.discountFare : null,
      effectiveFare,
      discountPercent: hasDiscount
        ? Math.round(((flight.baseFare - flight.discountFare) / flight.baseFare) * 100)
        : 0,
      hasDiscount,
      currency: flight.currency,
      per: "traveller",
    },
  };
};

// A fare for a given number of travellers (per-traveller fare x count;
// no taxes, fees or child pricing).
const withTravellers = (flight, travellers) =>
  Object.assign(toPublicFlight(flight), {
    travellers,
    totalFare: effectiveFareOf(flight) * travellers,
  });

const EFFECTIVE_FARE_STAGE = {
  $addFields: { effectiveFare: { $ifNull: ["$discountFare", "$baseFare"] } },
};

// Every order ends with _id, so equal values always come back in the same order.
const SORT_STAGES = {
  priceAsc: { effectiveFare: 1, departureTime: 1, _id: 1 },
  departureAsc: { departureTime: 1, effectiveFare: 1, _id: 1 },
  durationAsc: { durationMinutes: 1, effectiveFare: 1, _id: 1 },
};

const SEARCH_PARAMS = ["from", "to", "departureDate", "travellers", "cabinClass", "tripType", "scope", "sort", "limit", "page"];
const DETAIL_PARAMS = ["travellers"];
const CHEAPEST_PARAMS = ["scope", "cabinClass", "limit"];

// ------------------------------------------------------------------
// @route   GET /api/travel/flights/options
// @desc    Static search-form metadata: cabin classes, scopes, trip
//          types (with whether each is supported), sort options,
//          traveller range, defaults, and the mapping from the Stage 1
//          taxonomy's Flights entries to search filters. No database
//          access. Query parameters are ignored.
// @access  Public
// ------------------------------------------------------------------
const getFlightOptions = (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Flight search options fetched successfully",
    data: {
      dataSource: DATA_SOURCE,
      cabinClasses: CABIN_CLASSES,
      scopes: SCOPES,
      tripTypes: TRIP_TYPES,
      sortOptions: SORT_OPTIONS,
      travellers: TRAVELLERS,
      defaults: DEFAULTS,
      categories: CATEGORY_FILTERS,
      pricing: { currency: CURRENCY, per: "traveller", taxesAndFeesIncluded: false },
      dateRules: { timeZone: TIME_ZONE, pastDatesAllowed: false },
    },
  });
};

// ------------------------------------------------------------------
// @route   GET /api/travel/flights/search?from=&to=&departureDate=&travellers=&cabinClass=&tripType=&scope=&sort=&limit=&page=
// @desc    One-way search of the internal flight catalogue.
//            from, to       required, 3-letter airport codes (any case), different
//            departureDate  required, YYYY-MM-DD, not before today in Asia/Kolkata
//            travellers     1-9, default 1 (catalogue seats must cover it)
//            cabinClass     economy | business, default economy
//            tripType       oneWay only; roundTrip / multiCity -> 400 not supported yet
//            scope          domestic | international (optional)
//            sort           priceAsc (default) | departureAsc | durationAsc
//            limit 1-50 (default 10), page >= 1 (default 1)
//          Any other parameter -> 400. Active fares only.
// @access  Public
// ------------------------------------------------------------------
const searchFlights = async (req, res) => {
  try {
    const query = req.query || {};

    // ---- All validation happens before any database query ----
    const shapeError = checkQueryShape(query, SEARCH_PARAMS);
    if (shapeError) return badRequest(res, shapeError);

    const tripType = query.tripType !== undefined ? query.tripType : DEFAULTS.tripType;
    if (!TRIP_TYPE_KEYS.includes(tripType)) {
      return badRequest(res, `tripType must be one of: ${TRIP_TYPE_KEYS.join(", ")}`);
    }
    if (tripType !== "oneWay") {
      const label = TRIP_TYPES.find((entry) => entry.key === tripType).label;
      return badRequest(res, `${label} search is not supported yet. Only one-way search (tripType=oneWay) is available`);
    }

    const missing = ["from", "to", "departureDate"].filter((name) => query[name] === undefined || query[name] === "");
    if (missing.length > 0) {
      return badRequest(res, `Missing required parameter(s): ${missing.join(", ")}`);
    }

    if (!AIRPORT_PATTERN.test(query.from)) {
      return badRequest(res, "from must be a 3-letter airport code");
    }
    if (!AIRPORT_PATTERN.test(query.to)) {
      return badRequest(res, "to must be a 3-letter airport code");
    }
    const from = query.from.toUpperCase();
    const to = query.to.toUpperCase();
    if (from === to) {
      return badRequest(res, "from and to must be different airports");
    }

    const departureDate = query.departureDate;
    if (!isCalendarDate(departureDate)) {
      return badRequest(res, "departureDate must be a real date in YYYY-MM-DD format");
    }
    const today = todayInTimeZone();
    if (departureDate < today) {
      return badRequest(res, `departureDate must not be in the past (today is ${today} in ${TIME_ZONE})`);
    }

    const travellers = parseWholeNumber(query.travellers, TRAVELLERS.default, TRAVELLERS.min, TRAVELLERS.max,
      `travellers must be a whole number between ${TRAVELLERS.min} and ${TRAVELLERS.max}`);
    if (travellers.error) return badRequest(res, travellers.error);

    const cabinClass = query.cabinClass !== undefined ? query.cabinClass : DEFAULTS.cabinClass;
    if (!CABIN_CLASS_KEYS.includes(cabinClass)) {
      return badRequest(res, `cabinClass must be one of: ${CABIN_CLASS_KEYS.join(", ")}`);
    }

    const scope = query.scope !== undefined ? query.scope : null;
    if (scope !== null && !SCOPE_KEYS.includes(scope)) {
      return badRequest(res, `scope must be one of: ${SCOPE_KEYS.join(", ")}`);
    }

    const sort = query.sort !== undefined ? query.sort : DEFAULTS.sort;
    if (!SORT_KEYS.includes(sort)) {
      return badRequest(res, `sort must be one of: ${SORT_KEYS.join(", ")}`);
    }

    const limit = parseWholeNumber(query.limit, SEARCH_PAGINATION.defaultLimit, 1, SEARCH_PAGINATION.maxLimit,
      `limit must be a whole number between 1 and ${SEARCH_PAGINATION.maxLimit}`);
    if (limit.error) return badRequest(res, limit.error);

    const page = parseWholeNumber(query.page, 1, 1, null, "page must be a whole number of at least 1");
    if (page.error) return badRequest(res, page.error);

    // ---- Filter: built only from fixed, validated values ----
    const match = {
      status: "active",
      "origin.code": from,
      "destination.code": to,
      departureDate,
      cabinClass,
      seatsAvailable: { $gte: travellers.value },
    };
    if (scope !== null) match.scope = scope;

    const [result] = await TravelFlight.aggregate([
      { $match: match },
      EFFECTIVE_FARE_STAGE,
      { $sort: SORT_STAGES[sort] },
      {
        $facet: {
          total: [{ $count: "count" }],
          rows: [{ $skip: (page.value - 1) * limit.value }, { $limit: limit.value }],
        },
      },
    ]);

    const total = result && result.total.length > 0 ? result.total[0].count : 0;
    const rows = result ? result.rows : [];

    return res.status(200).json({
      success: true,
      message: "Flights fetched successfully",
      data: {
        search: {
          from,
          to,
          departureDate,
          travellers: travellers.value,
          cabinClass,
          tripType,
          scope,
          sort,
        },
        dataSource: DATA_SOURCE,
        flights: rows.map((flight) => withTravellers(flight, travellers.value)),
        pagination: {
          page: page.value,
          limit: limit.value,
          total,
          totalPages: total === 0 ? 0 : Math.ceil(total / limit.value),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while searching flights",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/travel/flights/cheapest?scope=&cabinClass=&limit=
// @desc    "Cheapest Flights" landing section: for each route, the
//          lowest catalogue fare among active fares in the cabin that
//          depart today or later (Asia/Kolkata) and have at least one
//          catalogue seat. Ties: earlier date, then time, then _id.
//          Routes ordered by that fare, then route codes. Computed from
//          the internal catalogue only — not a market comparison.
// @access  Public
// ------------------------------------------------------------------
const getCheapestFlights = async (req, res) => {
  try {
    const query = req.query || {};

    const shapeError = checkQueryShape(query, CHEAPEST_PARAMS);
    if (shapeError) return badRequest(res, shapeError);

    const cabinClass = query.cabinClass !== undefined ? query.cabinClass : DEFAULTS.cabinClass;
    if (!CABIN_CLASS_KEYS.includes(cabinClass)) {
      return badRequest(res, `cabinClass must be one of: ${CABIN_CLASS_KEYS.join(", ")}`);
    }

    const scope = query.scope !== undefined ? query.scope : null;
    if (scope !== null && !SCOPE_KEYS.includes(scope)) {
      return badRequest(res, `scope must be one of: ${SCOPE_KEYS.join(", ")}`);
    }

    const limit = parseWholeNumber(query.limit, CHEAPEST_LIMIT.defaultLimit, 1, CHEAPEST_LIMIT.maxLimit,
      `limit must be a whole number between 1 and ${CHEAPEST_LIMIT.maxLimit}`);
    if (limit.error) return badRequest(res, limit.error);

    const today = todayInTimeZone();
    const match = {
      status: "active",
      cabinClass,
      seatsAvailable: { $gte: 1 },
      departureDate: { $gte: today },
    };
    if (scope !== null) match.scope = scope;

    const routes = await TravelFlight.aggregate([
      { $match: match },
      EFFECTIVE_FARE_STAGE,
      { $sort: { effectiveFare: 1, departureDate: 1, departureTime: 1, _id: 1 } },
      { $group: { _id: { from: "$origin.code", to: "$destination.code" }, cheapest: { $first: "$$ROOT" } } },
      { $replaceRoot: { newRoot: "$cheapest" } },
      { $sort: { effectiveFare: 1, "origin.code": 1, "destination.code": 1 } },
      { $limit: limit.value },
    ]);

    return res.status(200).json({
      success: true,
      message: "Cheapest flights fetched successfully",
      data: {
        dataSource: DATA_SOURCE,
        filters: { cabinClass, scope },
        routes: routes.map(toPublicFlight),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching cheapest flights",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/travel/flights/:id?travellers=
// @desc    One active catalogue fare. An inactive fare is reported
//          exactly like a missing one. Describes the catalogue entry
//          only: it does not check seats or the departure date and does
//          not mean the flight can be booked.
// @access  Public
// ------------------------------------------------------------------
const getFlightById = async (req, res) => {
  try {
    const query = req.query || {};

    const shapeError = checkQueryShape(query, DETAIL_PARAMS);
    if (shapeError) return badRequest(res, shapeError);

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return badRequest(res, "Invalid flight id");
    }

    const travellers = parseWholeNumber(query.travellers, TRAVELLERS.default, TRAVELLERS.min, TRAVELLERS.max,
      `travellers must be a whole number between ${TRAVELLERS.min} and ${TRAVELLERS.max}`);
    if (travellers.error) return badRequest(res, travellers.error);

    const flight = await TravelFlight.findOne({ _id: id, status: "active" }).lean();
    if (!flight) {
      return res.status(404).json({ success: false, message: "Flight not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Flight fetched successfully",
      data: {
        dataSource: DATA_SOURCE,
        flight: withTravellers(flight, travellers.value),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching flight",
      error: error.message,
    });
  }
};

module.exports = { getFlightOptions, searchFlights, getCheapestFlights, getFlightById };
