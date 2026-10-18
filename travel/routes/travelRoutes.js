const express = require("express");
const {
  getTaxonomy,
  listListings,
  getListingById,
} = require("../controllers/travelController");

const router = express.Router();

// Travel Stage 1 — public, read-only. No auth middleware: these
// routes neither require nor read a seller or user token. There is
// deliberately no POST/PUT/DELETE here; any such request falls
// through to app.js's 404 handler.

// GET /api/travel/taxonomy — static Travel Booking taxonomy
router.get("/taxonomy", getTaxonomy);

// GET /api/travel/listings — landing-page listing feed
router.get("/listings", listListings);

// GET /api/travel/listings/:id — one active listing
router.get("/listings/:id", getListingById);

module.exports = router;
