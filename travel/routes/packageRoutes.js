const express = require("express");
const { getPackageOptions, searchPackages, getTrendingPackages, getPackageById } = require("../controllers/packageController");

const router = express.Router();

// Travel Stage 4 — public, read-only holiday package routes at
// /api/travel/packages. No auth, no write routes. Literal paths first.
router.get("/options", getPackageOptions);
router.get("/search", searchPackages);
router.get("/trending", getTrendingPackages);
router.get("/:id", getPackageById);

module.exports = router;
