const mongoose = require("mongoose");
const fs = require("fs");
const Product = require("../models/product");
const Advertisement = require("../../advertisement/models/advertisement");
const ProductCategoryLink = require("../../productCategoryLink/models/productCategoryLink");
const Specification = require("../../specification/models/specification");
const { recordView } = require("../../recentlyViewed/controllers/recentlyViewedController");
const {
  CATEGORY_PATH_MESSAGES,
  parseCategoryLevel,
  validateCategoryPath,
  resolveUpdatedCategoryPath,
} = require("../../shared/utils/categoryPath");

// Phase 19 — escapes regex metacharacters in free-text search input
// before it's used to build a MongoDB RegExp. q is public,
// unauthenticated input, so without this a term like "a.*" (or a
// pathological pattern) could either match unintended documents or
// degrade query performance. Purely defensive — does not change
// behavior for ordinary search terms (letters/numbers/spaces).
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Phase 19 — a discount only counts as "real" when discountPrice is
// set (not null/undefined) AND strictly lower than actualPrice. No
// new field is introduced anywhere — this is derived purely from the
// two existing price fields, per the locked Phase 19 scope.
const DISCOUNT_FILTER = {
  discountPrice: { $ne: null },
  $expr: { $lt: ["$discountPrice", "$actualPrice"] },
};

// Phase 21 Stage 6 — the price a customer actually pays today: the
// discount price when one is set, otherwise the actual price. This is
// the same rule cart/checkout already charge by (getEffectivePrice in
// cartController.js / checkoutController.js). $ifNull covers both a
// null and a missing discountPrice.
const EFFECTIVE_PRICE_EXPR = { $ifNull: ["$discountPrice", "$actualPrice"] };

// Phase 21 Stage 6 — strict price query value: plain non-negative
// decimal digits only ("0", "1499", "1499.50"). Rejects negatives,
// empty strings, "abc", "1e3", "Infinity" and repeated params
// (which Express delivers as an array).
const parsePriceParam = (value) => {
  if (typeof value !== "string" || !/^\d+(\.\d+)?$/.test(value.trim())) {
    return null;
  }
  return Number(value.trim());
};

// Phase 21 Stage 6 — brand=<a>[,<b>...] (or a repeated brand param).
// Returns the trimmed, non-empty brand names, or null when the value
// contains no brand at all.
const parseBrandParam = (value) => {
  const parts = Array.isArray(value) ? value : [value];
  if (!parts.every((part) => typeof part === "string")) return null;
  const brands = parts
    .flatMap((part) => part.split(","))
    .map((part) => part.trim())
    .filter((part) => part !== "");
  return brands.length > 0 ? brands : null;
};

