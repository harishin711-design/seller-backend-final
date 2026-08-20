const express = require("express");
const router = express.Router();

const { createKyc, getKyc, updateKyc } = require("../controllers/kycController");
const { protect } = require("../../seller/middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const kycUpload = upload.fields([
  { name: "idProof", maxCount: 1 },
  { name: "businessProof", maxCount: 1 },
  { name: "additionalDocument", maxCount: 1 },
]);

router.post("/", protect, kycUpload, createKyc);
router.get("/", protect, getKyc);
router.put("/", protect, kycUpload, updateKyc);

module.exports = router;
