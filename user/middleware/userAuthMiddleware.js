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

// Phase 19 — for routes that must stay fully public but can *optionally*
// identify a logged-in user when one happens to be present (currently
// only product/routes/productRoutes.js's "/view/:id", for Recently
// Viewed). Deliberately never rejects the request the way `protect`
// does — every failure mode (no header, malformed header, expired/
// invalid token, or a token whose type is not "user", e.g. a seller
// token) simply leaves req.user unset and calls next() so the route
// proceeds exactly as an anonymous guest would. This must never be
// used in place of `protect` on an actually-protected route — it does
// not enforce authentication, it only opportunistically attaches it.
const optionalUserAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer")) {
    return next();
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Same typed-token rule as `protect` above — a seller token (or
    // any token without type "user") must never be treated as a user
    // here. Unlike `protect`, this is not an error condition: it just
    // means this request proceeds as a guest.
    if (decoded.type !== "user") {
      return next();
    }

    const user = await User.findById(decoded.id);
    if (user) {
      req.user = user;
    }

    return next();
  } catch (error) {
    // Invalid/expired token — proceed as a guest rather than failing
    // a route that is public by design.
    return next();
  }
};

module.exports = { protect, optionalUserAuth };
