// ------------------------------------------------------------------
// Travel Stage 3 — hotel catalogue constants (static, read-only).
// The Stage 1 taxonomy file is NOT modified; the mapping from its
// Hotels entries to search filters lives here.
// ------------------------------------------------------------------
const PROPERTY_TYPES = Object.freeze([
  Object.freeze({ key: "luxury", label: "Luxury Hotel" }),
  Object.freeze({ key: "budget", label: "Budget Hotel" }),
  Object.freeze({ key: "resort", label: "Resort" }),
  Object.freeze({ key: "villa", label: "Villa" }),
  Object.freeze({ key: "apartment", label: "Apartment" }),
  Object.freeze({ key: "hostel", label: "Hostel" }),
  Object.freeze({ key: "homestay", label: "Homestay" }),
]);

const SORT_OPTIONS = Object.freeze([
  Object.freeze({ key: "priceAsc", label: "Price: lowest first" }),
  Object.freeze({ key: "priceDesc", label: "Price: highest first" }),
  Object.freeze({ key: "nameAsc", label: "Name: A to Z" }),
]);

const LIMITS = Object.freeze({
  rooms: Object.freeze({ min: 1, max: 8, default: 1 }),
  guests: Object.freeze({ min: 1, default: 1, maxPerRoom: 6 }),
  nights: Object.freeze({ min: 1, max: 30 }),
  search: Object.freeze({ defaultLimit: 10, maxLimit: 50 }),
  trending: Object.freeze({ defaultLimit: 6, maxLimit: 20 }),
});

const DEFAULTS = Object.freeze({ rooms: 1, guests: 1, sort: "priceAsc" });

// Stage 1 taxonomy Hotels entries -> search filter
const CATEGORY_FILTERS = Object.freeze([
  Object.freeze({ taxonomyKey: "luxury-hotels", label: "Luxury Hotels", filter: Object.freeze({ propertyType: "luxury" }) }),
  Object.freeze({ taxonomyKey: "budget-hotels", label: "Budget Hotels", filter: Object.freeze({ propertyType: "budget" }) }),
  Object.freeze({ taxonomyKey: "resorts", label: "Resorts", filter: Object.freeze({ propertyType: "resort" }) }),
  Object.freeze({ taxonomyKey: "villas", label: "Villas", filter: Object.freeze({ propertyType: "villa" }) }),
  Object.freeze({ taxonomyKey: "apartments", label: "Apartments", filter: Object.freeze({ propertyType: "apartment" }) }),
  Object.freeze({ taxonomyKey: "hostels", label: "Hostels", filter: Object.freeze({ propertyType: "hostel" }) }),
  Object.freeze({ taxonomyKey: "homestays", label: "Homestays", filter: Object.freeze({ propertyType: "homestay" }) }),
]);

module.exports = {
  PROPERTY_TYPES,
  PROPERTY_TYPE_KEYS: Object.freeze(PROPERTY_TYPES.map((entry) => entry.key)),
  SORT_OPTIONS,
  SORT_KEYS: Object.freeze(SORT_OPTIONS.map((entry) => entry.key)),
  LIMITS,
  DEFAULTS,
  CATEGORY_FILTERS,
};
