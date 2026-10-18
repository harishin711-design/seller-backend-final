// ------------------------------------------------------------------
// Travel Stage 10 — travel insurance catalogue constants (static).
// The Stage 1 taxonomy file is NOT modified. Premiums are indicative
// catalogue figures only; no policy is quoted, sold or issued.
// ------------------------------------------------------------------
const COVERAGE_SCOPES = Object.freeze([
  Object.freeze({ key: "domestic", label: "Domestic" }),
  Object.freeze({ key: "international", label: "International" }),
]);

const PLAN_TYPES = Object.freeze([
  Object.freeze({ key: "individual", label: "Individual" }),
  Object.freeze({ key: "family", label: "Family" }),
  Object.freeze({ key: "student", label: "Student" }),
]);

const SORT_OPTIONS = Object.freeze([
  Object.freeze({ key: "priceAsc", label: "Indicative premium: lowest first" }),
  Object.freeze({ key: "sumInsuredDesc", label: "Sum insured: highest first" }),
]);

const LIMITS = Object.freeze({
  travellers: Object.freeze({ min: 1, max: 9, default: 1 }),
  tripDays: Object.freeze({ min: 1, max: 365 }),
  search: Object.freeze({ defaultLimit: 10, maxLimit: 50 }),
});

const DEFAULTS = Object.freeze({ travellers: 1, sort: "priceAsc" });

const DISCLAIMER =
  "Indicative catalogue premiums for fictitious demo plans only. This is not an insurance quote or offer; no policy is sold or issued and no cover is provided.";

// Stage 1 taxonomy Travel Insurance entries -> search filter
const CATEGORY_FILTERS = Object.freeze([
  Object.freeze({ taxonomyKey: "domestic-insurance", label: "Domestic Insurance", filter: Object.freeze({ scope: "domestic" }) }),
  Object.freeze({ taxonomyKey: "international-insurance", label: "International Insurance", filter: Object.freeze({ scope: "international" }) }),
  Object.freeze({ taxonomyKey: "family-insurance", label: "Family Insurance", filter: Object.freeze({ planType: "family" }) }),
  Object.freeze({ taxonomyKey: "student-insurance", label: "Student Insurance", filter: Object.freeze({ planType: "student" }) }),
]);

module.exports = {
  COVERAGE_SCOPES,
  COVERAGE_SCOPE_KEYS: Object.freeze(COVERAGE_SCOPES.map((entry) => entry.key)),
  PLAN_TYPES,
  PLAN_TYPE_KEYS: Object.freeze(PLAN_TYPES.map((entry) => entry.key)),
  SORT_OPTIONS,
  SORT_KEYS: Object.freeze(SORT_OPTIONS.map((entry) => entry.key)),
  LIMITS,
  DEFAULTS,
  DISCLAIMER,
  CATEGORY_FILTERS,
};
