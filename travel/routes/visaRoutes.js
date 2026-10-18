const express = require("express");
const { getVisaServices, getVisaService } = require("../controllers/visaController");

const router = express.Router();

// Travel Stage 9 — static, read-only Visa Services routes at
// /api/travel/visa. Information only; no write routes.
router.get("/services", getVisaServices);
router.get("/services/:key", getVisaService);

module.exports = router;
