const TravelHotel = require("../models/travelHotel");
const { PROPERTY_TYPES, PROPERTY_TYPE_KEYS, SORT_OPTIONS, SORT_KEYS, LIMITS, DEFAULTS, CATEGORY_FILTERS } = require("../constants/hotelConstants");
const H = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 3 — public, read-only hotel catalogue APIs.
// Fictitious internal catalogue data only (dataSource "internal-catalog").
// No booking, reservation, payment, cancellation or live availability.
// Rooms are a catalogue count only; dates are used to count nights.
// ------------------------------------------------------------------
const SEARCH_PARAMS = ["city", "checkIn", "checkOut", "rooms", "guests", "propertyType", "freeCancellation", "sort", "limit", "page"];
const TRENDING_PARAMS = ["city", "limit"];
const DETAIL_PARAMS = ["nights", "rooms"];

const EFFECTIVE = { $addFields: { effectiveRate: { $ifNull: ["$discountRate", "$nightlyRate"] } } };
const SORT_STAGES = {
  priceAsc: { effectiveRate: 1, hotelName: 1, _id: 1 },
  priceDesc: { effectiveRate: -1, hotelName: 1, _id: 1 },
  nameAsc: { hotelName: 1, effectiveRate: 1, _id: 1 },
};

const toPublicHotel = (hotel) => ({
  _id: hotel._id,
  hotelName: hotel.hotelName,
  providerName: hotel.providerName,
  propertyType: hotel.propertyType,
  city: { name: hotel.city.name, slug: hotel.city.slug, country: hotel.city.country },
  roomType: hotel.roomType,
  maxGuestsPerRoom: hotel.maxGuestsPerRoom,
  freeCancellation: hotel.freeCancellation,
  amenities: Array.from(hotel.amenities || []),
  rate: H.priceBlock(hotel.nightlyRate, hotel.discountRate, ["nightlyRate", "discountRate", "effectiveRate"], "roomNight"),
});

const withStay = (hotel, nights, rooms) =>
  Object.assign(toPublicHotel(hotel), {
    nights,
    rooms,
    totalPrice: H.effectiveOf(hotel.nightlyRate, hotel.discountRate) * nights * rooms,
  });

// @route GET /api/travel/hotels/options — static; query parameters ignored
const getHotelOptions = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Hotel search options fetched successfully",
    data: {
      dataSource: H.DATA_SOURCE,
      propertyTypes: PROPERTY_TYPES,
      sortOptions: SORT_OPTIONS,
      limits: { rooms: LIMITS.rooms, guests: LIMITS.guests, nights: LIMITS.nights },
      defaults: DEFAULTS,
      categories: CATEGORY_FILTERS,
      pricing: { currency: H.CURRENCY, per: "roomNight", taxesAndFeesIncluded: false },
      dateRules: { timeZone: H.TIME_ZONE, pastDatesAllowed: false },
    },
  });

