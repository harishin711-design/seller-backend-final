const mongoose = require("mongoose");
const { VEHICLE_CATEGORY_KEYS, SERVICE_TYPES, SERVICE_TYPE_KEYS, TRANSMISSIONS, FUEL_TYPES } = require("../constants/carConstants");
const { CURRENCY, SLUG_PATTERN } = require("../utils/catalogHelpers");
const slugify = require("../../shared/utils/slugify");

// ------------------------------------------------------------------
// Travel Stage 7 — TravelCar (collection travelcars).
//
// One document is one fictitious vehicle offering in one city, priced
// per day (self drive, chauffeur) or per trip (airport transfer).
// Internal catalogue data only: `unitsAvailable` is a catalogue number,
// is never changed, is never returned, and is NOT live or date-based
// fleet availability. No booking, deposit, licence check or payment.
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
  },
  { _id: false }
);

const isWholeNumber = (value) => Number.isInteger(value);
const unitFor = (serviceType) => (SERVICE_TYPES.find((entry) => entry.key === serviceType) || {}).priceUnit;

const travelCarSchema = new mongoose.Schema(
  {
    vehicleName: { type: String, required: [true, "Vehicle name is required"], trim: true, minlength: 1, maxlength: 80 },
    providerName: { type: String, required: [true, "Provider name is required"], trim: true, minlength: 1, maxlength: 80 },
    vehicleCategory: { type: String, required: [true, "Vehicle category is required"], enum: { values: VEHICLE_CATEGORY_KEYS, message: `Vehicle category must be one of: ${VEHICLE_CATEGORY_KEYS.join(", ")}` } },
    serviceType: { type: String, required: [true, "Service type is required"], enum: { values: SERVICE_TYPE_KEYS, message: `Service type must be one of: ${SERVICE_TYPE_KEYS.join(", ")}` } },
    city: { type: citySchema, required: [true, "City is required"] },
    seats: {
      type: Number,
      required: [true, "Seats is required"],
      validate: {
        validator: function (value) {
          if (!isWholeNumber(value) || value < 1 || value > 12) return false;
          return this.vehicleCategory !== "bike" || value <= 2;
        },
        message: "Seats must be a whole number from 1 to 12 (at most 2 for a bike)",
      },
    },
    transmission: { type: String, required: [true, "Transmission is required"], enum: { values: TRANSMISSIONS, message: `Transmission must be one of: ${TRANSMISSIONS.join(", ")}` } },
    fuelType: { type: String, required: [true, "Fuel type is required"], enum: { values: FUEL_TYPES, message: `Fuel type must be one of: ${FUEL_TYPES.join(", ")}` } },
    // INR, excluding taxes, fees and deposits; per day or per trip
    rate: { type: Number, required: [true, "Rate is required"], validate: { validator: (value) => Number.isFinite(value) && value > 0, message: "Rate must be greater than 0" } },
    discountRate: {
      type: Number,
      default: null,
      validate: {
        validator: function (value) {
          if (value === null || value === undefined) return true;
          return Number.isFinite(value) && value > 0 && value < this.rate;
        },
        message: "Discount rate must be greater than 0 and less than the rate",
      },
    },
    // perTrip exactly for airport transfers, perDay otherwise
    priceUnit: {
      type: String,
      required: [true, "Price unit is required"],
      enum: { values: ["perDay", "perTrip"], message: "Price unit must be perDay or perTrip" },
      validate: { validator: function (value) { return !this.serviceType || value === unitFor(this.serviceType); }, message: "Price unit must be perTrip for airport transfers and perDay otherwise" },
    },
    currency: { type: String, default: CURRENCY, enum: { values: [CURRENCY], message: `Currency must be ${CURRENCY}` } },
    // Catalogue unit count — NOT live fleet availability. Internal only.
    unitsAvailable: {
      type: Number,
      required: [true, "Units available is required"],
      validate: { validator: (value) => isWholeNumber(value) && value >= 0, message: "Units available must be a whole number of 0 or more" },
    },
    status: { type: String, enum: { values: ["active", "inactive"], message: "Status must be either active or inactive" }, default: "active" },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "Seller", default: null },
  },
  { timestamps: true }
);

travelCarSchema.index({ status: 1, "city.slug": 1, serviceType: 1, vehicleCategory: 1 });

module.exports = mongoose.model("TravelCar", travelCarSchema);
