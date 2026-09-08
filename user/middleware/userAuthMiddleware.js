const jwt = require("jsonwebtoken");
const User = require("../models/user");

// Protects user-facing routes the same way authMiddleware.js protects
// seller routes. Kept as a separate file (rather than shared) because
// it looks up a different model — seller tokens and user tokens should
// never be interchangeable even though both are signed the same way.
const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      token = req.headers.authorization.split(" ")[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Seller and user tokens share the same JWT_SECRET, so the type
      // claim is what actually proves this token was issued for a
      // user — without it, a seller token whose id happens to collide
      // with a User _id would otherwise pass the lookup below.
      if (decoded.type !== "user") {
        return res.status(401).json({
          success: false,
          message: "Not authorized as a user",
        });
      }

      req.user = await User.findById(decoded.id);

      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "User belonging to this token no longer exists",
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
