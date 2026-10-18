// ------------------------------------------------------------------
// Travel Stage 2 — flight search constants and small date helpers.
//
// Static, read-only configuration for the flight catalogue search.
// Nothing here touches MongoDB. The Stage 1 taxonomy file
// (travelTaxonomy.js) is NOT modified: the mapping from its Flights
// entries to search filters lives here instead.
// ------------------------------------------------------------------

// Every flight response says where the data comes from. The flight
// catalogue is fictitious internal data — not live airline schedules,
// fares or availability.
const DATA_SOURCE = "internal-catalog";

const CURRENCY = "INR";

// "Today" for departure-date checks is the calendar date in India.
const TIME_ZONE = "Asia/Kolkata";

const CABIN_CLASSES = Object.freeze([
  Object.freeze({ key: "economy", label: "Economy" }),
  Object.freeze({ key: "business", label: "Business" }),
]);

const SCOPES = Object.freeze([
  Object.freeze({ key: "domestic", label: "Domestic" }),
  Object.freeze({ key: "international", label: "International" }),
]);

// Only one-way search exists in Stage 2. Round trip and multi city
// are recognised so callers get a clear "not supported yet" answer.
const TRIP_TYPES = Object.freeze([
  Object.freeze({ key: "oneWay", label: "One Way", supported: true }),
  Object.freeze({ key: "roundTrip", label: "Round Trip", supported: false }),
  Object.freeze({ key: "multiCity", label: "Multi City", supported: false }),
]);

const SORT_OPTIONS = Object.freeze([
  Object.freeze({ key: "priceAsc", label: "Price: lowest first" }),
  Object.freeze({ key: "departureAsc", label: "Departure: earliest first" }),
  Object.freeze({ key: "durationAsc", label: "Duration: shortest first" }),
]);

const TRAVELLERS = Object.freeze({ min: 1, max: 9, default: 1 });

const DEFAULTS = Object.freeze({
  cabinClass: "economy",
  tripType: "oneWay",
  sort: "priceAsc",
  travellers: TRAVELLERS.default,
});

const SEARCH_PAGINATION = Object.freeze({ defaultLimit: 10, maxLimit: 50 });
const CHEAPEST_LIMIT = Object.freeze({ defaultLimit: 6, maxLimit: 20 });

// The Stage 1 taxonomy's Flights entries (keys from travelTaxonomy.js)
// and the search filter each one stands for.
const CATEGORY_FILTERS = Object.freeze([
  Object.freeze({ taxonomyKey: "domestic-flights", label: "Domestic Flights", filter: Object.freeze({ scope: "domestic" }), supported: true }),
  Object.freeze({ taxonomyKey: "international-flights", label: "International Flights", filter: Object.freeze({ scope: "international" }), supported: true }),
  Object.freeze({ taxonomyKey: "one-way", label: "One Way", filter: Object.freeze({ tripType: "oneWay" }), supported: true }),
  Object.freeze({ taxonomyKey: "round-trip", label: "Round Trip", filter: Object.freeze({ tripType: "roundTrip" }), supported: false }),
  Object.freeze({ taxonomyKey: "multi-city", label: "Multi City", filter: Object.freeze({ tripType: "multiCity" }), supported: false }),
  Object.freeze({ taxonomyKey: "business-class", label: "Business Class", filter: Object.freeze({ cabinClass: "business" }), supported: true }),
  Object.freeze({ taxonomyKey: "economy-class", label: "Economy Class", filter: Object.freeze({ cabinClass: "economy" }), supported: true }),
]);

const keysOf = (list) => list.map((entry) => entry.key);

// ---------------- date helpers (no external library) ----------------
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

// True only for a real calendar date written as YYYY-MM-DD.
const isCalendarDate = (value) => {
  if (typeof value !== "string" || !DATE_PATTERN.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
};

// YYYY-MM-DD plus a number of days.
const addDays = (value, days) => {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
};

// Today's calendar date in Asia/Kolkata, as YYYY-MM-DD, using Node's
// built-in Intl time-zone support.
const todayInTimeZone = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((part) => part.type === type).value;
  return `${get("year")}-${get("month")}-${get("day")}`;
};

module.exports = {
  DATA_SOURCE,
  CURRENCY,
  TIME_ZONE,
  CABIN_CLASSES,
  CABIN_CLASS_KEYS: Object.freeze(keysOf(CABIN_CLASSES)),
  SCOPES,
  SCOPE_KEYS: Object.freeze(keysOf(SCOPES)),
  TRIP_TYPES,
  TRIP_TYPE_KEYS: Object.freeze(keysOf(TRIP_TYPES)),
  SORT_OPTIONS,
  SORT_KEYS: Object.freeze(keysOf(SORT_OPTIONS)),
  TRAVELLERS,
  DEFAULTS,
  SEARCH_PAGINATION,
  CHEAPEST_LIMIT,
  CATEGORY_FILTERS,
  DATE_PATTERN,
  TIME_PATTERN,
  isCalendarDate,
  addDays,
  todayInTimeZone,
};
