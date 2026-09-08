const bcrypt = require("bcryptjs");
const Seller = require("../models/seller");
const generateOTP = require("../../shared/utils/generateOTP");
const generateToken = require("../../shared/utils/generateToken");

const OTP_EXPIRES_MINUTES = process.env.OTP_EXPIRES_MINUTES || 10;

// ------------------------------------------------------------------
// @route   POST /api/seller/register
// @desc    Create a new seller account
// @access  Public
// ------------------------------------------------------------------
const registerSeller = async (req, res) => {
  try {
    const { name, email, username, password, confirmPassword, phone } = req.body;

    // 1. Basic validation
    if (!name || !email || !username || !password || !confirmPassword || !phone) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, email, username, password, confirmPassword and phone",
      });
    }

    // 2. Confirm password must match password
    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Password and confirm password do not match",
      });
    }

    // 3. Check if email already exists
    const existingEmail = await Seller.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "A seller with this email already exists",
      });
    }

    // 4. Check if username already exists
    const existingUsername = await Seller.findOne({ username });
    if (existingUsername) {
      return res.status(409).json({
        success: false,
        message: "This username is already taken",
      });
    }

    // 5. Hash the password before saving (never store plain text)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 6. Create the seller
    const seller = await Seller.create({
      name,
      email,
      username,
      password: hashedPassword,
      phone,
    });

    // 7. Generate token so the seller is logged in immediately after signup
    const token = generateToken(seller._id, "seller");

    return res.status(201).json({
      success: true,
      message: "Seller registered successfully",
      data: {
        id: seller._id,
        name: seller.name,
        email: seller.email,
        username: seller.username,
        role: seller.role,
      },
      token,
    });
  } catch (error) {
    // Handles the rare race-condition case where two requests slip past
    // the manual checks above at nearly the same time — MongoDB's unique
    // index on email/username rejects the second insert with code 11000.
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern)[0];
      return res.status(409).json({
        success: false,
        message: `This ${duplicateField} already exists`,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while registering seller",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/seller/login
// @desc    Authenticate seller and return a JWT
// @access  Public
// ------------------------------------------------------------------
const loginSeller = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and password",
      });
    }

    // Explicitly select password since schema excludes it by default
    const seller = await Seller.findOne({ email: email.toLowerCase() }).select(
      "+password"
    );

    if (!seller) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordMatch = await bcrypt.compare(password, seller.password);
    if (!isPasswordMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const token = generateToken(seller._id, "seller");

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        id: seller._id,
        name: seller.name,
        email: seller.email,
        username: seller.username,
        role: seller.role,
      },
      token,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while logging in",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/seller/forgot-password
