const mongoose = require("mongoose");
const { PROPERTY_TYPE_KEYS, LIMITS } = require("../constants/hotelConstants");
const { CURRENCY, SLUG_PATTERN } = require("../utils/catalogHelpers");
const slugify = require("../../shared/utils/slugify");

// ------------------------------------------------------------------
// Travel Stage 3 — TravelHotel (collection travelhotels).
//
// One document is one room type at one fictitious property, with one
// nightly rate. Internal catalogue data only: `roomsAvailable` is a
// catalogue number used to filter by rooms requested, is never changed
// by any endpoint, is never returned, and is NOT date-based or live
// availability. There is no booking, reservation or payment here.
// `freeCancellation` is a display label only — nothing is ever cancelled.
// ------------------------------------------------------------------
const citySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "City name is required"], trim: true, minlength: 1, maxlength: 60 },
    slug: {
      type: String,
      required: [true, "City slug is required"],
      match: [SLUG_PATTERN, "City slug must be lowercase words joined by hyphens"],
      validate: {
        validator: function (value) { return slugify(this.name || "") === value; },
        message: "City slug must be the slug of the city name",
      },
    },
    country: { type: String, required: [true, "Country is required"], match: [/^[A-Z]{2}$/, "Country must be 2 uppercase letters"] },
  },
  { _id: false }
);

const isWholeNumber = (value) => Number.isInteger(value);

const travelHotelSchema = new mongoose.Schema(
  {
    hotelName: { type: String, required: [true, "Hotel name is required"], trim: true, minlength: 1, maxlength: 100 },
    providerName: { type: String, required: [true, "Provider name is required"], trim: true, minlength: 1, maxlength: 80 },
    propertyType: {
      type: String,
      required: [true, "Property type is required"],
      enum: { values: PROPERTY_TYPE_KEYS, message: `Property type must be one of: ${PROPERTY_TYPE_KEYS.join(", ")}` },
    },
    city: { type: citySchema, required: [true, "City is required"] },
    roomType: { type: String, required: [true, "Room type is required"], trim: true, minlength: 1, maxlength: 60 },
    maxGuestsPerRoom: {
      type: Number,
      required: [true, "Maximum guests per room is required"],
      validate: {
        validator: (value) => isWholeNumber(value) && value >= 1 && value <= LIMITS.guests.maxPerRoom,
        message: `Maximum guests per room must be a whole number from 1 to ${LIMITS.guests.maxPerRoom}`,
      },
    },
    // Per room per night, INR, excluding taxes and fees
    nightlyRate: {
      type: Number,
      required: [true, "Nightly rate is required"],
      validate: { validator: (value) => Number.isFinite(value) && value > 0, message: "Nightly rate must be greater than 0" },
    },
    discountRate: {
      type: Number,
      default: null,
      validate: {
        validator: function (value) {
          if (value === null || value === undefined) return true;
          return Number.isFinite(value) && value > 0 && value < this.nightlyRate;
        },
        message: "Discount rate must be greater than 0 and less than the nightly rate",
      },
    },
    currency: { type: String, default: CURRENCY, enum: { values: [CURRENCY], message: `Currency must be ${CURRENCY}` } },
    freeCancellation: { type: Boolean, default: false },
    amenities: {
      type: [String],
      default: [],
      validate: { validator: (value) => Array.isArray(value) && value.length <= 10, message: "At most 10 amenities" },
    },
    // Catalogue room count — NOT live or date-based availability. Internal only.
    roomsAvailable: {
      type: Number,
      required: [true, "Rooms available is required"],
      validate: { validator: (value) => isWholeNumber(value) && value >= 0, message: "Rooms available must be a whole number of 0 or more" },
    },
    isFeatured: { type: Boolean, default: false },
    status: { type: String, enum: { values: ["active", "inactive"], message: "Status must be either active or inactive" }, default: "active" },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "Seller", default: null },
  },
  { timestamps: true }
);

travelHotelSchema.index({ status: 1, "city.slug": 1, propertyType: 1 });

module.exports = mongoose.model("TravelHotel", travelHotelSchema);
