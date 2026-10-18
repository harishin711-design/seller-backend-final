const { GROUP_KEY, GROUP_LABEL, VISA_SERVICES, NOTICE } = require("../constants/visaConstants");
const H = require("../utils/catalogHelpers");

// ------------------------------------------------------------------
// Travel Stage 9 — Visa Services, read-only and static.
// Taxonomy/frontend support only: no database access, no application,
// no document handling, no fees, no payment.
// ------------------------------------------------------------------
const STATIC_SOURCE = "static-taxonomy";

// @route GET /api/travel/visa/services — query parameters ignored
const getVisaServices = (req, res) =>
  res.status(200).json({
    success: true,
    message: "Visa service types fetched successfully",
    data: {
      dataSource: STATIC_SOURCE,
      group: { key: GROUP_KEY, label: GROUP_LABEL },
      applicationsAvailable: false,
      notice: NOTICE,
      services: VISA_SERVICES,
    },
  });

// @route GET /api/travel/visa/services/:key — query parameters ignored
const getVisaService = (req, res) => {
  const { key } = req.params;
  if (!H.SLUG_PATTERN.test(key)) return H.badRequest(res, "Invalid visa service key");
  const service = VISA_SERVICES.find((entry) => entry.key === key);
  if (!service) return H.notFound(res, "Visa service type not found");
  return res.status(200).json({
    success: true,
    message: "Visa service type fetched successfully",
    data: { dataSource: STATIC_SOURCE, applicationsAvailable: false, notice: NOTICE, service },
  });
};

module.exports = { getVisaServices, getVisaService };
