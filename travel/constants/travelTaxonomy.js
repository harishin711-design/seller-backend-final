// ------------------------------------------------------------------
// Travel Stage 1 — static, read-only Travel Booking taxonomy.
//
// This is CODE, not data: nothing here is stored in (or read from)
// MongoDB, and nothing is ever inserted into the physical-product
// categories / subcategories / subsubcategories collections. The
// labels are the Travel landing-page reference list, verbatim and in
// its order.
//
// `hasListings` says whether TravelListing documents may exist for a
// group. It is false for "Activities & Experiences" and "Visa
// Services", which are navigation-only in Stage 1.
//
// Items deliberately carry no filter mapping: what an entry such as
// "Business Class" or "Tatkal Booking" filters on is a later-stage
// search decision.
// ------------------------------------------------------------------
const slugify = require("../../shared/utils/slugify");

const GROUPS = [
  {
    key: "flights",
    label: "Flights",
    hasListings: true,
    items: [
      "Domestic Flights",
      "International Flights",
      "One Way",
      "Round Trip",
      "Multi City",
      "Business Class",
      "Economy Class",
    ],
  },
  {
    key: "hotels",
    label: "Hotels",
    hasListings: true,
    items: [
      "Luxury Hotels",
      "Budget Hotels",
      "Resorts",
      "Villas",
      "Apartments",
      "Hostels",
      "Homestays",
    ],
  },
  {
    key: "holiday-packages",
    label: "Holiday Packages",
    hasListings: true,
    items: [
      "Family Packages",
      "Honeymoon Packages",
      "Adventure Trips",
      "Group Tours",
      "Weekend Getaways",
      "International Tours",
      "Domestic Tours",
    ],
  },
  {
    key: "bus",
    label: "Bus Booking",
    hasListings: true,
    items: ["AC Buses", "Non-AC Buses", "Sleeper Buses", "Seater Buses", "Volvo Buses"],
  },
  {
    key: "train",
    label: "Train Booking",
    hasListings: true,
    items: ["Tatkal Booking", "General Booking", "First Class", "Sleeper Class", "AC Coach"],
  },
  {
    key: "car-rentals",
    label: "Car Rentals",
    hasListings: true,
    items: [
      "Self Drive Cars",
      "Chauffeur Drive",
      "Airport Transfers",
      "Luxury Cars",
      "SUVs",
      "Bike Rentals",
    ],
  },
  {
    key: "activities",
    label: "Activities & Experiences",
    hasListings: false,
    items: [
      "Theme Parks",
      "Adventure Sports",
      "City Tours",
      "Water Activities",
      "Trekking",
      "Museum Tickets",
    ],
  },
  {
    key: "visa",
    label: "Visa Services",
    hasListings: false,
    items: ["Tourist Visa", "Business Visa", "Student Visa", "Visa Assistance"],
  },
  {
    key: "travel-insurance",
    label: "Travel Insurance",
    hasListings: true,
    items: [
      "Domestic Insurance",
      "International Insurance",
      "Family Insurance",
      "Student Insurance",
    ],
  },
];

// Item keys use the same slug rule as the rest of the backend.
const TRAVEL_TAXONOMY = Object.freeze(
  GROUPS.map((group) =>
    Object.freeze({
      key: group.key,
      label: group.label,
      hasListings: group.hasListings,
      items: Object.freeze(
        group.items.map((label) => Object.freeze({ key: slugify(label), label }))
      ),
    })
  )
);

// The only values TravelListing.vertical may take.
const LISTABLE_VERTICALS = Object.freeze(
  TRAVEL_TAXONOMY.filter((group) => group.hasListings).map((group) => group.key)
);

module.exports = { TRAVEL_TAXONOMY, LISTABLE_VERTICALS };
