const express = require("express");
const { getBusOptions, searchBuses, getBusRoutes, getBusById } = require("../controllers/busController");

const router = express.Router();

// Travel Stage 5 — public, read-only bus catalogue routes at
// /api/travel/buses. No auth, no write routes. Literal paths first.
router.get("/options", getBusOptions);
router.get("/search", searchBuses);
router.get("/routes", getBusRoutes);
router.get("/:id", getBusById);

module.exports = router;
