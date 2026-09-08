const jwt = require("jsonwebtoken");

// Creates a signed JWT containing an id and an explicit type ("seller"
// or "user"). The type claim is what lets each auth middleware verify
// a token was actually issued for that role, instead of just trusting
// that the id happens to resolve in the expected collection — seller
// and user tokens share the same JWT_SECRET, so without this claim
// they were otherwise indistinguishable from one another.
const generateToken = (id, type) => {
  return jwt.sign({ id, type }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

module.exports = generateToken;
