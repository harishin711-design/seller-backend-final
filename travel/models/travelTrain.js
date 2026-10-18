const mongoose = require("mongoose");
const { TRAVEL_CLASS_KEYS, QUOTA_KEYS } = require("../constants/trainConstants");
const { CURRENCY, TIME_PATTERN, isCalendarDate, addDays } = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 6 — TravelTrain (collection traveltrains).
//
// One document is one fictitious train run on one date, in one travel
// class and one quota, with one per-passenger fare. Internal catalogue
// data only: `seatsAvailable` is a catalogue number used to filter by
// passengers, is never changed, is never returned, and is NOT live
// railway availability. No PNR, booking, ticketing or payment.
// All runs are within one time zone: arrival = departure + duration.
// ------------------------------------------------------------------
const stationSchema = new mongoose.Schema(
  {
    code: { type: String, required: [true, "Station code is required"], match: [/^[A-Z]{2,5}$/, "Station code must be 2-5 uppercase letters"] },
    name: { type: String, required: [true, "Station name is required"], trim: true, minlength: 1, maxlength: 80 },
    city: { type: String, required: [true, "City is required"], trim: true, minlength: 1, maxlength: 60 },
  },
  { _id: false }
);

const isWholeNumber = (value) => Number.isInteger(value);
const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const travelTrainSchema = new mongoose.Schema(
  {
    trainNumber: { type: String, required: [true, "Train number is required"], match: [/^\d{5}$/, "Train number must be 5 digits"] },
    trainName: { type: String, required: [true, "Train name is required"], trim: true, minlength: 1, maxlength: 80 },
    origin: { type: stationSchema, required: [true, "Origin is required"] },
    destination: {
      type: stationSchema,
      required: [true, "Destination is required"],
      validate: {
        validator: function (value) { return !this.origin || !value || this.origin.code !== value.code; },
        message: "Origin and destination must be different stations",
      },
    },
    departureDate: { type: String, required: [true, "Departure date is required"], validate: { validator: isCalendarDate, message: "Departure date must be a real date in YYYY-MM-DD format" } },
    departureTime: { type: String, required: [true, "Departure time is required"], match: [TIME_PATTERN, "Departure time must be HH:mm"] },
    durationMinutes: {
      type: Number,
      required: [true, "Duration is required"],
      validate: { validator: (value) => isWholeNumber(value) && value >= 1 && value <= 4320, message: "Duration must be a whole number of minutes between 1 and 4320" },
    },
    arrivalDate: {
      type: String,
      required: [true, "Arrival date is required"],
      validate: {
        validator: function (value) {
          if (!isCalendarDate(value) || !isCalendarDate(this.departureDate) || !TIME_PATTERN.test(this.departureTime || "") || !isWholeNumber(this.durationMinutes)) return isCalendarDate(value);
          const end = minutesOf(this.departureTime) + this.durationMinutes;
          return value === addDays(this.departureDate, Math.floor(end / 1440));
        },
        message: "Arrival date must equal departure plus duration",
      },
    },
    arrivalTime: {
      type: String,
      required: [true, "Arrival time is required"],
      match: [TIME_PATTERN, "Arrival time must be HH:mm"],
      validate: {
        validator: function (value) {
          if (!TIME_PATTERN.test(this.departureTime || "") || !isWholeNumber(this.durationMinutes)) return true;
          return minutesOf(value) === (minutesOf(this.departureTime) + this.durationMinutes) % 1440;
        },
        message: "Arrival time must equal departure plus duration",
      },
    },
    travelClass: { type: String, required: [true, "Travel class is required"], enum: { values: TRAVEL_CLASS_KEYS, message: `Travel class must be one of: ${TRAVEL_CLASS_KEYS.join(", ")}` } },
    quota: { type: String, required: [true, "Quota is required"], enum: { values: QUOTA_KEYS, message: `Quota must be one of: ${QUOTA_KEYS.join(", ")}` } },
    // Per passenger, INR, excluding taxes and fees
    fare: { type: Number, required: [true, "Fare is required"], validate: { validator: (value) => Number.isFinite(value) && value > 0, message: "Fare must be greater than 0" } },
    currency: { type: String, default: CURRENCY, enum: { values: [CURRENCY], message: `Currency must be ${CURRENCY}` } },
    // Catalogue seat count — NOT live railway availability. Internal only.
    seatsAvailable: {
      type: Number,
      required: [true, "Seats available is required"],
      validate: { validator: (value) => isWholeNumber(value) && value >= 0, message: "Seats available must be a whole number of 0 or more" },
    },
    status: { type: String, enum: { values: ["active", "inactive"], message: "Status must be either active or inactive" }, default: "active" },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "Seller", default: null },
  },
  { timestamps: true }
);

travelTrainSchema.index({ status: 1, "origin.code": 1, "destination.code": 1, departureDate: 1, quota: 1 });

module.exports = mongoose.model("TravelTrain", travelTrainSchema);
