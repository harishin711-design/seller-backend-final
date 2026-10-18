const mongoose = require("mongoose");
const BusinessInfo = require("../../business/models/businessInfo");
const BankDetails = require("../../bank/models/bankDetails");
const Product = require("../../product/models/product");
const Specification = require("../../specification/models/specification");
const Order = require("../../order/models/order");
const Payment = require("../../payment/models/payment");
const Refund = require("../../refund/models/refund");
const Advertisement = require("../../advertisement/models/advertisement");
const ProductCategoryLink = require("../../productCategoryLink/models/productCategoryLink");
const {
  CATEGORY_PATH_MESSAGES,
  resolveUpdatedCategoryPath,
} = require("../../shared/utils/categoryPath");

// ------------------------------------------------------------------
// @route   GET /api/dashboard/profile
// @desc    Dashboard: Profile Overview page
// @desc    Reuses the existing Seller model — no duplicate data, no
//          duplicate logic. req.seller is already attached by protect.
// @access  Private
// ------------------------------------------------------------------
const getDashboardProfile = async (req, res) => {
  try {
    const seller = req.seller;

    return res.status(200).json({
      success: true,
      message: "Dashboard profile fetched successfully",
      data: {
        name: seller.name,
        email: seller.email,
        phone: seller.phone,
        createdAt: seller.createdAt,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching dashboard profile",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/dashboard/business
// @desc    Dashboard: Business Information page
// @desc    Reuses the existing BusinessInfo model — same document the
//          onboarding module reads/writes, just exposed under the
//          dashboard's own route namespace.
// @access  Private
// ------------------------------------------------------------------
const getDashboardBusiness = async (req, res) => {
  try {
    const businessInfo = await BusinessInfo.findOne({ sellerId: req.seller._id });

    if (!businessInfo) {
      return res.status(404).json({
        success: false,
        message: "Business information not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Dashboard business information fetched successfully",
      data: businessInfo,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching dashboard business information",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/dashboard/bank
// @desc    Dashboard: Bank Details page
// @desc    Reuses the existing BankDetails model — same document the
//          onboarding module reads/writes.
// @access  Private
// ------------------------------------------------------------------
const getDashboardBank = async (req, res) => {
  try {
    const bankDetails = await BankDetails.findOne({ sellerId: req.seller._id });

    if (!bankDetails) {
      return res.status(404).json({
        success: false,
        message: "Bank details not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Dashboard bank details fetched successfully",
      data: bankDetails,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching dashboard bank details",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/dashboard/settings
// @desc    Dashboard: Settings page
// @desc    Reuses the existing Seller model. Only name/email/phone are
//          returned because that's all the Settings page's "update
//          profile" section needs, and that's all the Seller model
//          currently has. The Settings UI's password fields are
//          handled by the existing password endpoints directly (not
//          duplicated here), and the personal-address block seen on
//          the Settings UI is NOT returned below because no address
//          field exists anywhere on the Seller model yet — see note.
// @access  Private
// ------------------------------------------------------------------
const getDashboardSettings = async (req, res) => {
  try {
    const seller = req.seller;

    return res.status(200).json({
      success: true,
      message: "Dashboard settings fetched successfully",
      data: {
        name: seller.name,
        email: seller.email,
        phone: seller.phone,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching dashboard settings",
      error: error.message,
    });
  }
};

// Pure helper, no DB access — computed dynamically per your requirement,
// never stored on the Product document.
const getStockStatus = (quantity) => {
  if (quantity === 0) return "No Stock";
  if (quantity <= 5) return "Low Stock";
  return "In Stock";
};

// ------------------------------------------------------------------
// @route   GET /api/seller/dashboard/inventory
// @route   GET /api/seller/dashboard/inventory?search=&categoryId=&
//              subcategoryId=&subsubcategoryId=&listingStatus=&stockStatus=
// @desc    Dashboard: Seller Inventory page. All query params are
//          OPTIONAL — with none supplied, this returns exactly what
//          Phase 4 always returned (verified identical, no behavior
//          change for existing callers). Reuses the existing Product
//          model — no new model, no duplicated CRUD logic. Populates
//          Category/Subcategory/SubSubcategory names and reshapes
//          each product for the inventory list view.
// @access  Private
// ------------------------------------------------------------------
const STOCK_STATUS_ALIASES = {
  no: "No Stock",
  low: "Low Stock",
  in: "In Stock",
  "no stock": "No Stock",
  "low stock": "Low Stock",
  "in stock": "In Stock",
};

const getDashboardInventory = async (req, res) => {
  try {
    const { search, categoryId, subcategoryId, subsubcategoryId, listingStatus, stockStatus } =
      req.query;

    // Base filter — always scoped to the logged-in seller, same as Phase 4.
    const filter = { sellerId: req.seller._id };

    if (categoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId",
        });
      }
      filter.categoryId = categoryId;
    }

    if (subcategoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(subcategoryId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid subcategoryId",
        });
      }
      filter.subcategoryId = subcategoryId;
    }

    if (subsubcategoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(subsubcategoryId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid subsubcategoryId",
        });
      }
      filter.subSubCategoryId = subsubcategoryId;
    }

    if (listingStatus !== undefined) {
      if (!ALLOWED_LISTING_STATUSES.includes(listingStatus)) {
        return res.status(400).json({
          success: false,
          message: 'listingStatus must be either "active" or "inactive"',
        });
      }
      filter.status = listingStatus;
    }

    if (search !== undefined && search.trim() !== "") {
      // Case-insensitive partial match on product name.
      filter.name = { $regex: search.trim(), $options: "i" };
    }

    let normalizedStockStatus;
    if (stockStatus !== undefined) {
      normalizedStockStatus = STOCK_STATUS_ALIASES[stockStatus.toLowerCase()];
      if (!normalizedStockStatus) {
        return res.status(400).json({
          success: false,
          message: 'stockStatus must be one of "no", "low", or "in" (or the full label)',
        });
      }
    }

    const products = await Product.find(filter)
      .populate("categoryId", "name")
      .populate("subcategoryId", "name")
      .populate("subSubCategoryId", "name")
      .sort({ createdAt: -1 });

    let inventory = products.map((product) => {
      const quantity = product.stock || 0;
      const currentSellingPrice =
        product.discountPrice !== null && product.discountPrice !== undefined
          ? product.discountPrice
          : product.actualPrice;

      return {
        productId: product._id,
        productName: product.name,
        primaryImage: product.images && product.images.length > 0 ? product.images[0] : null,
        categoryName: product.categoryId ? product.categoryId.name : null,
        subcategoryName: product.subcategoryId ? product.subcategoryId.name : null,
        subsubcategoryName: product.subSubCategoryId ? product.subSubCategoryId.name : null,
        brand: product.brand,
        actualPrice: product.actualPrice,
        discountPrice: product.discountPrice,
        currentSellingPrice,
        quantity,
        stockStatus: getStockStatus(quantity),
        listingStatus: product.status,
        createdAt: product.createdAt,
        updatedAt: product.updatedAt,
      };
    });

    // stockStatus can't be filtered at the DB query level since it's
    // computed, not stored — filtered here instead, after mapping,
    // same dynamic-calculation rule as Phase 4.
    if (normalizedStockStatus) {
      inventory = inventory.filter((item) => item.stockStatus === normalizedStockStatus);
    }

    return res.status(200).json({
      success: true,
      message: "Inventory fetched successfully",
      data: inventory,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching inventory",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/seller/dashboard/product/:productId
// @desc    Edit Product — updates a product's own fields and, if
//          specification data is included, updates (or creates) its
//          Specification document too, in one combined response.
//          Reuses the existing Product and Specification models
//          directly. Image upload is NOT handled here — that stays
//          on its own existing endpoint, untouched.
// @access  Private
// ------------------------------------------------------------------
const editProduct = async (req, res) => {
  try {
    const { productId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(productId);
    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const {
      productName,
      categoryId,
      subcategoryId,
      subsubcategoryId,
      size,
      color,
      brand,
      actualPrice,
      discountPrice,
      returnStatus,
      quantity,
      description,
      status,
      specifications,
      categoryLevel,
    } = req.body;

    // Validate any ObjectId references that were actually provided —
    // fields left out of the request are simply not touched.
    if (categoryId !== undefined && !mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid categoryId",
      });
    }
    if (subcategoryId !== undefined && !mongoose.Types.ObjectId.isValid(subcategoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategoryId",
      });
    }
    if (subsubcategoryId !== undefined && !mongoose.Types.ObjectId.isValid(subsubcategoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subsubcategoryId",
      });
    }

    // Phase 21 — same resulting-path validation as PUT /api/products/:id
    // (D7): if any category field is sent, the full path the product
    // would have after this partial update must be a valid chain.
    const pathUpdate = await resolveUpdatedCategoryPath(product, {
      categoryId,
      subcategoryId,
      subsubcategoryId,
      categoryLevel,
    });
    if (!pathUpdate.ok) {
      return res.status(pathUpdate.status).json({
        success: false,
        message: pathUpdate.message,
      });
    }

    // Phase 21 — same rule as PUT /api/products/:id: the new primary
    // path must not duplicate one of the product's secondary links.
    if (pathUpdate.changed) {
      const duplicatesSecondaryLink = await ProductCategoryLink.exists({
        productId: product._id,
        categoryId: pathUpdate.path.categoryId,
        subcategoryId: pathUpdate.path.subcategoryId,
        subSubCategoryId: pathUpdate.path.subSubCategoryId,
      });
      if (duplicatesSecondaryLink) {
        return res.status(409).json({
          success: false,
          message: CATEGORY_PATH_MESSAGES.pathIsSecondaryLink,
        });
      }
    }

    // Phase 21 (D2) — same rule as PUT /api/products/:id: the primary
    // path can't change while a non-removed PRIMARY-source advertisement
    // uses it. { $ne: "secondary" } also matches older advertisements
    // with no stored sourceLink (all of which are primary).
    if (pathUpdate.changed) {
      const blockingAdvertisement = await Advertisement.exists({
        productId: product._id,
        status: { $ne: "removed" },
        sourceLink: { $ne: "secondary" },
      });
      if (blockingAdvertisement) {
        return res.status(409).json({
          success: false,
          message: CATEGORY_PATH_MESSAGES.pathInUseByAdvertisement,
        });
      }
    }

    // Partial update — only fields present in the request are changed,
    // everything else on the existing document is preserved as-is.
    if (productName !== undefined) product.name = productName;
    if (pathUpdate.touched) {
      product.categoryLevel = pathUpdate.path.categoryLevel;
      product.categoryId = pathUpdate.path.categoryId;
      product.subcategoryId = pathUpdate.path.subcategoryId;
      product.subSubCategoryId = pathUpdate.path.subSubCategoryId;
    }
    if (size !== undefined) product.size = size;
    if (color !== undefined) product.color = color;
    if (brand !== undefined) product.brand = brand;
    if (actualPrice !== undefined) {
      product.actualPrice = actualPrice;
      product.price = actualPrice; // kept in sync, same as the existing update endpoint
    }
    if (discountPrice !== undefined) product.discountPrice = discountPrice;
    if (returnStatus !== undefined) product.returnStatus = returnStatus;
    if (quantity !== undefined) product.stock = quantity;
    if (description !== undefined) product.description = description;
    if (status !== undefined) product.status = status;

    await product.save();

    // Specification is only touched if the request actually included it.
    let specification = null;
    if (specifications !== undefined) {
      if (typeof specifications !== "object" || specifications === null) {
        return res.status(400).json({
          success: false,
          message: "specifications must be an object",
        });
      }

      specification = await Specification.findOne({ productId });

      if (specification) {
        // Merge, not replace — same behavior as the standalone
        // Specification update endpoint.
        specification.specifications = {
          ...specification.specifications,
          ...specifications,
        };
        specification.markModified("specifications");
        await specification.save();
      } else {
        // Auto-create if none exists yet, per this feature's spec.
        specification = await Specification.create({
          productId,
          sellerId: req.seller._id,
          specifications,
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: {
        product,
        specification,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating product",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// PHASE 7
// @route   PUT /api/seller/dashboard/product/:productId/status
// @desc    Change a product's listing status (active/inactive).
//          Reuses the existing Product model's "status" field
//          (already present since Phase 1) — no new field, no
//          separate "listingStatus" column.
// @access  Private
// ------------------------------------------------------------------
const ALLOWED_LISTING_STATUSES = ["active", "inactive"];

const updateListingStatus = async (req, res) => {
  try {
    const { productId } = req.params;
    const { listingStatus } = req.body;

    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    if (!listingStatus || !ALLOWED_LISTING_STATUSES.includes(listingStatus)) {
      return res.status(400).json({
        success: false,
        message: 'listingStatus must be either "active" or "inactive"',
      });
    }

    const product = await Product.findById(productId);
    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    product.status = listingStatus;
    await product.save();

    return res.status(200).json({
      success: true,
      message: "Listing status updated successfully",
      data: {
        productId: product._id,
        listingStatus: product.status,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while updating listing status",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// PHASE 9
// @route   GET /api/seller/dashboard/inventory/statistics
// @desc    Seller-specific inventory counts, calculated dynamically
//          from existing Product data. Nothing persisted — reuses
//          the same getStockStatus() helper Phase 4 already defined,
//          so the stock-status boundary logic is never duplicated.
// @access  Private
// ------------------------------------------------------------------
const getInventoryStatistics = async (req, res) => {
  try {
    const products = await Product.find({ sellerId: req.seller._id }).select(
      "status stock"
    );

    const statistics = {
      totalProducts: products.length,
      activeProducts: 0,
      inactiveProducts: 0,
      inStockProducts: 0,
      lowStockProducts: 0,
      noStockProducts: 0,
    };

    products.forEach((product) => {
      if (product.status === "active") statistics.activeProducts++;
      if (product.status === "inactive") statistics.inactiveProducts++;

      const stockStatus = getStockStatus(product.stock || 0);
      if (stockStatus === "In Stock") statistics.inStockProducts++;
      if (stockStatus === "Low Stock") statistics.lowStockProducts++;
      if (stockStatus === "No Stock") statistics.noStockProducts++;
    });

    return res.status(200).json({
      success: true,
      message: "Inventory statistics fetched successfully",
      data: statistics,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching inventory statistics",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// PHASE 11
// @route   GET /api/seller/dashboard/overview
// @route   GET /api/seller/dashboard/overview?from=2026-08-01&to=2026-08-17
// @desc    Combined Seller Dashboard overview — profile, product
//          statistics, customer statistics, revenue, stock alerts,
//          date-range filtering, and product-view totals. Reuses
//          existing Product/Seller data and the same getStockStatus()
//          helper already defined above (Phase 4) — not duplicated.
//          from/to are both optional; when provided, they scope
//          customer/order/revenue statistics to that window (based on
//          Order.createdAt / Payment.paidAt). Product/stock statistics
//          are always "as of now" — a stock count doesn't have a
//          meaningful past date range the way a sale does, so date
//          filtering is deliberately NOT applied to profile or
//          product/stock statistics, per the explicit instruction to
//          keep those concepts distinct.
// @access  Private
// ------------------------------------------------------------------
const getDashboardOverview = async (req, res) => {
  try {
    const { from, to } = req.query;
    const seller = req.seller;

    let dateFilter = {};
    if (from !== undefined || to !== undefined) {
      const parsedFrom = from ? new Date(from) : null;
      const parsedTo = to ? new Date(to) : null;

      if ((from && isNaN(parsedFrom)) || (to && isNaN(parsedTo))) {
        return res.status(400).json({
          success: false,
          message: "from and to must be valid dates (e.g. 2026-08-01)",
        });
      }

      dateFilter.createdAt = {};
      if (parsedFrom) dateFilter.createdAt.$gte = parsedFrom;
      if (parsedTo) dateFilter.createdAt.$lte = parsedTo;
    }

    // ---- Profile (reused, same fields as getDashboardProfile) ----
    const profile = {
      name: seller.name,
      email: seller.email,
      phone: seller.phone,
      createdAt: seller.createdAt,
    };

    // ---- Product statistics + stock alerts (reuses getStockStatus) ----
    const products = await Product.find({ sellerId: seller._id }).select(
      "name status stock viewCount"
    );

    const productStatistics = {
      totalProducts: products.length,
      activeProducts: 0,
      inactiveProducts: 0,
      inStockProducts: 0,
      lowStockProducts: 0,
      noStockProducts: 0,
    };

    const lowStockAlerts = [];
    const noStockAlerts = [];
    let totalProductViews = 0;

    products.forEach((product) => {
      if (product.status === "active") productStatistics.activeProducts++;
      if (product.status === "inactive") productStatistics.inactiveProducts++;

      const stockStatus = getStockStatus(product.stock || 0);
      if (stockStatus === "In Stock") productStatistics.inStockProducts++;
      if (stockStatus === "Low Stock") {
        productStatistics.lowStockProducts++;
        lowStockAlerts.push({ productId: product._id, productName: product.name, quantity: product.stock });
      }
      if (stockStatus === "No Stock") {
        productStatistics.noStockProducts++;
        noStockAlerts.push({ productId: product._id, productName: product.name });
      }

      totalProductViews += product.viewCount || 0;
    });

    // ---- Customer statistics (distinct customers who ordered from this seller) ----
    const orderFilter = { sellerId: seller._id, ...dateFilter };
    const distinctCustomerIds = await Order.distinct("customerId", orderFilter);
    const totalOrders = await Order.countDocuments(orderFilter);

    const customerStatistics = {
      totalCustomers: distinctCustomerIds.length,
      totalOrders,
    };

    // ---- Revenue statistics (completed payments only) ----
    const paymentDateFilter = {};
    if (dateFilter.createdAt) {
      paymentDateFilter.paidAt = dateFilter.createdAt;
    }
    const revenueAgg = await Payment.aggregate([
      { $match: { sellerId: seller._id, paymentStatus: "completed", ...paymentDateFilter } },
      { $group: { _id: null, totalRevenue: { $sum: "$amount" }, totalPayments: { $sum: 1 } } },
    ]);

    const revenueStatistics = {
      totalRevenue: revenueAgg.length > 0 ? revenueAgg[0].totalRevenue : 0,
      totalCompletedPayments: revenueAgg.length > 0 ? revenueAgg[0].totalPayments : 0,
    };

    return res.status(200).json({
      success: true,
      message: "Dashboard overview fetched successfully",
      data: {
        profile,
        productStatistics,
        customerStatistics,
        revenueStatistics,
        stockAlerts: {
          lowStock: lowStockAlerts,
          noStock: noStockAlerts,
        },
        productViewStatistics: {
          totalViews: totalProductViews,
          note:
            "Counts real views recorded via GET /api/products/view/:id (public). This is separate from Inventory statistics (product counts/stock) and from Product CRUD.",
        },
        dateRange: {
          from: from || null,
          to: to || null,
          applied: Boolean(from || to),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching dashboard overview",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// PHASE 17
// @route   GET /api/seller/dashboard/sales-report
// @route   GET /api/seller/dashboard/sales-report?filter=&paymentMode=&page=&limit=
// @desc    Seller Sales Report — reads the real Order/Payment/Refund
//          records produced by the customer checkout flow (Phase 17).
//          No SalesReport/SellerOrder/SellerPayment model — this is a
//          read-only query over existing data, scoped to the logged-in
//          seller. filter and paymentMode are both optional; supplying
//          neither returns every order for this seller.
//
//          filter mapping (exact, no invented semantics):
//            pending   -> Order.orderStatus === "pending"
//            cancelled -> Order.orderStatus === "cancelled"
//            today     -> Order.createdAt since start of today
//            week      -> Order.createdAt since most recent Sunday
//            month     -> Order.createdAt since day 1 of this month
//            return    -> Order._id among orders with a Refund whose
//                         status is "approved" or "processed" (no
//                         separate Return model — Refund is the only
//                         source of truth for this)
//          Date filters use the server's own Date, based on
//          Order.createdAt only — no timezone conversion introduced.
//
//          paymentMode mapping:
//            cod     -> Payment.paymentMethod === "cod"
//            prepaid -> Payment.paymentMethod in [upi,card,netbanking,wallet]
//                       AND Payment.paymentStatus === "completed"
//                       (this legitimately returns zero rows for now —
//                       nothing in Phase 17 marks a payment completed,
//                       which is documented, not a bug to work around)
// @access  Private
// ------------------------------------------------------------------
const SALES_REPORT_FILTERS = ["pending", "cancelled", "today", "week", "month", "return"];
const SALES_REPORT_PAYMENT_MODES = ["cod", "prepaid"];
const PAYMENT_METHOD_LABELS = {
  cod: "COD",
  upi: "UPI",
  card: "Card",
  netbanking: "Net Banking",
  wallet: "Wallet",
};

const getSalesReport = async (req, res) => {
  try {
    const { filter, paymentMode, page, limit } = req.query;

    if (filter !== undefined && !SALES_REPORT_FILTERS.includes(filter)) {
      return res.status(400).json({
        success: false,
        message: `filter must be one of: ${SALES_REPORT_FILTERS.join(", ")}`,
      });
    }

    if (paymentMode !== undefined && !SALES_REPORT_PAYMENT_MODES.includes(paymentMode)) {
      return res.status(400).json({
        success: false,
        message: `paymentMode must be one of: ${SALES_REPORT_PAYMENT_MODES.join(", ")}`,
      });
    }

    const pageNum = page !== undefined ? Number(page) : 1;
    const limitNum = limit !== undefined ? Number(limit) : 10;

    if (!Number.isInteger(pageNum) || pageNum < 1) {
      return res.status(400).json({
        success: false,
        message: "page must be a whole number of at least 1",
      });
    }

    if (!Number.isInteger(limitNum) || limitNum < 1) {
      return res.status(400).json({
        success: false,
        message: "limit must be a whole number of at least 1",
      });
    }

    const orderFilter = { sellerId: req.seller._id };

    if (filter === "pending" || filter === "cancelled") {
      orderFilter.orderStatus = filter;
    } else if (filter === "today" || filter === "week" || filter === "month") {
      const now = new Date();
      let start;
      if (filter === "today") {
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      } else if (filter === "week") {
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
      } else {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
      }
      orderFilter.createdAt = { $gte: start };
    } else if (filter === "return") {
      const refundOrderIds = await Refund.distinct("orderId", {
        sellerId: req.seller._id,
        status: { $in: ["approved", "processed"] },
      });
      orderFilter._id = { $in: refundOrderIds };
    }

    if (paymentMode !== undefined) {
      const paymentFilter = { sellerId: req.seller._id };
      if (paymentMode === "cod") {
        paymentFilter.paymentMethod = "cod";
      } else {
        paymentFilter.paymentMethod = { $in: ["upi", "card", "netbanking", "wallet"] };
        paymentFilter.paymentStatus = "completed";
      }
      const paymentOrderIds = await Payment.distinct("orderId", paymentFilter);

      if (orderFilter._id) {
        // "return" filter already narrowed _id — intersect, don't overwrite.
        const paymentOrderIdSet = new Set(paymentOrderIds.map((id) => id.toString()));
        orderFilter._id = {
          $in: orderFilter._id.$in.filter((id) => paymentOrderIdSet.has(id.toString())),
        };
      } else {
        orderFilter._id = { $in: paymentOrderIds };
      }
    }

    const total = await Order.countDocuments(orderFilter);
    const totalPages = total === 0 ? 0 : Math.ceil(total / limitNum);

    const orders = await Order.find(orderFilter)
      .populate("customerId", "name")
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum);

    const orderIds = orders.map((order) => order._id);
    const payments = await Payment.find({ orderId: { $in: orderIds } });
    const paymentByOrderId = new Map(payments.map((p) => [p.orderId.toString(), p]));

    const rows = orders.map((order) => {
      const payment = paymentByOrderId.get(order._id.toString());
      const rawMethod = payment ? payment.paymentMethod : null;

      return {
        orderId: order._id,
        orderDate: order.createdAt,
        productDetails: order.items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
          price: item.price,
        })),
        customerName: order.customerId ? order.customerId.name : null,
        paymentMode: rawMethod ? PAYMENT_METHOD_LABELS[rawMethod] || rawMethod : null,
        paymentStatus: payment ? payment.paymentStatus : null,
        orderStatus: order.orderStatus,
        totalAmount: order.totalAmount,
      };
    });

    return res.status(200).json({
      success: true,
      message: "Sales report fetched successfully",
      data: {
        rows,
        pagination: { page: pageNum, limit: limitNum, total, totalPages },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching sales report",
      error: error.message,
    });
  }
};

module.exports = {
  getDashboardProfile,
  getDashboardBusiness,
  getDashboardBank,
  getDashboardSettings,
  getDashboardInventory,
  editProduct,
  updateListingStatus,
  getInventoryStatistics,
  getDashboardOverview,
  getSalesReport,
};
