const TravelTrain = require("../models/travelTrain");
const { TRAVEL_CLASSES, TRAVEL_CLASS_KEYS, QUOTAS, QUOTA_KEYS, SORT_OPTIONS, SORT_KEYS, LIMITS, DEFAULTS, CATEGORY_FILTERS } = require("../constants/trainConstants");
const H = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 6 — public, read-only train catalogue APIs.
// Fictitious internal catalogue data only. No PNR, booking, ticketing,
// payment or railway integration. Catalogue seats are never returned.
// ------------------------------------------------------------------
const SEARCH_PARAMS = ["from", "to", "departureDate", "passengers", "travelClass", "quota", "sort", "limit", "page"];
const DETAIL_PARAMS = ["passengers"];
const STATION_PATTERN = /^[A-Za-z]{2,5}$/;

const SORT_STAGES = {
  departureAsc: { departureTime: 1, fare: 1, _id: 1 },
  priceAsc: { fare: 1, departureTime: 1, _id: 1 },
  durationAsc: { durationMinutes: 1, fare: 1, _id: 1 },
};

const station = (value) => ({ code: value.code, name: value.name, city: value.city });

const toPublicTrain = (train) => ({
  _id: train._id,
  trainNumber: train.trainNumber,
  trainName: train.trainName,
  origin: station(train.origin),
  destination: station(train.destination),
  departureDate: train.departureDate,
  departureTime: train.departureTime,
  arrivalDate: train.arrivalDate,
  arrivalTime: train.arrivalTime,
  durationMinutes: train.durationMinutes,
  travelClass: train.travelClass,
  quota: train.quota,
  fare: { fare: train.fare, currency: train.currency, per: "passenger" },
});

const withPassengers = (train, passengers) =>
  Object.assign(toPublicTrain(train), { passengers, totalFare: train.fare * passengers });

// @route GET /api/travel/trains/options — static; query parameters ignored
const getTrainOptions = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Train search options fetched successfully",
    data: {
      dataSource: H.DATA_SOURCE,
      travelClasses: TRAVEL_CLASSES,
      quotas: QUOTAS,
      sortOptions: SORT_OPTIONS,
      passengers: LIMITS.passengers,
      defaults: DEFAULTS,
      categories: CATEGORY_FILTERS,
      pricing: { currency: H.CURRENCY, per: "passenger", taxesAndFeesIncluded: false },
      dateRules: { timeZone: H.TIME_ZONE, pastDatesAllowed: false },
      pnrSupported: false,
    },
  });

// @route GET /api/travel/trains/search?from=&to=&departureDate=&passengers=&travelClass=&quota=&sort=&limit=&page=
const searchTrains = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, SEARCH_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    const missing = H.missingParams(query, ["from", "to", "departureDate"]);
    if (missing.length > 0) return H.badRequest(res, `Missing required parameter(s): ${missing.join(", ")}`);
    if (!STATION_PATTERN.test(query.from)) return H.badRequest(res, "from must be a station code of 2 to 5 letters");
    if (!STATION_PATTERN.test(query.to)) return H.badRequest(res, "to must be a station code of 2 to 5 letters");
    const from = query.from.toUpperCase();
    const to = query.to.toUpperCase();
    if (from === to) return H.badRequest(res, "from and to must be different stations");
    const departureDate = H.parseUpcomingDate(query.departureDate, "departureDate", H.todayInTimeZone());
    if (departureDate.error) return H.badRequest(res, departureDate.error);
    const passengers = H.parseWholeNumber(query.passengers, DEFAULTS.passengers, LIMITS.passengers.min, LIMITS.passengers.max,
      `passengers must be a whole number between ${LIMITS.passengers.min} and ${LIMITS.passengers.max}`);
    if (passengers.error) return H.badRequest(res, passengers.error);
    const travelClass = H.parseEnum(query.travelClass, TRAVEL_CLASS_KEYS, null, "travelClass");
    if (travelClass.error) return H.badRequest(res, travelClass.error);
    const quota = H.parseEnum(query.quota, QUOTA_KEYS, DEFAULTS.quota, "quota");
    if (quota.error) return H.badRequest(res, quota.error);
    const sort = H.parseEnum(query.sort, SORT_KEYS, DEFAULTS.sort, "sort");
    if (sort.error) return H.badRequest(res, sort.error);
    const limit = H.parseWholeNumber(query.limit, LIMITS.search.defaultLimit, 1, LIMITS.search.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.search.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);
    const page = H.parseWholeNumber(query.page, 1, 1, null, "page must be a whole number of at least 1");
    if (page.error) return H.badRequest(res, page.error);

    const match = {
      status: "active",
      "origin.code": from,
      "destination.code": to,
      departureDate: departureDate.value,
      quota: quota.value,
      seatsAvailable: { $gte: passengers.value },
    };
    if (travelClass.value !== null) match.travelClass = travelClass.value;

    const [result] = await TravelTrain.aggregate([
      { $match: match }, { $sort: SORT_STAGES[sort.value] }, H.pageFacet(page.value, limit.value),
    ]);
    const { total, rows } = H.readFacet(result);
    return res.status(200).json({
      success: true,
      message: "Trains fetched successfully",
      data: {
        search: {
          from, to, departureDate: departureDate.value, passengers: passengers.value,
          travelClass: travelClass.value, quota: quota.value, sort: sort.value,
        },
        dataSource: H.DATA_SOURCE,
        trains: rows.map((train) => withPassengers(train, passengers.value)),
        pagination: H.paginationOf(page.value, limit.value, total),
      },
    });
  } catch (error) {
    return H.serverError(res, "Server error while searching trains", error);
  }
};

// @route GET /api/travel/trains/:id?passengers= — one active catalogue train fare
const getTrainById = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, DETAIL_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    if (!H.isValidId(req.params.id)) return H.badRequest(res, "Invalid train id");
    const passengers = H.parseWholeNumber(query.passengers, DEFAULTS.passengers, LIMITS.passengers.min, LIMITS.passengers.max,
      `passengers must be a whole number between ${LIMITS.passengers.min} and ${LIMITS.passengers.max}`);
    if (passengers.error) return H.badRequest(res, passengers.error);
    const train = await TravelTrain.findOne({ _id: req.params.id, status: "active" }).lean();
    if (!train) return H.notFound(res, "Train not found");
    return res.status(200).json({
      success: true,
      message: "Train fetched successfully",
      data: { dataSource: H.DATA_SOURCE, train: withPassengers(train, passengers.value) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching train", error);
  }
};

module.exports = { getTrainOptions, searchTrains, getTrainById };
