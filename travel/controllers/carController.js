const TravelCar = require("../models/travelCar");
const { VEHICLE_CATEGORIES, VEHICLE_CATEGORY_KEYS, SERVICE_TYPES, SERVICE_TYPE_KEYS, SORT_OPTIONS, SORT_KEYS, LIMITS, DEFAULTS, CATEGORY_FILTERS } = require("../constants/carConstants");
const H = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 7 — public, read-only car rental catalogue APIs.
// Fictitious internal catalogue data only. No booking, deposit,
// licence verification or payment. Catalogue units are never returned.
// Total = rate x days for per-day offerings; rate for per-trip ones.
// ------------------------------------------------------------------
const SEARCH_PARAMS = ["city", "pickupDate", "days", "serviceType", "vehicleCategory", "sort", "limit", "page"];
const DETAIL_PARAMS = ["days"];

const totalFor = (car, days) => {
  const effective = H.effectiveOf(car.rate, car.discountRate);
  return car.priceUnit === "perTrip" ? effective : effective * days;
};

const toPublicCar = (car) => ({
  _id: car._id,
  vehicleName: car.vehicleName,
  providerName: car.providerName,
  vehicleCategory: car.vehicleCategory,
  serviceType: car.serviceType,
  city: { name: car.city.name, slug: car.city.slug },
  seats: car.seats,
  transmission: car.transmission,
  fuelType: car.fuelType,
  rate: H.priceBlock(car.rate, car.discountRate, ["rate", "discountRate", "effectiveRate"], car.priceUnit === "perTrip" ? "trip" : "day"),
});

const withDays = (car, days) => Object.assign(toPublicCar(car), { days, totalPrice: totalFor(car, days) });

// @route GET /api/travel/cars/options — static; query parameters ignored
const getCarOptions = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Car rental options fetched successfully",
    data: {
      dataSource: H.DATA_SOURCE,
      vehicleCategories: VEHICLE_CATEGORIES,
      serviceTypes: SERVICE_TYPES,
      sortOptions: SORT_OPTIONS,
      days: LIMITS.days,
      defaults: DEFAULTS,
      categories: CATEGORY_FILTERS,
      pricing: { currency: H.CURRENCY, taxesFeesAndDepositsIncluded: false },
      dateRules: { timeZone: H.TIME_ZONE, pastDatesAllowed: false },
    },
  });

// @route GET /api/travel/cars/search?city=&pickupDate=&days=&serviceType=&vehicleCategory=&sort=&limit=&page=
const searchCars = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, SEARCH_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    const missing = H.missingParams(query, ["city", "pickupDate"]);
    if (missing.length > 0) return H.badRequest(res, `Missing required parameter(s): ${missing.join(", ")}`);
    const city = H.parsePlace(query.city, "city");
    if (city.error) return H.badRequest(res, city.error);
    const pickupDate = H.parseUpcomingDate(query.pickupDate, "pickupDate", H.todayInTimeZone());
    if (pickupDate.error) return H.badRequest(res, pickupDate.error);
    const days = H.parseWholeNumber(query.days, DEFAULTS.days, LIMITS.days.min, LIMITS.days.max,
      `days must be a whole number between ${LIMITS.days.min} and ${LIMITS.days.max}`);
    if (days.error) return H.badRequest(res, days.error);
    const serviceType = H.parseEnum(query.serviceType, SERVICE_TYPE_KEYS, null, "serviceType");
    if (serviceType.error) return H.badRequest(res, serviceType.error);
    const vehicleCategory = H.parseEnum(query.vehicleCategory, VEHICLE_CATEGORY_KEYS, null, "vehicleCategory");
    if (vehicleCategory.error) return H.badRequest(res, vehicleCategory.error);
    const sort = H.parseEnum(query.sort, SORT_KEYS, DEFAULTS.sort, "sort");
    if (sort.error) return H.badRequest(res, sort.error);
    const limit = H.parseWholeNumber(query.limit, LIMITS.search.defaultLimit, 1, LIMITS.search.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.search.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);
    const page = H.parseWholeNumber(query.page, 1, 1, null, "page must be a whole number of at least 1");
    if (page.error) return H.badRequest(res, page.error);

    const match = { status: "active", "city.slug": city.value, unitsAvailable: { $gte: 1 } };
    if (serviceType.value !== null) match.serviceType = serviceType.value;
    if (vehicleCategory.value !== null) match.vehicleCategory = vehicleCategory.value;

    const effectiveRate = { $ifNull: ["$discountRate", "$rate"] };
    const sortStage = sort.value === "nameAsc"
      ? { vehicleName: 1, totalPrice: 1, _id: 1 }
      : { totalPrice: 1, vehicleName: 1, _id: 1 };
    const [result] = await TravelCar.aggregate([
      { $match: match },
      { $addFields: { totalPrice: { $cond: [{ $eq: ["$priceUnit", "perTrip"] }, effectiveRate, { $multiply: [effectiveRate, days.value] }] } } },
      { $sort: sortStage },
      H.pageFacet(page.value, limit.value),
    ]);
    const { total, rows } = H.readFacet(result);
    return res.status(200).json({
      success: true,
      message: "Cars fetched successfully",
      data: {
        search: {
          city: city.value, pickupDate: pickupDate.value, days: days.value,
          serviceType: serviceType.value, vehicleCategory: vehicleCategory.value, sort: sort.value,
        },
        dataSource: H.DATA_SOURCE,
        cars: rows.map((car) => withDays(car, days.value)),
        pagination: H.paginationOf(page.value, limit.value, total),
      },
    });
  } catch (error) {
    return H.serverError(res, "Server error while searching cars", error);
  }
};

// @route GET /api/travel/cars/:id?days= — one active catalogue vehicle offering
const getCarById = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, DETAIL_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    if (!H.isValidId(req.params.id)) return H.badRequest(res, "Invalid car id");
    const days = H.parseWholeNumber(query.days, DEFAULTS.days, LIMITS.days.min, LIMITS.days.max,
      `days must be a whole number between ${LIMITS.days.min} and ${LIMITS.days.max}`);
    if (days.error) return H.badRequest(res, days.error);
    const car = await TravelCar.findOne({ _id: req.params.id, status: "active" }).lean();
    if (!car) return H.notFound(res, "Car not found");
    return res.status(200).json({
      success: true,
      message: "Car fetched successfully",
      data: { dataSource: H.DATA_SOURCE, car: withDays(car, days.value) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching car", error);
  }
};

module.exports = { getCarOptions, searchCars, getCarById };