// @route GET /api/travel/hotels/search?city=&checkIn=&checkOut=&rooms=&guests=&propertyType=&freeCancellation=&sort=&limit=&page=
const searchHotels = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, SEARCH_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);

    const missing = H.missingParams(query, ["city", "checkIn", "checkOut"]);
    if (missing.length > 0) return H.badRequest(res, `Missing required parameter(s): ${missing.join(", ")}`);

    const city = H.parsePlace(query.city, "city");
    if (city.error) return H.badRequest(res, city.error);

    const today = H.todayInTimeZone();
    const checkIn = H.parseUpcomingDate(query.checkIn, "checkIn", today);
    if (checkIn.error) return H.badRequest(res, checkIn.error);
    if (!H.isCalendarDate(query.checkOut)) return H.badRequest(res, "checkOut must be a real date in YYYY-MM-DD format");
    const nights = H.daysBetween(checkIn.value, query.checkOut);
    if (nights < LIMITS.nights.min) return H.badRequest(res, "checkOut must be after checkIn");
    if (nights > LIMITS.nights.max) return H.badRequest(res, `A stay can be at most ${LIMITS.nights.max} nights`);

    const rooms = H.parseWholeNumber(query.rooms, DEFAULTS.rooms, LIMITS.rooms.min, LIMITS.rooms.max,
      `rooms must be a whole number between ${LIMITS.rooms.min} and ${LIMITS.rooms.max}`);
    if (rooms.error) return H.badRequest(res, rooms.error);
    const maxGuests = rooms.value * LIMITS.guests.maxPerRoom;
    const guests = H.parseWholeNumber(query.guests, DEFAULTS.guests, 1, null, "guests must be a whole number of at least 1");
    if (guests.error) return H.badRequest(res, guests.error);
    if (guests.value < rooms.value) return H.badRequest(res, "guests must be at least the number of rooms");
    if (guests.value > maxGuests) return H.badRequest(res, `At most ${LIMITS.guests.maxPerRoom} guests per room (${maxGuests} for ${rooms.value} room(s))`);

    const propertyType = H.parseEnum(query.propertyType, PROPERTY_TYPE_KEYS, null, "propertyType");
    if (propertyType.error) return H.badRequest(res, propertyType.error);
    const freeCancellation = H.parseBooleanFlag(query.freeCancellation, "freeCancellation");
    if (freeCancellation.error) return H.badRequest(res, freeCancellation.error);
    const sort = H.parseEnum(query.sort, SORT_KEYS, DEFAULTS.sort, "sort");
    if (sort.error) return H.badRequest(res, sort.error);
    const limit = H.parseWholeNumber(query.limit, LIMITS.search.defaultLimit, 1, LIMITS.search.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.search.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);
    const page = H.parseWholeNumber(query.page, 1, 1, null, "page must be a whole number of at least 1");
    if (page.error) return H.badRequest(res, page.error);

    const match = {
      status: "active",
      "city.slug": city.value,
      roomsAvailable: { $gte: rooms.value },
      maxGuestsPerRoom: { $gte: Math.ceil(guests.value / rooms.value) },
    };
    if (propertyType.value !== null) match.propertyType = propertyType.value;
    if (freeCancellation.value === true) match.freeCancellation = true;

    const [result] = await TravelHotel.aggregate([
      { $match: match }, EFFECTIVE, { $sort: SORT_STAGES[sort.value] }, H.pageFacet(page.value, limit.value),
    ]);
    const { total, rows } = H.readFacet(result);

    return res.status(200).json({
      success: true,
      message: "Hotels fetched successfully",
      data: {
        search: {
          city: city.value, checkIn: checkIn.value, checkOut: query.checkOut, nights, rooms: rooms.value, guests: guests.value,
          propertyType: propertyType.value, freeCancellation: freeCancellation.value, sort: sort.value,
        },
        dataSource: H.DATA_SOURCE,
        hotels: rows.map((hotel) => withStay(hotel, nights, rooms.value)),
        pagination: H.paginationOf(page.value, limit.value, total),
      },
    });
  } catch (error) {
    return H.serverError(res, "Server error while searching hotels", error);
  }
};

// @route GET /api/travel/hotels/trending?city=&limit= — featured stays (manager-set flag; not demand-based)
const getTrendingHotels = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, TRENDING_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    let city = null;
    if (query.city !== undefined) {
      const parsed = H.parsePlace(query.city, "city");
      if (parsed.error) return H.badRequest(res, parsed.error);
      city = parsed.value;
    }
    const limit = H.parseWholeNumber(query.limit, LIMITS.trending.defaultLimit, 1, LIMITS.trending.maxLimit,
      `limit must be a whole number between 1 and ${LIMITS.trending.maxLimit}`);
    if (limit.error) return H.badRequest(res, limit.error);

    const match = { status: "active", isFeatured: true, roomsAvailable: { $gte: 1 } };
    if (city !== null) match["city.slug"] = city;
    const hotels = await TravelHotel.aggregate([
      { $match: match }, EFFECTIVE, { $sort: SORT_STAGES.priceAsc }, { $limit: limit.value },
    ]);
    return res.status(200).json({
      success: true,
      message: "Trending stays fetched successfully",
      data: { dataSource: H.DATA_SOURCE, filters: { city }, hotels: hotels.map(toPublicHotel) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching trending stays", error);
  }
};

// @route GET /api/travel/hotels/:id?nights=&rooms= — one active catalogue room type
const getHotelById = async (req, res) => {
  try {
    const query = req.query || {};
    const shapeError = H.checkQueryShape(query, DETAIL_PARAMS);
    if (shapeError) return H.badRequest(res, shapeError);
    if (!H.isValidId(req.params.id)) return H.badRequest(res, "Invalid hotel id");
    const nights = H.parseWholeNumber(query.nights, 1, LIMITS.nights.min, LIMITS.nights.max,
      `nights must be a whole number between ${LIMITS.nights.min} and ${LIMITS.nights.max}`);
    if (nights.error) return H.badRequest(res, nights.error);
    const rooms = H.parseWholeNumber(query.rooms, DEFAULTS.rooms, LIMITS.rooms.min, LIMITS.rooms.max,
      `rooms must be a whole number between ${LIMITS.rooms.min} and ${LIMITS.rooms.max}`);
    if (rooms.error) return H.badRequest(res, rooms.error);

    const hotel = await TravelHotel.findOne({ _id: req.params.id, status: "active" }).lean();
    if (!hotel) return H.notFound(res, "Hotel not found");
    return res.status(200).json({
      success: true,
      message: "Hotel fetched successfully",
      data: { dataSource: H.DATA_SOURCE, hotel: withStay(hotel, nights.value, rooms.value) },
    });
  } catch (error) {
    return H.serverError(res, "Server error while fetching hotel", error);
  }
};

module.exports = { getHotelOptions, searchHotels, getTrendingHotels, getHotelById };
