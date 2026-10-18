const express = require("express");
const { getCarOptions, searchCars, getCarById } = require("../controllers/carController");

const router = express.Router();

// Travel Stage 7 — public, read-only car rental routes at
// /api/travel/cars. No auth, no write routes. Literal paths first.
router.get("/options", getCarOptions);
router.get("/search", searchCars);
router.get("/:id", getCarById);

module.exports = router;
