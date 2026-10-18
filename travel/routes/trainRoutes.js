const express = require("express");
const { getTrainOptions, searchTrains, getTrainById } = require("../controllers/trainController");

const router = express.Router();

// Travel Stage 6 — public, read-only train catalogue routes at
// /api/travel/trains. No auth, no write routes, no PNR route.
// Literal paths first.
router.get("/options", getTrainOptions);
router.get("/search", searchTrains);
router.get("/:id", getTrainById);

module.exports = router;
