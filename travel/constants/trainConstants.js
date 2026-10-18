// ------------------------------------------------------------------
// Travel Stage 6 — train catalogue constants (static, read-only).
// The Stage 1 taxonomy file is NOT modified. There is no PNR, no
// booking and no railway integration; "Tatkal" is a catalogue quota
// label only and no railway booking rules are applied.
// ------------------------------------------------------------------
const TRAVEL_CLASSES = Object.freeze([
  Object.freeze({ key: "firstClass", label: "First Class" }),
  Object.freeze({ key: "sleeper", label: "Sleeper Class" }),
  Object.freeze({ key: "acCoach", label: "AC Coach" }),
]);

const QUOTAS = Object.freeze([
  Object.freeze({ key: "general", label: "General" }),
  Object.freeze({ key: "tatkal", label: "Tatkal" }),
]);

const SORT_OPTIONS = Object.freeze([
  Object.freeze({ key: "departureAsc", label: "Departure: earliest first" }),
  Object.freeze({ key: "priceAsc", label: "Price: lowest first" }),
  Object.freeze({ key: "durationAsc", label: "Duration: shortest first" }),
]);

const LIMITS = Object.freeze({
  passengers: Object.freeze({ min: 1, max: 6, default: 1 }),
  search: Object.freeze({ defaultLimit: 10, maxLimit: 50 }),
});

const DEFAULTS = Object.freeze({ passengers: 1, quota: "general", sort: "departureAsc" });

// Stage 1 taxonomy Train Booking entries -> search filter
const CATEGORY_FILTERS = Object.freeze([
  Object.freeze({ taxonomyKey: "tatkal-booking", label: "Tatkal Booking", filter: Object.freeze({ quota: "tatkal" }) }),
  Object.freeze({ taxonomyKey: "general-booking", label: "General Booking", filter: Object.freeze({ quota: "general" }) }),
  Object.freeze({ taxonomyKey: "first-class", label: "First Class", filter: Object.freeze({ travelClass: "firstClass" }) }),
  Object.freeze({ taxonomyKey: "sleeper-class", label: "Sleeper Class", filter: Object.freeze({ travelClass: "sleeper" }) }),
  Object.freeze({ taxonomyKey: "ac-coach", label: "AC Coach", filter: Object.freeze({ travelClass: "acCoach" }) }),
]);

module.exports = {
  TRAVEL_CLASSES,
  TRAVEL_CLASS_KEYS: Object.freeze(TRAVEL_CLASSES.map((entry) => entry.key)),
  QUOTAS,
  QUOTA_KEYS: Object.freeze(QUOTAS.map((entry) => entry.key)),
  SORT_OPTIONS,
  SORT_KEYS: Object.freeze(SORT_OPTIONS.map((entry) => entry.key)),
  LIMITS,
  DEFAULTS,
  CATEGORY_FILTERS,
};