// ------------------------------------------------------------------
// @route   GET /api/products?subSubCategoryId=<id>&subcategoryId=<id>&categoryId=<id>&brand=<a,b>&minPrice=<n>&maxPrice=<n>&excludeOutOfStock=true&hasDiscount=true&sort=discountDesc|viewCountDesc
// @desc    Public product browsing/listing. Extends the original
//          "products under a given sub-subcategory" endpoint (Phase
//          16) with three new, independently-combinable query
//          params — categoryId (root-level filtering), hasDiscount
//          (real discounts only, derived from actualPrice/
//          discountPrice), and sort (discountDesc or viewCountDesc,
//          for Phase 19's Best/Featured Deals and Trending
//          landing-page sections respectively). This is the one
//          flexible public browse surface the Phase 19 inspection
//          recommended reusing rather than adding a separate endpoint
//          per landing-page section.
//
//          Backward compatibility: a call passing only
//          subSubCategoryId behaves exactly as before this change —
//          same filter, same default sort (createdAt desc), same
//          response shape, same active-only rule. What changes is
//          only the exact wording of the "you must specify
//          something" 400 message below, since subSubCategoryId is
//          no longer the only valid way to scope a request (Trending
//          and site-wide Best Deals must be callable with no category
//          at all — see the implementation report for the full
//          reasoning).
//
//          Phase 21 Stage 5: adds subcategoryId, and category scoping
//          (categoryId / subcategoryId / subSubCategoryId) now matches a
//          product through its PRIMARY path OR any of its secondary
//          ProductCategoryLinks. Every submitted scope field must match
//          the same path (primary, or one single link). Membership comes
//          from links only — advertisements play no part. Only active
//          products are ever returned, however they matched. Each
//          product appears once: the final result is a single query over
//          the products collection, so a product matching through
//          several paths is still one document.
//
//          Phase 21 Stage 6: adds product-property filters, all applied
//          to the Product itself (never to links) and all combinable
//          with the category scope and with each other:
//            brand             one or more comma-separated brand names;
//                              case-insensitive exact match on Product.brand
//            minPrice/maxPrice inclusive bounds on the effective selling
//                              price (discountPrice when set, otherwise
//                              actualPrice)
//            excludeOutOfStock "true" keeps only products with stock > 0
// @access  Public
// ------------------------------------------------------------------
const browsePublicProducts = async (req, res) => {
  try {
    const {
      subSubCategoryId,
      subcategoryId,
      categoryId,
      brand,
      minPrice,
      maxPrice,
      excludeOutOfStock,
      hasDiscount,
      sort,
    } = req.query;

    const hasAnyFilter =
      subSubCategoryId !== undefined ||
      subcategoryId !== undefined ||
      categoryId !== undefined ||
      brand !== undefined ||
      minPrice !== undefined ||
      maxPrice !== undefined ||
      excludeOutOfStock !== undefined ||
      hasDiscount !== undefined ||
      sort !== undefined;

    if (!hasAnyFilter) {
      return res.status(400).json({
        success: false,
        message:
          "Please provide at least one of: subSubCategoryId, subcategoryId, categoryId, brand, minPrice, maxPrice, excludeOutOfStock, hasDiscount, sort",
      });
    }

    // Category scope — ids are cast to ObjectId here because the
    // discountDesc branch below runs an aggregation pipeline, and
    // Mongoose does not cast $match values inside aggregations.
    const scope = {};

    if (subSubCategoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(subSubCategoryId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid subSubCategoryId",
        });
      }
      scope.subSubCategoryId = new mongoose.Types.ObjectId(subSubCategoryId);
    }

    if (subcategoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(subcategoryId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid subcategoryId",
        });
      }
      scope.subcategoryId = new mongoose.Types.ObjectId(subcategoryId);
    }

    if (categoryId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(categoryId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId",
        });
      }
      scope.categoryId = new mongoose.Types.ObjectId(categoryId);
    }

    // ---- Phase 21 Stage 6 — product-property filters (validated
    // before any database query runs) ----
    let brandPattern = null;
    if (brand !== undefined) {
      const brands = parseBrandParam(brand);
      if (!brands) {
        return res.status(400).json({
          success: false,
          message: "brand must not be empty",
        });
      }
      // One anchored, escaped, case-insensitive pattern: an exact match
      // on the whole brand name against any of the requested brands —
      // never a partial or pattern match. A single plain RegExp (the
      // same kind searchProducts already uses) behaves identically in
      // .find() and in the aggregation $match.
      brandPattern = new RegExp(`^(?:${brands.map(escapeRegex).join("|")})$`, "i");
    }

    let minPriceValue = null;
    if (minPrice !== undefined) {
      minPriceValue = parsePriceParam(minPrice);
      if (minPriceValue === null) {
        return res.status(400).json({
          success: false,
          message: "minPrice must be a non-negative number",
        });
      }
    }

    let maxPriceValue = null;
    if (maxPrice !== undefined) {
      maxPriceValue = parsePriceParam(maxPrice);
      if (maxPriceValue === null) {
        return res.status(400).json({
          success: false,
          message: "maxPrice must be a non-negative number",
        });
      }
    }

    if (minPriceValue !== null && maxPriceValue !== null && minPriceValue > maxPriceValue) {
      return res.status(400).json({
        success: false,
        message: "minPrice must not be greater than maxPrice",
      });
    }

    if (
      excludeOutOfStock !== undefined &&
      excludeOutOfStock !== "true" &&
      excludeOutOfStock !== "false"
    ) {
      return res.status(400).json({
        success: false,
        message: 'excludeOutOfStock must be either "true" or "false"',
      });
    }

    // Separate clauses combined with $and, so the scope's $or, the
    // discount filter's $expr and the price filter's $expr can never
    // overwrite each other's keys. The one resulting filter object is
    // used by BOTH the .find() path and the discountDesc aggregation
    // below, so the two paths always apply identical filters.
    const andClauses = [];

    if (Object.keys(scope).length > 0) {
      // Products listed under this exact scope through a secondary
      // link — one query, no per-product lookups.
      const linkedProductIds = await ProductCategoryLink.distinct("productId", scope);
      andClauses.push(
        linkedProductIds.length > 0
          ? { $or: [scope, { _id: { $in: linkedProductIds } }] }
          : scope
      );
    }

    if (brandPattern) {
      andClauses.push({ brand: brandPattern });
    }

    if (minPriceValue !== null) {
      andClauses.push({ $expr: { $gte: [EFFECTIVE_PRICE_EXPR, minPriceValue] } });
    }
    if (maxPriceValue !== null) {
      andClauses.push({ $expr: { $lte: [EFFECTIVE_PRICE_EXPR, maxPriceValue] } });
    }

    if (excludeOutOfStock === "true") {
      andClauses.push({ stock: { $gt: 0 } });
    }

    const wantsDiscountOnly = hasDiscount === "true";
    if (wantsDiscountOnly) {
      andClauses.push(DISCOUNT_FILTER);
    }

    const filter = { status: "active" };
    if (andClauses.length > 0) {
      filter.$and = andClauses;
    }

    // discountDesc requires a derived (not stored) percentage, so it's
    // computed via an aggregation pipeline rather than a plain
    // .find().sort() — Mongoose can't sort by a field that doesn't
    // exist on the schema. viewCountDesc and the default both sort on
    // real stored fields, so they use the simpler .find() path below.
    if (sort === "discountDesc") {
      const products = await Product.aggregate([
        { $match: filter },
        {
          $addFields: {
            discountPercent: {
              $cond: [
                {
                  $and: [
                    { $ne: ["$discountPrice", null] },
                    { $lt: ["$discountPrice", "$actualPrice"] },
                  ],
                },
                {
                  $multiply: [
                    {
                      $divide: [
                        { $subtract: ["$actualPrice", "$discountPrice"] },
                        "$actualPrice",
                      ],
                    },
                    100,
                  ],
                },
                0,
              ],
            },
          },
        },
        { $sort: { discountPercent: -1, createdAt: -1 } },
      ]);

      return res.status(200).json({
        success: true,
        message: "Products fetched successfully",
        data: products,
      });
    }

    const sortSpec =
      sort === "viewCountDesc" ? { viewCount: -1, createdAt: -1 } : { createdAt: -1 };

    const products = await Product.find(filter).sort(sortSpec);

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching products",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/products/search?q=<term>
// @desc    Public keyword search across active products' name and
//          brand (case-insensitive, whitespace-trimmed). New for
//          Phase 19 — no existing endpoint performed any text
//          matching; the browse endpoint above only ever matched
//          exact ObjectIds.
// @access  Public
// ------------------------------------------------------------------
const searchProducts = async (req, res) => {
  try {
    const { q } = req.query;

    if (!q || typeof q !== "string" || q.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Please provide a non-empty q query parameter",
      });
    }

    const term = q.trim();
    const pattern = new RegExp(escapeRegex(term), "i");

    const products = await Product.find({
      status: "active",
      $or: [{ name: pattern }, { brand: pattern }],
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while searching products",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/products
// @desc    Create a new inventory product for the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const createProduct = async (req, res) => {
  try {
    const {
      productName,
      categoryId,
      subcategoryId,
      subsubcategoryId,
      size,
      quantity,
      color,
      brand,
      actualPrice,
      discountPrice,
      returnStatus,
      description,
      status,
      categoryLevel,
    } = req.body;

    // Phase 21 — categoryLevel is optional. Omitted => "subSubCategory",
    // which keeps every check and message below exactly as before.
    const levelResult = parseCategoryLevel(categoryLevel);
    if (!levelResult.ok) {
      return res.status(levelResult.status).json({
        success: false,
        message: levelResult.message,
      });
    }
    const level = levelResult.level;

    if (level === "subcategory") {
      // Direct subcategory-level product (e.g. an actual laptop).
      // A leaf id sent anyway is rejected, never silently ignored.
      if (subsubcategoryId !== undefined) {
        return res.status(400).json({
          success: false,
          message: CATEGORY_PATH_MESSAGES.subSubNotAllowed,
        });
      }

      if (
        !productName ||
        !categoryId ||
        !subcategoryId ||
        quantity === undefined ||
        actualPrice === undefined
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide productName, categoryId, subcategoryId, quantity and actualPrice",
        });
      }

      if (
        !mongoose.Types.ObjectId.isValid(categoryId) ||
        !mongoose.Types.ObjectId.isValid(subcategoryId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId or subcategoryId",
        });
      }
    } else {
      if (
        !productName ||
        !categoryId ||
        !subcategoryId ||
        !subsubcategoryId ||
        quantity === undefined ||
        actualPrice === undefined
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Please provide productName, categoryId, subcategoryId, subsubcategoryId, quantity and actualPrice",
        });
      }

      if (
        !mongoose.Types.ObjectId.isValid(categoryId) ||
        !mongoose.Types.ObjectId.isValid(subcategoryId) ||
        !mongoose.Types.ObjectId.isValid(subsubcategoryId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid categoryId, subcategoryId or subsubcategoryId",
        });
      }
    }

    // Category -> Subcategory (-> SubSubcategory at leaf level) chain
    // validation — same queries, status codes and messages as before,
    // now via the shared helper (shared/utils/categoryPath.js).
    const chain = await validateCategoryPath({
      categoryId,
      subcategoryId,
      subSubCategoryId: subsubcategoryId,
      categoryLevel: level,
    });
    if (!chain.ok) {
      return res.status(chain.status).json({
        success: false,
        message: chain.message,
      });
    }

    const product = await Product.create({
      name: productName,
      categoryId,
      subcategoryId,
      categoryLevel: level,
      subSubCategoryId: level === "subcategory" ? null : subsubcategoryId,
      sellerId: req.seller._id,
      price: actualPrice, // kept in sync for the existing public catalog route
      actualPrice,
      discountPrice: discountPrice !== undefined ? discountPrice : null,
      stock: quantity,
      size: size || "",
      color: color || "",
      brand: brand || "",
      returnStatus: returnStatus || "",
      description: description || "",
      status: status || "active",
    });

    return res.status(201).json({
      success: true,
      message: "Product created successfully",
      data: product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while creating product",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/products/my
// @desc    Get all products belonging to the logged-in seller, newest first
// @access  Private
// ------------------------------------------------------------------
const getMyProducts = async (req, res) => {
  try {
    const products = await Product.find({ sellerId: req.seller._id }).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      message: "Products fetched successfully",
      data: products,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching products",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/products/:id
// @desc    Get a single product belonging to the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const getMyProductById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(id);

    // Product not found at all, OR it belongs to a different seller —
    // both return 404, so a seller can't tell the difference between
    // "doesn't exist" and "not yours" (matches the spec exactly).
    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      data: product,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching product",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/products/:id
// @desc    Update a product belonging to the logged-in seller
// @access  Private
// ------------------------------------------------------------------
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(id);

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
      quantity,
      color,
      brand,
      actualPrice,
      discountPrice,
      returnStatus,
      description,
      status,
      categoryLevel,
    } = req.body;

    if (categoryId && !mongoose.Types.ObjectId.isValid(categoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid categoryId",
      });
    }
    if (subcategoryId && !mongoose.Types.ObjectId.isValid(subcategoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subcategoryId",
      });
    }
    if (subsubcategoryId && !mongoose.Types.ObjectId.isValid(subsubcategoryId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subsubcategoryId",
      });
    }

    // Phase 21 — if any category field is sent, validate the full path
    // the product would have AFTER this partial update (D7).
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

    // Phase 21 — the new primary path must not duplicate one of this
    // product's existing secondary category links.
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

    // Phase 21 (D2) — the primary path can't change while a non-removed
    // (active or paused) PRIMARY-source advertisement is using it.
    // Secondary-source advertisements don't block: they use one of the
    // product's ProductCategoryLinks, not its primary path.
    // { $ne: "secondary" } (rather than { sourceLink: "primary" }) is
    // deliberate: it also matches older advertisements whose MongoDB
    // document has no sourceLink field at all — those were all
    // validated against the primary path and must keep blocking.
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

    if (productName !== undefined) product.name = productName;
    if (pathUpdate.touched) {
      product.categoryLevel = pathUpdate.path.categoryLevel;
      product.categoryId = pathUpdate.path.categoryId;
      product.subcategoryId = pathUpdate.path.subcategoryId;
      product.subSubCategoryId = pathUpdate.path.subSubCategoryId;
    }
    if (size !== undefined) product.size = size;
    if (quantity !== undefined) product.stock = quantity;
    if (color !== undefined) product.color = color;
    if (brand !== undefined) product.brand = brand;
    if (actualPrice !== undefined) {
      product.actualPrice = actualPrice;
      product.price = actualPrice; // kept in sync for the existing public catalog route
    }
    if (discountPrice !== undefined) product.discountPrice = discountPrice;
    if (returnStatus !== undefined) product.returnStatus = returnStatus;
    if (description !== undefined) product.description = description;
    if (status !== undefined) product.status = status;

    await product.save();

    return res.status(200).json({
      success: true,
      message: "Product updated successfully",
      data: product,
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
// @route   DELETE /api/products/:id
// @desc    Delete a product belonging to the logged-in seller.
//          Phase 21 (D3): blocked (409) while any non-removed
//          advertisement (active or paused) exists for the product;
//          otherwise the product's secondary category links are
//          deleted along with it.
// @access  Private
// ------------------------------------------------------------------
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(id);

    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const blockingAdvertisement = await Advertisement.exists({
      productId: product._id,
      status: { $ne: "removed" },
    });
    if (blockingAdvertisement) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete this product while an advertisement is using it",
      });
    }

    await Product.deleteOne({ _id: id });
    // Product first, then its links: if link cleanup were ever to fail,
    // the leftovers point at a product that no longer exists (invisible
    // everywhere), rather than a still-live product silently losing links.
    await ProductCategoryLink.deleteMany({ productId: product._id });

    return res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while deleting product",
      error: error.message,
    });
  }
};

