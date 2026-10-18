const User = require("../models/user");
const generateOTP = require("../../shared/utils/generateOTP");
const generateToken = require("../../shared/utils/generateToken");

const OTP_EXPIRES_MINUTES = process.env.OTP_EXPIRES_MINUTES || 10;

// Finds a user by whatever identifier was typed into the single
// "Phone Number/Email ID" field on the login screen — matches
// username, email, or phone, whichever it turns out to be.
const findUserByIdentifier = (identifier) => {
  return User.findOne({
    $or: [
      { username: identifier },
      { email: identifier.toLowerCase() },
      { phone: identifier },
    ],
  });
};

// ------------------------------------------------------------------
// @route   POST /api/user/login/request-otp
// @desc    Look up the user by username/email/phone and send an OTP
// @access  Public
// ------------------------------------------------------------------
const requestOtp = async (req, res) => {
  try {
    const { identifier } = req.body;

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message: "Please enter your username, email, or phone number",
      });
    }

    const user = await findUserByIdentifier(identifier);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "No account found with this username, email, or phone number",
      });
    }

    const otp = generateOTP();
    user.otp = otp;
    user.otpExpiry = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);
    await user.save();

    // NOTE: wire up SMS/email delivery here later. For now the OTP is
    // logged and returned directly so the flow can be tested with
    // Thunder Client, same pattern as the seller forgot-password flow.
    console.log(`Login OTP for ${user.email}: ${otp}`);

    return res.status(200).json({
      success: true,
      message: "OTP sent to your registered email/phone",
      otp, // remove once a real SMS/email service is connected
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while requesting OTP",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/user/login/verify-otp
// @desc    Verify the OTP and log the user in with a JWT
// @access  Public
// ------------------------------------------------------------------
const verifyOtp = async (req, res) => {
  try {
    const { identifier, otp } = req.body;

    if (!identifier || !otp) {
      return res.status(400).json({
        success: false,
        message: "Please provide your identifier and the OTP",
      });
    }

    const user = await findUserByIdentifier(identifier).select(
      "+otp +otpExpiry"
    );

    if (!user || !user.otp) {
      return res.status(400).json({
        success: false,
        message: "No OTP request found. Please request a new OTP",
      });
    }

    if (user.otpExpiry < new Date()) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one",
      });
    }

    if (user.otp !== otp) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    // OTP is single-use — clear it immediately so it can't be replayed
    user.otp = undefined;
    user.otpExpiry = undefined;
    await user.save();

    const token = generateToken(user._id, "user");

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      token,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while verifying OTP",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/user/login/resend-otp
// @desc    Resend a fresh OTP (same logic as request-otp)
// @access  Public
// ------------------------------------------------------------------
const resendOtp = async (req, res) => {
  // Deliberately reuses requestOtp — resending is identical to the
  // initial request, just triggered from a different button in the UI.
  return requestOtp(req, res);
};

// ------------------------------------------------------------------
// @route   GET /api/user/profile
// @desc    Return the logged-in buyer's own safe profile fields, for
//          the landing page's profile menu (Phase 19). req.user is
//          already populated by userAuthMiddleware.js's `protect` —
//          otp/otpExpiry are excluded there the same way they're
//          excluded here (both select:false on the User schema), so
//          nothing sensitive is ever read or returned. Same field set
//          verifyOtp already returns on login, plus nothing new.
// @access  Private (user)
// ------------------------------------------------------------------
const getMyProfile = async (req, res) => {
  try {
    const { _id, name, username, email, phone, role } = req.user;

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      data: {
        id: _id,
        name,
        username,
        email,
        phone,
        role,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching profile",
      error: error.message,
    });
  }
};

module.exports = {
  requestOtp,
  verifyOtp,
  resendOtp,
  getMyProfile,
};
