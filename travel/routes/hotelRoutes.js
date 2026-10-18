const express = require("express");
const { getHotelOptions, searchHotels, getTrendingHotels, getHotelById } = require("../controllers/hotelController");

const router = express.Router();

// Travel Stage 3 — public, read-only hotel catalogue routes at
// /api/travel/hotels. No auth, no write routes. Literal paths must be
// registered before "/:id".
router.get("/options", getHotelOptions);
router.get("/search", searchHotels);
router.get("/trending", getTrendingHotels);
router.get("/:id", getHotelById);

module.exports = router;
