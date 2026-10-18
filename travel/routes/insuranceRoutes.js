const express = require("express");
const { getInsuranceOptions, searchInsurancePlans, getInsurancePlanById } = require("../controllers/insuranceController");

const router = express.Router();

// Travel Stage 10 — public, read-only travel insurance routes at
// /api/travel/insurance. Indicative demo premiums only; no purchase,
// policy or write routes. Literal paths first.
router.get("/options", getInsuranceOptions);
router.get("/search", searchInsurancePlans);
router.get("/:id", getInsurancePlanById);

module.exports = router;
