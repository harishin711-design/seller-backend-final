// ------------------------------------------------------------------
// Travel Stage 4 — holiday package catalogue constants (static).
// The Stage 1 taxonomy file is NOT modified.
// ------------------------------------------------------------------
const PACKAGE_TYPES = Object.freeze([
  Object.freeze({ key: "family", label: "Family Package" }),
  Object.freeze({ key: "honeymoon", label: "Honeymoon Package" }),
  Object.freeze({ key: "adventure", label: "Adventure Trip" }),
  Object.freeze({ key: "group", label: "Group Tour" }),
  Object.freeze({ key: "weekend", label: "Weekend Getaway" }),
]);

const SCOPES = Object.freeze([
  Object.freeze({ key: "domestic", label: "Domestic" }),
  Object.freeze({ key: "international", label: "International" }),
]);

const SORT_OPTIONS = Object.freeze([
  Object.freeze({ key: "priceAsc", label: "Price: lowest first" }),
  Object.freeze({ key: "startDateAsc", label: "Start date: earliest first" }),
  Object.freeze({ key: "durationAsc", label: "Duration: shortest first" }),
]);

const LIMITS = Object.freeze({
  travellers: Object.freeze({ min: 1, max: 20, default: 1 }),
  nights: Object.freeze({ min: 1, max: 30 }),
  search: Object.freeze({ defaultLimit: 10, maxLimit: 50 }),
  trending: Object.freeze({ defaultLimit: 6, maxLimit: 20 }),
});

const DEFAULTS = Object.freeze({ travellers: 1, sort: "priceAsc" });

// Stage 1 taxonomy Holiday Packages entries -> search filter
const CATEGORY_FILTERS = Object.freeze([
  Object.freeze({ taxonomyKey: "family-packages", label: "Family Packages", filter: Object.freeze({ packageType: "family" }) }),
  Object.freeze({ taxonomyKey: "honeymoon-packages", label: "Honeymoon Packages", filter: Object.freeze({ packageType: "honeymoon" }) }),
  Object.freeze({ taxonomyKey: "adventure-trips", label: "Adventure Trips", filter: Object.freeze({ packageType: "adventure" }) }),
  Object.freeze({ taxonomyKey: "group-tours", label: "Group Tours", filter: Object.freeze({ packageType: "group" }) }),
  Object.freeze({ taxonomyKey: "weekend-getaways", label: "Weekend Getaways", filter: Object.freeze({ packageType: "weekend" }) }),
  Object.freeze({ taxonomyKey: "international-tours", label: "International Tours", filter: Object.freeze({ scope: "international" }) }),
  Object.freeze({ taxonomyKey: "domestic-tours", label: "Domestic Tours", filter: Object.freeze({ scope: "domestic" }) }),
]);

module.exports = {
  PACKAGE_TYPES,
  PACKAGE_TYPE_KEYS: Object.freeze(PACKAGE_TYPES.map((entry) => entry.key)),
  SCOPES,
  SCOPE_KEYS: Object.freeze(SCOPES.map((entry) => entry.key)),
  SORT_OPTIONS,
  SORT_KEYS: Object.freeze(SORT_OPTIONS.map((entry) => entry.key)),
  LIMITS,
  DEFAULTS,
  CATEGORY_FILTERS,
};
