const mongoose = require("mongoose");
const { LISTABLE_VERTICALS } = require("../constants/travelTaxonomy");

// ------------------------------------------------------------------
// Travel Stage 1 — TravelListing.
//
// Landing / discovery content for the Travel Booking module. Stored
// in its own collection (travellistings) and completely separate from
// the physical-product domain: it references no Product, Category,
// Order or Payment, and nothing in those modules references it.
//
// A listing is catalog content this system stores itself. It is NOT
// live airline, hotel, railway or bus inventory: there is no route,
// date, class, seat or availability field here, and no booking.
// ------------------------------------------------------------------
const PRICE_UNITS = ["perPerson", "perNight", "perDay", "perPersonPerDay"];
const LISTING_STATUSES = ["active", "inactive"];
const CURRENCIES = ["INR"];

const travelListingSchema = new mongoose.Schema(
  {
    vertical: {
      type: String,
      required: [true, "Vertical is required"],
      enum: {
        values: LISTABLE_VERTICALS,
        message: `Vertical must be one of: ${LISTABLE_VERTICALS.join(", ")}`,
      },
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      minlength: [1, "Title is required"],
      maxlength: [150, "Title must be at most 150 characters"],
    },
    // Airline / hotel brand / operator / insurer shown on the card.
    // A plain string — there is no Brand or Provider model.
    providerName: {
      type: String,
      required: [true, "Provider name is required"],
      trim: true,
      minlength: [1, "Provider name is required"],
      maxlength: [100, "Provider name must be at most 100 characters"],
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: [2000, "Description must be at most 2000 characters"],
    },
    images: {
      type: [String],
      default: [],
      validate: {
        validator: (images) => Array.isArray(images) && images.length <= 10,
        message: "A listing can have at most 10 images",
      },
    },
    basePrice: {
      type: Number,
      required: [true, "Base price is required"],
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: "Base price must be a number greater than 0",
      },
    },
    // null means "no discount". When set it must be a real reduction.
    discountPrice: {
      type: Number,
      default: null,
      validate: {
        validator: function (value) {
          if (value === null || value === undefined) return true;
          return Number.isFinite(value) && value > 0 && value < this.basePrice;
        },
        message: "Discount price must be greater than 0 and less than the base price",
      },
    },
    currency: {
      type: String,
      default: "INR",
      enum: {
        values: CURRENCIES,
        message: "Currency must be INR",
      },
    },
    priceUnit: {
      type: String,
      required: [true, "Price unit is required"],
      enum: {
        values: PRICE_UNITS,
        message: `Price unit must be one of: ${PRICE_UNITS.join(", ")}`,
      },
    },
    status: {
      type: String,
      enum: {
        values: LISTING_STATUSES,
        message: "Status must be either active or inactive",
      },
      default: "active",
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    // Reserved for a later, separately approved management API.
    // null = platform fixture data. Never returned by the public API.
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Seller",
      default: null,
    },
  },
  { timestamps: true }
);

// The one index on this (new) collection — serves the landing feed:
// active listings, optionally one vertical, newest first.
travelListingSchema.index({ status: 1, vertical: 1, createdAt: -1 });

module.exports = mongoose.model("TravelListing", travelListingSchema);
