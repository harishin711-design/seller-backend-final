// ------------------------------------------------------------------
// Travel Stage 7 — car rental catalogue constants (static, read-only).
// The Stage 1 taxonomy file is NOT modified.
// ------------------------------------------------------------------
const VEHICLE_CATEGORIES = Object.freeze([
  Object.freeze({ key: "hatchback", label: "Hatchback" }),
  Object.freeze({ key: "sedan", label: "Sedan" }),
  Object.freeze({ key: "suv", label: "SUV" }),
  Object.freeze({ key: "luxury", label: "Luxury Car" }),
  Object.freeze({ key: "bike", label: "Bike" }),
]);

const SERVICE_TYPES = Object.freeze([
  Object.freeze({ key: "selfDrive", label: "Self Drive", priceUnit: "perDay" }),
  Object.freeze({ key: "chauffeur", label: "Chauffeur Drive", priceUnit: "perDay" }),
  Object.freeze({ key: "airportTransfer", label: "Airport Transfer", priceUnit: "perTrip" }),
]);

const TRANSMISSIONS = Object.freeze(["manual", "automatic"]);
const FUEL_TYPES = Object.freeze(["petrol", "diesel", "electric", "cng"]);

const SORT_OPTIONS = Object.freeze([
  Object.freeze({ key: "priceAsc", label: "Total price: lowest first" }),
  Object.freeze({ key: "nameAsc", label: "Vehicle: A to Z" }),
]);

const LIMITS = Object.freeze({
  days: Object.freeze({ min: 1, max: 30, default: 1 }),
  search: Object.freeze({ defaultLimit: 10, maxLimit: 50 }),
});

const DEFAULTS = Object.freeze({ days: 1, sort: "priceAsc" });

// Stage 1 taxonomy Car Rentals entries -> search filter
const CATEGORY_FILTERS = Object.freeze([
  Object.freeze({ taxonomyKey: "self-drive-cars", label: "Self Drive Cars", filter: Object.freeze({ serviceType: "selfDrive" }) }),
  Object.freeze({ taxonomyKey: "chauffeur-drive", label: "Chauffeur Drive", filter: Object.freeze({ serviceType: "chauffeur" }) }),
  Object.freeze({ taxonomyKey: "airport-transfers", label: "Airport Transfers", filter: Object.freeze({ serviceType: "airportTransfer" }) }),
  Object.freeze({ taxonomyKey: "luxury-cars", label: "Luxury Cars", filter: Object.freeze({ vehicleCategory: "luxury" }) }),
  Object.freeze({ taxonomyKey: "suvs", label: "SUVs", filter: Object.freeze({ vehicleCategory: "suv" }) }),
  Object.freeze({ taxonomyKey: "bike-rentals", label: "Bike Rentals", filter: Object.freeze({ vehicleCategory: "bike" }) }),
]);

module.exports = {
  VEHICLE_CATEGORIES,
  VEHICLE_CATEGORY_KEYS: Object.freeze(VEHICLE_CATEGORIES.map((entry) => entry.key)),
  SERVICE_TYPES,
  SERVICE_TYPE_KEYS: Object.freeze(SERVICE_TYPES.map((entry) => entry.key)),
  TRANSMISSIONS,
  FUEL_TYPES,
  SORT_OPTIONS,
  SORT_KEYS: Object.freeze(SORT_OPTIONS.map((entry) => entry.key)),
  LIMITS,
  DEFAULTS,
  CATEGORY_FILTERS,
};
