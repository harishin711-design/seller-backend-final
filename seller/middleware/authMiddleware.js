const jwt = require("jsonwebtoken");
const Seller = require("../models/seller");

// Protects routes: checks for a valid JWT in the Authorization header
const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      // Header format: "Bearer <token>"
      token = req.headers.authorization.split(" ")[1];

      // Verify token signature and expiry
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Seller and user tokens share the same JWT_SECRET, so the type
      // claim is what actually proves this token was issued for a
      // seller — without it, a user token whose id happens to collide
      // with a Seller _id would otherwise pass the lookup below.
      if (decoded.type !== "seller") {
        return res.status(401).json({
          success: false,
          message: "Not authorized as a seller",
        });
      }

      // Attach seller (without password) to the request object
      req.seller = await Seller.findById(decoded.id);

      if (!req.seller) {
        return res.status(401).json({
          success: false,
          message: "Seller belonging to this token no longer exists",
        });
      }

      return next();
    } catch (error) {
      return res.status(401).json({
        success: false,
        message: "Not authorized, token failed or expired",
      });
    }
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Not authorized, no token provided",
    });
  }
};

module.exports = { protect };
