const mongoose = require("mongoose");
const { PACKAGE_TYPE_KEYS, SCOPE_KEYS, LIMITS } = require("../constants/packageConstants");
const { CURRENCY, SLUG_PATTERN, isCalendarDate } = require("../utils/catalogHelpers");
const slugify = require("../../shared/utils/slugify");

// ------------------------------------------------------------------
// Travel Stage 4 — TravelPackage (collection travelpackages).
//
// One document is one fictitious holiday package departing on one
// start date, priced per person. Internal catalogue data only:
// `slotsAvailable` is a catalogue number used to filter by travellers,
// is never changed by any endpoint, is never returned, and is NOT live
// availability. No booking, reservation or payment exists here.
// ------------------------------------------------------------------
const placeSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Place name is required"], trim: true, minlength: 1, maxlength: 60 },
    slug: {
      type: String,
      required: [true, "Place slug is required"],
      match: [SLUG_PATTERN, "Place slug must be lowercase words joined by hyphens"],
      validate: {
        validator: function (value) { return slugify(this.name || "") === value; },
        message: "Place slug must be the slug of the place name",
      },
    },
    country: { type: String, required: [true, "Country is required"], match: [/^[A-Z]{2}$/, "Country must be 2 uppercase letters"] },
  },
  { _id: false }
);

const isWholeNumber = (value) => Number.isInteger(value);

const travelPackageSchema = new mongoose.Schema(
  {
    packageName: { type: String, required: [true, "Package name is required"], trim: true, minlength: 1, maxlength: 100 },
    providerName: { type: String, required: [true, "Provider name is required"], trim: true, minlength: 1, maxlength: 80 },
    packageType: {
      type: String,
      required: [true, "Package type is required"],
      enum: { values: PACKAGE_TYPE_KEYS, message: `Package type must be one of: ${PACKAGE_TYPE_KEYS.join(", ")}` },
    },
    destination: { type: placeSchema, required: [true, "Destination is required"] },
    departureCity: {
      type: placeSchema,
      required: [true, "Departure city is required"],
      validate: {
        validator: function (value) { return !this.destination || !value || value.slug !== this.destination.slug; },
        message: "Departure city and destination must differ",
      },
    },
    // domestic exactly when departure city and destination are in the same country
    scope: {
      type: String,
      required: [true, "Scope is required"],
      enum: { values: SCOPE_KEYS, message: `Scope must be one of: ${SCOPE_KEYS.join(", ")}` },
      validate: {
        validator: function (value) {
          if (!this.destination || !this.departureCity) return true;
          return (value === "domestic") === (this.destination.country === this.departureCity.country);
        },
        message: "Scope must be domestic exactly when departure city and destination are in the same country",
      },
    },
    startDate: {
      type: String,
      required: [true, "Start date is required"],
      validate: { validator: isCalendarDate, message: "Start date must be a real date in YYYY-MM-DD format" },
    },
    durationNights: {
      type: Number,
      required: [true, "Duration is required"],
      validate: {
        validator: (value) => isWholeNumber(value) && value >= LIMITS.nights.min && value <= LIMITS.nights.max,
        message: `Duration must be a whole number of nights from ${LIMITS.nights.min} to ${LIMITS.nights.max}`,
      },
    },
    // Per person, INR, excluding taxes and fees
    pricePerPerson: {
      type: Number,
      required: [true, "Price per person is required"],
      validate: { validator: (value) => Number.isFinite(value) && value > 0, message: "Price per person must be greater than 0" },
    },
    discountPrice: {
      type: Number,
      default: null,
      validate: {
        validator: function (value) {
          if (value === null || value === undefined) return true;
          return Number.isFinite(value) && value > 0 && value < this.pricePerPerson;
        },
        message: "Discount price must be greater than 0 and less than the price per person",
      },
    },
    currency: { type: String, default: CURRENCY, enum: { values: [CURRENCY], message: `Currency must be ${CURRENCY}` } },
    inclusions: {
      type: [String],
      default: [],
      validate: { validator: (value) => Array.isArray(value) && value.length <= 10, message: "At most 10 inclusions" },
    },
    // Catalogue slot count — NOT live availability. Internal only.
    slotsAvailable: {
      type: Number,
      required: [true, "Slots available is required"],
      validate: { validator: (value) => isWholeNumber(value) && value >= 0, message: "Slots available must be a whole number of 0 or more" },
    },
    isFeatured: { type: Boolean, default: false },
    status: { type: String, enum: { values: ["active", "inactive"], message: "Status must be either active or inactive" }, default: "active" },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "Seller", default: null },
  },
  { timestamps: true }
);

travelPackageSchema.index({ status: 1, "destination.slug": 1, startDate: 1 });

module.exports = mongoose.model("TravelPackage", travelPackageSchema);
