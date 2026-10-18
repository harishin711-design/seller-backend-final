const mongoose = require("mongoose");
const { AC_TYPE_KEYS, SEAT_TYPE_KEYS } = require("../constants/busConstants");
const { CURRENCY, SLUG_PATTERN, TIME_PATTERN, isCalendarDate, addDays } = require("../utils/catalogHelpers");
const slugify = require("../../shared/utils/slugify");

// ------------------------------------------------------------------
// Travel Stage 5 — TravelBus (collection travelbuses).
//
// One document is one fictitious bus service on one departure date,
// with one per-traveller fare. Internal catalogue data only:
// `seatsAvailable` is a catalogue number used to filter by travellers,
// is never changed by any endpoint, is never returned, and is NOT live
// availability. No booking, seat selection, ticketing or payment.
// All routes are within one time zone, so arrival must equal
// departure + duration.
// ------------------------------------------------------------------
const stopSchema = new mongoose.Schema(
  {
    city: { type: String, required: [true, "City is required"], trim: true, minlength: 1, maxlength: 60 },
    slug: {
      type: String,
      required: [true, "City slug is required"],
      match: [SLUG_PATTERN, "City slug must be lowercase words joined by hyphens"],
      validate: {
        validator: function (value) { return slugify(this.city || "") === value; },
        message: "City slug must be the slug of the city name",
      },
    },
    state: { type: String, required: [true, "State is required"], trim: true, minlength: 1, maxlength: 60 },
  },
  { _id: false }
);

const isWholeNumber = (value) => Number.isInteger(value);
const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const travelBusSchema = new mongoose.Schema(
  {
    operatorName: { type: String, required: [true, "Operator name is required"], trim: true, minlength: 1, maxlength: 80 },
    serviceNumber: { type: String, required: [true, "Service number is required"], match: [/^[A-Z0-9-]{2,12}$/, "Service number must be 2-12 uppercase letters, digits or hyphens"] },
    origin: { type: stopSchema, required: [true, "Origin is required"] },
    destination: {
      type: stopSchema,
      required: [true, "Destination is required"],
      validate: {
        validator: function (value) { return !this.origin || !value || this.origin.slug !== value.slug; },
        message: "Origin and destination must be different cities",
      },
    },
    departureDate: { type: String, required: [true, "Departure date is required"], validate: { validator: isCalendarDate, message: "Departure date must be a real date in YYYY-MM-DD format" } },
    departureTime: { type: String, required: [true, "Departure time is required"], match: [TIME_PATTERN, "Departure time must be HH:mm"] },
    durationMinutes: {
      type: Number,
      required: [true, "Duration is required"],
      validate: { validator: (value) => isWholeNumber(value) && value >= 1 && value <= 2880, message: "Duration must be a whole number of minutes between 1 and 2880" },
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
    acType: { type: String, required: [true, "AC type is required"], enum: { values: AC_TYPE_KEYS, message: `AC type must be one of: ${AC_TYPE_KEYS.join(", ")}` } },
    seatType: { type: String, required: [true, "Seat type is required"], enum: { values: SEAT_TYPE_KEYS, message: `Seat type must be one of: ${SEAT_TYPE_KEYS.join(", ")}` } },
    isVolvo: {
      type: Boolean,
      default: false,
      validate: { validator: function (value) { return value !== true || this.acType === "ac"; }, message: "A Volvo coach must be AC" },
    },
    // Per traveller, INR, excluding taxes and fees
    baseFare: { type: Number, required: [true, "Base fare is required"], validate: { validator: (value) => Number.isFinite(value) && value > 0, message: "Base fare must be greater than 0" } },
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
    currency: { type: String, default: CURRENCY, enum: { values: [CURRENCY], message: `Currency must be ${CURRENCY}` } },
    // Catalogue seat count — NOT live availability. Internal only.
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

travelBusSchema.index({ status: 1, "origin.slug": 1, "destination.slug": 1, departureDate: 1 });

module.exports = mongoose.model("TravelBus", travelBusSchema);
