require("dotenv").config();
const path = require("path");
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const sellerRoutes = require("./seller/routes/sellerRoutes");
const profileRoutes = require("./seller/routes/profileRoutes");
const userAuthRoutes = require("./user/routes/userAuthRoutes");
const categoryRoutes = require("./category/routes/categoryRoutes");
const subcategoryRoutes = require("./subcategory/routes/subcategoryRoutes");
const subsubcategoryRoutes = require("./subsubcategory/routes/subsubcategoryRoutes");
const productRoutes = require("./product/routes/productRoutes");
const businessInfoRoutes = require("./business/routes/businessInfoRoutes");
const kycRoutes = require("./kyc/routes/kycRoutes");
const bankDetailsRoutes = require("./bank/routes/bankDetailsRoutes");
const dashboardRoutes = require("./dashboard/routes/dashboardRoutes");
const specificationRoutes = require("./specification/routes/specificationRoutes");
const orderRoutes = require("./order/routes/orderRoutes");
const refundRoutes = require("./refund/routes/refundRoutes");
const cartRoutes = require("./cart/routes/cartRoutes");
const addressRoutes = require("./address/routes/addressRoutes");
const checkoutRoutes = require("./checkout/routes/checkoutRoutes");
const customerOrderRoutes = require("./order/routes/customerOrderRoutes");
const customerReturnRoutes = require("./refund/routes/customerReturnRoutes");
const recentlyViewedRoutes = require("./recentlyViewed/routes/recentlyViewedRoutes");
const advertisementRoutes = require("./advertisement/routes/advertisementRoutes");
const travelRoutes = require("./travel/routes/travelRoutes");
const travelFlightRoutes = require("./travel/routes/flightRoutes");
const travelHotelRoutes = require("./travel/routes/hotelRoutes");
const travelPackageRoutes = require("./travel/routes/packageRoutes");
const travelBusRoutes = require("./travel/routes/busRoutes");
const travelTrainRoutes = require("./travel/routes/trainRoutes");
const travelCarRoutes = require("./travel/routes/carRoutes");
const travelActivityRoutes = require("./travel/routes/activityRoutes");
const travelVisaRoutes = require("./travel/routes/visaRoutes");
const travelInsuranceRoutes = require("./travel/routes/insuranceRoutes");

// Connect to MongoDB
connectDB();

const app = express();

// Global middleware
app.use(cors());
app.use(express.json()); // parses incoming JSON request bodies

// Serve locally uploaded KYC documents
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Health check route
app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Seller Dashboard Backend API is running",
  });
});

// Seller module (existing)
app.use("/api/seller", sellerRoutes);

// Seller "My Profile" (new — GET/PUT logged-in seller's own name/email/phone)
app.use("/api/profile", profileRoutes);

// User module (new — OTP-based login)
app.use("/api/user", userAuthRoutes);

// Category module (Level 1 - flat list)
app.use("/api/categories", categoryRoutes);

// Subcategory module (Level 2 - filtered by categoryId)
app.use("/api/subcategories", subcategoryRoutes);

// SubSubcategory module (Level 3 - filtered by subcategoryId)
app.use("/api/subsubcategories", subsubcategoryRoutes);

// Product module (leaf level - filtered by subSubCategoryId)
app.use("/api/products", productRoutes);

// Seller Onboarding — Business Information
app.use("/api/onboarding/business-info", businessInfoRoutes);

// Seller Onboarding — KYC Verification
app.use("/api/onboarding/kyc", kycRoutes);

// Seller Onboarding — Bank & Payment Details (India only)
app.use("/api/onboarding/bank-details", bankDetailsRoutes);

// Dashboard module (new — separate read-only APIs, linked to existing
// Seller / BusinessInfo / BankDetails models, per mentor's requirement)
app.use("/api/seller/dashboard", dashboardRoutes);

// Product Specifications (new — flexible per-category spec fields)
app.use("/api/specification", specificationRoutes);

// Orders (new — minimal, seller-scoped listing; supports Phase 11 stats)
app.use("/api/orders", orderRoutes);

// Refund Requests / Processing (new — Phase 12 & 13, seller-scoped)
app.use("/api/seller/dashboard/refunds", refundRoutes);

// My Cart (new — Phase 15, customer-facing, user-auth protected).
// Mounted under /api/user, alongside the existing user OTP-login
// module, per the approved user-side namespace — same pattern as
// dashboardRoutes/refundRoutes being mounted under a nested prefix of
// an existing base rather than nested inside that base's own router.
app.use("/api/user/cart", cartRoutes);

// My Addresses (new — Phase 15, customer-facing, user-auth protected)
app.use("/api/user/addresses", addressRoutes);

// Checkout (new — Phase 17, customer-facing, user-auth protected).
// Places an order from the user's active cart items.
app.use("/api/user/checkout", checkoutRoutes);

// My Orders (new — Phase 17, customer-facing, user-auth protected).
// Separate router from the existing seller-only order/routes/orderRoutes.js
// so seller-auth and user-auth logic are never mixed in one file.
app.use("/api/user/orders", customerOrderRoutes);

// My Returns / Exchanges (new — Phase 18, customer-facing, user-auth
// protected). Separate router from the existing seller-only
// refund/routes/refundRoutes.js (mounted below at
// /api/seller/dashboard/refunds) — this is the only place a Refund
// document is ever created; the seller router stays read/process only.
app.use("/api/user/returns", customerReturnRoutes);

// My Recently Viewed Products (new — Phase 19, customer-facing,
// user-auth protected). Written to only by
// product/controllers/productController.js's viewProduct when an
// authenticated user (never a guest, never a seller token) views a
// product; this router only ever reads.
app.use("/api/user/recently-viewed", recentlyViewedRoutes);

// Seller Advertisement Module (new — seller-facing, seller-auth
// protected). Create/list/pause/resume/remove advertisements against
// the seller's own products. "Remove" is a soft status change (see
// advertisement/controllers/advertisementController.js), never a
// document delete. Mounted under /api/seller, alongside the existing
// seller-only modules — same nested-prefix pattern as
// /api/seller/dashboard/refunds above.
app.use("/api/seller/advertisements", advertisementRoutes);
app.use("/api/travel", travelRoutes);
app.use("/api/travel/flights", travelFlightRoutes);
app.use("/api/travel/hotels", travelHotelRoutes);
app.use("/api/travel/packages", travelPackageRoutes);
app.use("/api/travel/buses", travelBusRoutes);
app.use("/api/travel/trains", travelTrainRoutes);
app.use("/api/travel/cars", travelCarRoutes);
app.use("/api/travel/activities", travelActivityRoutes);
app.use("/api/travel/visa", travelVisaRoutes);
app.use("/api/travel/insurance", travelInsuranceRoutes);

// 404 handler for unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