// Deletes files multer has already written to disk — used when the
// upload must be rejected AFTER multer has run (ownership failure,
// or the 10-image cap), so no orphaned files are left behind.
const cleanupUploadedFiles = (files) => {
  if (!files || files.length === 0) return;
  files.forEach((file) => {
    fs.unlink(file.path, () => {}); // best-effort cleanup, ignore errors
  });
};

// ------------------------------------------------------------------
// @route   POST /api/products/:id/images
// @desc    Upload one or more images for a product belonging to the
//          logged-in seller (max 10 images total per product)
// @access  Private
// ------------------------------------------------------------------
const uploadProductImages = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findById(id);

    if (!product || product.sellerId.toString() !== req.seller._id.toString()) {
      cleanupUploadedFiles(req.files);
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please upload at least one image",
      });
    }

    const totalAfterUpload = product.images.length + req.files.length;
    if (totalAfterUpload > 10) {
      cleanupUploadedFiles(req.files);
      return res.status(400).json({
        success: false,
        message: `Maximum 10 images allowed per product. This product already has ${product.images.length}, and you tried to add ${req.files.length} more.`,
      });
    }

    const newImagePaths = req.files.map(
      (file) => `uploads/products/${file.filename}`
    );

    product.images = [...product.images, ...newImagePaths];
    await product.save();

    return res.status(200).json({
      success: true,
      message: "Images uploaded successfully",
      data: product,
    });
  } catch (error) {
    cleanupUploadedFiles(req.files);
    return res.status(500).json({
      success: false,
      message: "Server error while uploading images",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/products/view/:id
// @desc    Public "view a single product" endpoint — the actual
//          mechanism that makes product-view statistics real, not a
//          dead field. This is DELIBERATELY separate from all three
//          related-but-different concepts already in this project:
//            - Product CRUD (getMyProductById) — seller's own record,
//              ownership-checked, not a public page view
//            - Inventory statistics (totalProducts, etc.) — counts of
//              how many products exist / their stock state
//            - This endpoint — counts how many times a product's
//              detail page was actually looked at by anyone
//          Every call here increments viewCount by exactly 1 via an
//          atomic $inc (avoids a read-modify-write race under
//          concurrent requests) and returns the product. Only active
//          products are viewable here, matching the existing public
//          catalog browsing convention.
//
//          Phase 19 — this route is now additionally wired behind
//          user/middleware/userAuthMiddleware.js's optionalUserAuth
//          (see product/routes/productRoutes.js), NOT protect. That
//          means: no token => req.user is simply undefined and this
//          endpoint behaves exactly as it always has (guest view,
//          viewCount still increments, no error). A valid USER token
//          => req.user is set and this call additionally records a
//          Recently Viewed entry for that user. A seller token, or
//          any invalid/expired token, is never treated as a user by
//          optionalUserAuth — req.user stays undefined, so this
//          endpoint again behaves exactly like a guest view. Recently
//          Viewed recording is best-effort and wrapped in its own
//          try/catch below so a failure there can never turn this
//          public response into an error.
//
//          Phase 22 Stage 3 — the response's `data` additionally
//          carries `specifications`: the product's seller-entered
//          specification object (specification/models/specification.js),
//          or null when none exists. Purely additive; every other field,
//          status code and message is unchanged.
// @access  Public (optional user identification)
// ------------------------------------------------------------------
const viewProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid product id",
      });
    }

    const product = await Product.findOneAndUpdate(
      { _id: id, status: "active" },
      { $inc: { viewCount: 1 } },
      { new: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    // Phase 19 Recently Viewed — only ever attempted when
    // optionalUserAuth actually identified a real user. Guests (no
    // token, invalid token, or a seller token) never reach this
    // branch. Best-effort: any failure here is logged and swallowed,
    // never surfaced to the caller — the product view itself must
    // still succeed.
    if (req.user) {
      try {
        await recordView(req.user._id, product._id);
      } catch (recordError) {
        console.error(
          `Recently-viewed recording failed for user ${req.user._id}, product ${product._id}: ${recordError.message}`
        );
      }
    }

    // Phase 22 Stage 3 — shopper-facing specifications. Looked up only
    // here, after the active product has been found, so an inactive or
    // missing product never exposes them. Only the seller-entered
    // `specifications` object is returned — never the Specification
    // document's own _id, productId, sellerId, timestamps or __v.
    // null when the product has no Specification document.
    const specification = await Specification.findOne({ productId: product._id })
      .select("specifications -_id")
      .lean();
    const specifications =
      specification && specification.specifications !== undefined
        ? specification.specifications
        : null;

    return res.status(200).json({
      success: true,
      message: "Product fetched successfully",
      // Every existing product field, exactly as before, plus the one
      // additive `specifications` key.
      data: { ...product.toJSON(), specifications },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching product",
      error: error.message,
    });
  }
};

module.exports = {
  browsePublicProducts,
  searchProducts,
  createProduct,
  getMyProducts,
  getMyProductById,
  updateProduct,
  deleteProduct,
  uploadProductImages,
  viewProduct,
};
