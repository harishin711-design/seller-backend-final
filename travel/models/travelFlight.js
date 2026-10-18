const mongoose = require("mongoose");
const {
  CABIN_CLASS_KEYS,
  SCOPE_KEYS,
  CURRENCY,
  TIME_PATTERN,
  isCalendarDate,
  addDays,
} = require("../constants/flightConstants");

// ------------------------------------------------------------------
// Travel Stage 2 — TravelFlight.
//
// Searchable flight catalogue, stored in its own collection
// (travelflights). One document is one fictitious flight number on
// one departure date in one cabin class, with one per-traveller fare.
//
// This is internal catalogue data. It is NOT a live airline schedule,
// fare or seat inventory: `seatsAvailable` is a catalogue number used
// only to filter searches by traveller count, is never changed by any
// endpoint, and is never returned in an API response. There is no
// booking, ticketing or payment in this model.
//
// Completely separate from Stage 1's TravelListing (travellistings),
// and from every physical-product collection.
// ------------------------------------------------------------------

const placeSchema = new mongoose.Schema(
  {
    // IATA airport code
    code: {
      type: String,
      required: [true, "Airport code is required"],
      match: [/^[A-Z]{3}$/, "Airport code must be exactly 3 uppercase letters"],
    },
    city: {
      type: String,
      required: [true, "City is required"],
      trim: true,
      minlength: [1, "City is required"],
      maxlength: [80, "City must be at most 80 characters"],
    },
    airportName: {
      type: String,
      required: [true, "Airport name is required"],
      trim: true,
      minlength: [1, "Airport name is required"],
      maxlength: [80, "Airport name must be at most 80 characters"],
    },
    // ISO 3166-1 alpha-2 country code; decides domestic vs international
    country: {
      type: String,
      required: [true, "Country is required"],
      match: [/^[A-Z]{2}$/, "Country must be exactly 2 uppercase letters"],
    },
  },
  { _id: false }
);

const isWholeNumber = (value) => Number.isInteger(value);

const travelFlightSchema = new mongoose.Schema(
  {
    airlineName: {
      type: String,
      required: [true, "Airline name is required"],
      trim: true,
      minlength: [1, "Airline name is required"],
      maxlength: [80, "Airline name must be at most 80 characters"],
    },
    airlineCode: {
      type: String,
      required: [true, "Airline code is required"],
      match: [/^[A-Z0-9]{2}$/, "Airline code must be exactly 2 uppercase letters or digits"],
    },
    flightNumber: {
      type: String,
      required: [true, "Flight number is required"],
      match: [/^[A-Z0-9]{2} ?[0-9]{1,4}$/, "Flight number must look like 'D7 101'"],
      validate: {
        validator: function (value) {
          return typeof this.airlineCode === "string" && value.startsWith(this.airlineCode);
        },
        message: "Flight number must start with the airline code",
      },
    },
    origin: {
      type: placeSchema,
      required: [true, "Origin is required"],
    },
    destination: {
      type: placeSchema,
      required: [true, "Destination is required"],
      validate: {
        validator: function (value) {
          return !this.origin || !value || this.origin.code !== value.code;
        },
        message: "Origin and destination must be different airports",
      },
    },
    // Must agree with the two countries: domestic exactly when they match.
    scope: {
      type: String,
      required: [true, "Scope is required"],
      enum: { values: SCOPE_KEYS, message: `Scope must be one of: ${SCOPE_KEYS.join(", ")}` },
      validate: {
        validator: function (value) {
          if (!this.origin || !this.destination) return true;
          const sameCountry = this.origin.country === this.destination.country;
          return (value === "domestic") === sameCountry;
        },
        message: "Scope must be domestic exactly when origin and destination are in the same country",
      },
    },
    // Calendar date at the ORIGIN airport (YYYY-MM-DD). Searches match it exactly.
    departureDate: {
      type: String,
      required: [true, "Departure date is required"],
      validate: { validator: isCalendarDate, message: "Departure date must be a real date in YYYY-MM-DD format" },
    },
    // Local time at the origin airport (HH:mm)
    departureTime: {
      type: String,
      required: [true, "Departure time is required"],
      match: [TIME_PATTERN, "Departure time must be HH:mm"],
    },
    // Calendar date at the DESTINATION airport: same day or up to 2 days later
    arrivalDate: {
      type: String,
      required: [true, "Arrival date is required"],
      validate: {
        validator: function (value) {
          if (!isCalendarDate(value)) return false;
          if (!isCalendarDate(this.departureDate)) return true;
          return value >= this.departureDate && value <= addDays(this.departureDate, 2);
        },
        message: "Arrival date must be a real date on the departure date or up to 2 days later",
      },
    },
    // Local time at the destination airport (HH:mm)
    arrivalTime: {
      type: String,
      required: [true, "Arrival time is required"],
      match: [TIME_PATTERN, "Arrival time must be HH:mm"],
    },
    durationMinutes: {
      type: Number,
      required: [true, "Duration is required"],
      validate: {
        validator: (value) => isWholeNumber(value) && value >= 1 && value <= 2880,
        message: "Duration must be a whole number of minutes between 1 and 2880",
      },
    },
    stops: {
      type: Number,
      default: 0,
      validate: {
        validator: (value) => isWholeNumber(value) && value >= 0 && value <= 2,
        message: "Stops must be 0, 1 or 2",
      },
    },
    cabinClass: {
      type: String,
      required: [true, "Cabin class is required"],
      enum: { values: CABIN_CLASS_KEYS, message: `Cabin class must be one of: ${CABIN_CLASS_KEYS.join(", ")}` },
    },
    // Per traveller, INR, excluding taxes and fees
    baseFare: {
      type: Number,
      required: [true, "Base fare is required"],
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: "Base fare must be a number greater than 0",
      },
    },
    // null means "no discount"
    discountFare: {
      type: Number,
      default: null,
      validate: {
        validator: function (value) {
          if (value === null || value === undefined) return true;
          return Number.isFinite(value) && value > 0 && value < this.baseFare;
        },
        message: "Discount fare must be greater than 0 and less than the base fare",
      },
    },
    currency: {
      type: String,
      default: CURRENCY,
      enum: { values: [CURRENCY], message: `Currency must be ${CURRENCY}` },
    },
    // Catalogue seat count — NOT live availability. Internal only.
    seatsAvailable: {
      type: Number,
      required: [true, "Seats available is required"],
      validate: {
        validator: (value) => isWholeNumber(value) && value >= 0,
        message: "Seats available must be a whole number of 0 or more",
      },
    },
    status: {
      type: String,
      enum: { values: ["active", "inactive"], message: "Status must be either active or inactive" },
      default: "active",
    },
    // Reserved for a later, separately approved management API. Never public.
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      default: null,
    },
  },
  { timestamps: true }
);

// The one index on this (new) collection — serves the one-way search.
travelFlightSchema.index({
  status: 1,
  "origin.code": 1,
  "destination.code": 1,
  departureDate: 1,
  cabinClass: 1,
});

module.exports = mongoose.model("TravelFlight", travelFlightSchema);
