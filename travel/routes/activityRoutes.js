const express = require("express");
const { getActivityCategories, getActivityCategory } = require("../controllers/activityController");

const router = express.Router();

// Travel Stage 8 — static, read-only Activities & Experiences routes at
// /api/travel/activities. Taxonomy support only; no write routes.
router.get("/categories", getActivityCategories);
router.get("/categories/:key", getActivityCategory);

module.exports = router;
