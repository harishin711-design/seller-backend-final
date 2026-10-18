// ------------------------------------------------------------------
// Travel Stage 5 — bus catalogue constants (static, read-only).
// The Stage 1 taxonomy file is NOT modified.
// ------------------------------------------------------------------
const AC_TYPES = Object.freeze([
  Object.freeze({ key: "ac", label: "AC" }),
  Object.freeze({ key: "nonAc", label: "Non-AC" }),
]);

const SEAT_TYPES = Object.freeze([
  Object.freeze({ key: "sleeper", label: "Sleeper" }),
  Object.freeze({ key: "seater", label: "Seater" }),
]);

const SORT_OPTIONS = Object.freeze([
  Object.freeze({ key: "priceAsc", label: "Price: lowest first" }),
  Object.freeze({ key: "departureAsc", label: "Departure: earliest first" }),
  Object.freeze({ key: "durationAsc", label: "Duration: shortest first" }),
]);

const LIMITS = Object.freeze({
  travellers: Object.freeze({ min: 1, max: 6, default: 1 }),
  search: Object.freeze({ defaultLimit: 10, maxLimit: 50 }),
  routes: Object.freeze({ defaultLimit: 6, maxLimit: 20 }),
});

const DEFAULTS = Object.freeze({ travellers: 1, sort: "priceAsc" });

// Stage 1 taxonomy Bus Booking entries -> search filter
const CATEGORY_FILTERS = Object.freeze([
  Object.freeze({ taxonomyKey: "ac-buses", label: "AC Buses", filter: Object.freeze({ acType: "ac" }) }),
  Object.freeze({ taxonomyKey: "non-ac-buses", label: "Non-AC Buses", filter: Object.freeze({ acType: "nonAc" }) }),
  Object.freeze({ taxonomyKey: "sleeper-buses", label: "Sleeper Buses", filter: Object.freeze({ seatType: "sleeper" }) }),
  Object.freeze({ taxonomyKey: "seater-buses", label: "Seater Buses", filter: Object.freeze({ seatType: "seater" }) }),
  Object.freeze({ taxonomyKey: "volvo-buses", label: "Volvo Buses", filter: Object.freeze({ volvo: true }) }),
]);

module.exports = {
  AC_TYPES,
  AC_TYPE_KEYS: Object.freeze(AC_TYPES.map((entry) => entry.key)),
  SEAT_TYPES,
  SEAT_TYPE_KEYS: Object.freeze(SEAT_TYPES.map((entry) => entry.key)),
  SORT_OPTIONS,
  SORT_KEYS: Object.freeze(SORT_OPTIONS.map((entry) => entry.key)),
  LIMITS,
  DEFAULTS,
  CATEGORY_FILTERS,
};
