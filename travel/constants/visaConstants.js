// ------------------------------------------------------------------
// Travel Stage 9 — Visa Services (taxonomy and frontend support only).
// Keys and labels come from the Stage 1 taxonomy, which is read here
// and NOT modified. No visa applications are taken or processed, and
// no eligibility, fee, document or processing-time information is
// given, because those rules are set by each country and change.
// ------------------------------------------------------------------
const { TRAVEL_TAXONOMY } = require("./travelTaxonomy");

const DESCRIPTIONS = Object.freeze({
  "tourist-visa": "Visas for leisure travel and visiting family or friends.",
  "business-visa": "Visas for business meetings, conferences and work-related visits.",
  "student-visa": "Visas for study at a foreign institution.",
  "visa-assistance": "General guidance on where to find official visa information.",
});

const group = TRAVEL_TAXONOMY.find((entry) => entry.key === "visa");

const VISA_SERVICES = Object.freeze(
  group.items.map((item) => Object.freeze({ key: item.key, label: item.label, description: DESCRIPTIONS[item.key] }))
);

const NOTICE =
  "Visa Services is information-only in this release. No visa applications are taken or processed, and no eligibility, fee, document or processing-time information is provided. Check the official government or embassy source for the destination.";

module.exports = { GROUP_KEY: group.key, GROUP_LABEL: group.label, VISA_SERVICES, NOTICE };
