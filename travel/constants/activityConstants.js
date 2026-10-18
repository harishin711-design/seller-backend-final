// ------------------------------------------------------------------
// Travel Stage 8 — Activities & Experiences (taxonomy and frontend
// support only). Keys and labels come from the Stage 1 taxonomy, which
// is read here and NOT modified. There is no activity catalogue, no
// listing, no booking, no ticketing and no payment.
// ------------------------------------------------------------------
const { TRAVEL_TAXONOMY } = require("./travelTaxonomy");

const DESCRIPTIONS = Object.freeze({
  "theme-parks": "Amusement and theme park experiences.",
  "adventure-sports": "Outdoor adventure activities such as rafting or paragliding.",
  "city-tours": "Guided and self-guided sightseeing around a city.",
  "water-activities": "Beach and water-based activities such as snorkelling or kayaking.",
  "trekking": "Hiking and multi-day trekking experiences.",
  "museum-tickets": "Entry to museums, galleries and heritage sites.",
});

const group = TRAVEL_TAXONOMY.find((entry) => entry.key === "activities");

const ACTIVITY_CATEGORIES = Object.freeze(
  group.items.map((item) => Object.freeze({ key: item.key, label: item.label, description: DESCRIPTIONS[item.key] }))
);

const NOTICE =
  "Activities & Experiences is a browse-only category in this release. No activities are listed, booked, ticketed or paid for.";

module.exports = { GROUP_KEY: group.key, GROUP_LABEL: group.label, ACTIVITY_CATEGORIES, NOTICE };