// @desc    Generate an OTP and "send" it to the seller's email
// @access  Public
// ------------------------------------------------------------------
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Please provide your registered email",
      });
    }

    const seller = await Seller.findOne({ email: email.toLowerCase() });
    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "No seller found with this email",
      });
    }

    // Generate OTP and set expiry
    const otp = generateOTP();
    const otpExpiry = new Date(
      Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000
    );

    seller.otp = otp;
    seller.otpExpiry = otpExpiry;
    seller.isOtpVerified = false;
    await seller.save();

    // NOTE: In production you would email/SMS this OTP using a service
    // like Nodemailer, Twilio, etc. For local testing with Thunder Client,
    // we return it directly in the response so you can verify the flow.
    console.log(`OTP for ${seller.email}: ${otp}`);

    return res.status(200).json({
      success: true,
      message: "OTP generated and sent to your registered email",
      otp, // remove this field once a real email/SMS service is wired up
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while processing forgot password",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   POST /api/seller/verify-otp
// @desc    Verify the OTP entered by the seller
// @access  Public
// ------------------------------------------------------------------
const verifyOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and OTP",
      });
    }

    const seller = await Seller.findOne({ email: email.toLowerCase() }).select(
      "+otp +otpExpiry +isOtpVerified"
    );

    if (!seller || !seller.otp) {
      return res.status(400).json({
        success: false,
        message: "No OTP request found. Please request a new OTP",
      });
    }

    if (seller.otpExpiry < new Date()) {
      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please request a new one",
      });
    }

    if (seller.otp !== otp) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    // Mark OTP as verified so reset-password can be allowed
    seller.isOtpVerified = true;
    await seller.save();

    return res.status(200).json({
      success: true,
      message: "OTP verified successfully. You can now reset your password",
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
// @route   POST /api/seller/reset-password
// @desc    Update the seller's password after OTP verification
// @access  Public
// ------------------------------------------------------------------
const resetPassword = async (req, res) => {
  try {
    const { email, newPassword } = req.body;

    if (!email || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Please provide email and newPassword",
      });
    }

    const seller = await Seller.findOne({ email: email.toLowerCase() }).select(
      "+isOtpVerified +otp +otpExpiry"
    );

    if (!seller) {
      return res.status(404).json({
        success: false,
        message: "No seller found with this email",
      });
    }

    if (!seller.isOtpVerified) {
      return res.status(400).json({
        success: false,
        message: "OTP not verified. Please verify OTP before resetting password",
      });
    }

    // Hash new password
    const salt = await bcrypt.genSalt(10);
    seller.password = await bcrypt.hash(newPassword, salt);

    // Clear OTP fields so they cannot be reused
    seller.otp = undefined;
    seller.otpExpiry = undefined;
    seller.isOtpVerified = false;

    await seller.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while resetting password",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/seller/dashboard
// @desc    Get seller dashboard data (protected route)
// @access  Private
// ------------------------------------------------------------------
const getDashboard = async (req, res) => {
  try {
    // req.seller is attached by the authMiddleware after verifying JWT
    const seller = req.seller;

    return res.status(200).json({
      success: true,
      message: "Dashboard data fetched successfully",
      data: {
        id: seller._id,
        name: seller.name,
        email: seller.email,
        username: seller.username,
        phone: seller.phone,
        role: seller.role,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while fetching dashboard",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   GET /api/profile
// @desc    Get the logged-in seller's profile (My Profile page)
// @access  Private
// ------------------------------------------------------------------
const getProfile = async (req, res) => {
  try {
    // req.seller is attached by the protect middleware after verifying JWT
    const seller = req.seller;

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      data: {
        name: seller.name,
        email: seller.email,
        phone: seller.phone,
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

// ------------------------------------------------------------------
// @route   PUT /api/profile
// @desc    Update the logged-in seller's profile (My Profile page)
// @access  Private
// ------------------------------------------------------------------
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const updateProfile = async (req, res) => {
  try {
    const { name, email, phone } = req.body;

    // 1. Basic validation
    if (!name || !email || !phone) {
      return res.status(400).json({
        success: false,
        message: "Please provide name, email and phone",
      });
    }

    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address",
      });
    }

    // req.seller is attached by the protect middleware after verifying JWT
    const seller = req.seller;
    const normalizedEmail = email.toLowerCase().trim();

    // 2. Check duplicate email — excluding the seller's own current
    // document, so re-saving an unchanged email doesn't falsely flag
    // as a conflict. Matches the same unique-email rule already
    // enforced at registration.
    if (normalizedEmail !== seller.email) {
      const existingEmail = await Seller.findOne({
        email: normalizedEmail,
        _id: { $ne: seller._id },
      });
      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: "A seller with this email already exists",
        });
      }
    }

    // 3. Update and save
    seller.name = name.trim();
    seller.email = normalizedEmail;
    seller.phone = phone.trim();
    await seller.save();

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: {
        name: seller.name,
        email: seller.email,
        phone: seller.phone,
      },
    });
  } catch (error) {
    // Same race-condition safety net used in registerSeller — MongoDB's
    // unique index on email as a backup if two requests slip past the
    // manual check above at nearly the same time.
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A seller with this email already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error while updating profile",
      error: error.message,
    });
  }
};

// ------------------------------------------------------------------
// @route   PUT /api/seller/dashboard/change-password
// @desc    Change password for an already logged-in seller. Separate
//          from the OTP-based forgot-password flow — this verifies
//          the seller's CURRENT password via bcrypt.compare() instead
//          of an OTP, since the Settings page asks for the current
//          password rather than an emailed code.
// @access  Private
// ------------------------------------------------------------------
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Please provide currentPassword, newPassword and confirmPassword",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New password and confirm password do not match",
      });
    }

    // req.seller is attached by protect, but without the password field
    // (select: false on the schema) — re-fetch with it explicitly,
    // same pattern loginSeller already uses.
    const seller = await Seller.findById(req.seller._id).select("+password");

    const isMatch = await bcrypt.compare(currentPassword, seller.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    const salt = await bcrypt.genSalt(10);
    seller.password = await bcrypt.hash(newPassword, salt);
    await seller.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Server error while changing password",
      error: error.message,
    });
  }
};

module.exports = {
  registerSeller,
  loginSeller,
  forgotPassword,
  verifyOtp,
  resetPassword,
  getDashboard,
  getProfile,
  updateProfile,
  changePassword,
};
