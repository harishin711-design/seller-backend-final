const mongoose = require("mongoose");
const { COVERAGE_SCOPE_KEYS, PLAN_TYPE_KEYS, LIMITS } = require("../constants/insuranceConstants");
const { CURRENCY } = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 10 — TravelInsurancePlan (collection
// travelinsuranceplans).
//
// One document is one fictitious demo insurance plan with an indicative
// premium per traveller per day. Internal catalogue data only: this is
// not an insurer's product, not a quote, and no policy is ever issued.
// No purchase, payment, claim or cancellation exists here.
// ------------------------------------------------------------------
const isWholeNumber = (value) => Number.isInteger(value);

const travelInsurancePlanSchema = new mongoose.Schema(
  {
    planName: { type: String, required: [true, "Plan name is required"], trim: true, minlength: 1, maxlength: 80 },
    providerName: { type: String, required: [true, "Provider name is required"], trim: true, minlength: 1, maxlength: 80 },
    coverageScope: { type: String, required: [true, "Coverage scope is required"], enum: { values: COVERAGE_SCOPE_KEYS, message: `Coverage scope must be one of: ${COVERAGE_SCOPE_KEYS.join(", ")}` } },
    planType: { type: String, required: [true, "Plan type is required"], enum: { values: PLAN_TYPE_KEYS, message: `Plan type must be one of: ${PLAN_TYPE_KEYS.join(", ")}` } },
    // Indicative, per traveller per day, INR
    premiumPerTravellerPerDay: {
      type: Number,
      required: [true, "Premium is required"],
      validate: { validator: (value) => Number.isFinite(value) && value > 0, message: "Premium must be greater than 0" },
    },
    discountPremium: {
      type: Number,
      default: null,
      validate: {
        validator: function (value) {
          if (value === null || value === undefined) return true;
          return Number.isFinite(value) && value > 0 && value < this.premiumPerTravellerPerDay;
        },
        message: "Discount premium must be greater than 0 and less than the premium",
      },
    },
    currency: { type: String, default: CURRENCY, enum: { values: [CURRENCY], message: `Currency must be ${CURRENCY}` } },
    minTripDays: {
      type: Number,
      required: [true, "Minimum trip days is required"],
      validate: { validator: (value) => isWholeNumber(value) && value >= LIMITS.tripDays.min && value <= LIMITS.tripDays.max, message: "Minimum trip days must be a whole number from 1 to 365" },
    },
    maxTripDays: {
      type: Number,
      required: [true, "Maximum trip days is required"],
      validate: {
        validator: function (value) { return isWholeNumber(value) && value <= LIMITS.tripDays.max && value >= this.minTripDays; },
        message: "Maximum trip days must be a whole number from the minimum to 365",
      },
    },
    maxTravellers: {
      type: Number,
      required: [true, "Maximum travellers is required"],
      validate: { validator: (value) => isWholeNumber(value) && value >= 1 && value <= LIMITS.travellers.max, message: "Maximum travellers must be a whole number from 1 to 9" },
    },
    sumInsured: {
      type: Number,
      required: [true, "Sum insured is required"],
      validate: { validator: (value) => isWholeNumber(value) && value > 0, message: "Sum insured must be a whole number greater than 0" },
    },
    benefits: {
      type: [String],
      default: [],
      validate: { validator: (value) => Array.isArray(value) && value.length >= 1 && value.length <= 10, message: "Between 1 and 10 benefits" },
    },
    isFeatured: { type: Boolean, default: false },
    status: { type: String, enum: { values: ["active", "inactive"], message: "Status must be either active or inactive" }, default: "active" },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "Seller", default: null },
  },
  { timestamps: true }
);

travelInsurancePlanSchema.index({ status: 1, coverageScope: 1, planType: 1 });

module.exports = mongoose.model("TravelInsurancePlan", travelInsurancePlanSchema);
