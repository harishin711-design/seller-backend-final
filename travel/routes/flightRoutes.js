const express = require("express");
const {
  getFlightOptions,
  searchFlights,
  getCheapestFlights,
  getFlightById,
} = require("../controllers/flightController");

const router = express.Router();

// Travel Stage 2 — public, read-only flight catalogue routes, mounted
// at /api/travel/flights. No auth middleware. There is deliberately no
// POST/PUT/DELETE; any such request falls through to app.js's 404
// handler.
//
// ORDER MATTERS: the literal paths must be registered before "/:id",
// otherwise "/:id" would capture "search", "cheapest" and "options".

// GET /api/travel/flights/options — static search-form metadata
router.get("/options", getFlightOptions);

// GET /api/travel/flights/search — one-way catalogue search
router.get("/search", searchFlights);

// GET /api/travel/flights/cheapest — "Cheapest Flights" landing section
router.get("/cheapest", getCheapestFlights);

// GET /api/travel/flights/:id — one active catalogue fare
router.get("/:id", getFlightById);

module.exports = router;
