const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const config = require("../config/env");

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const generateToken = (id) => {
  if (!config.jwtSecret) {
    throw new Error("JWT_SECRET is not set. Add it to your environment variables.");
  }
  return jwt.sign({ id }, config.jwtSecret, { expiresIn: "30d" });
};

/** Shape every auth response the same way (never includes the hash). */
const toAuthResponse = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  profileImage: user.profileImage,
  token: generateToken(user._id),
});

// @desc    Register a new user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body || {};

    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: "Name is required" });
    }
    if (!email || !String(email).trim()) {
      return res.status(400).json({ message: "Email is required" });
    }
    if (!password || String(password).length < 6) {
      return res
        .status(400)
        .json({ message: "Password must be at least 6 characters" });
    }
    if (role && !User.ROLES.includes(role)) {
      return res.status(400).json({ message: "Invalid role" });
    }

    if (User.findByEmail(email)) {
      return res.status(400).json({ message: "User already exists" });
    }

    const user = await User.create({
      name,
      email,
      password,
      role: role || "student",
    });

    return res.status(201).json(toAuthResponse(user));
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Auth user & get token
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    const user = User.findByEmail(email);
    const valid = await User.verifyPassword(user, password);

    if (!user || !valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    await User.updateById(user._id, { lastLoginAt: new Date().toISOString() });
    return res.json(toAuthResponse(User.findById(user._id)));
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Get user profile
// @route   GET /api/auth/profile
// @access  Private
exports.getProfile = async (req, res) => {
  try {
    const user = User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.json(User.sanitize(user));
  } catch (error) {
    console.error("Profile error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

// @desc    Auth user via Google
// @route   POST /api/auth/google
// @access  Public
exports.googleLogin = async (req, res) => {
  try {
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res
        .status(500)
        .json({ message: "Google sign-in is not configured on this server" });
    }

    const { credential, role } = req.body || {};
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { sub, email, name, picture } = ticket.getPayload();

    let user = User.findByGoogleId(sub);

    if (!user) {
      user = User.findByEmail(email);
      if (user) {
        // Link the Google account to the existing email address.
        user = await User.updateById(user._id, {
          googleId: sub,
          authProvider: "google",
          profileImage: user.profileImage || picture,
        });
      } else {
        user = await User.create({
          googleId: sub,
          name,
          email,
          authProvider: "google",
          profileImage: picture,
          role: role || "student",
        });
      }
    }

    await User.updateById(user._id, {
      lastLoginAt: new Date().toISOString(),
    });

    return res.json(toAuthResponse(User.findById(user._id)));
  } catch (error) {
    console.error("Google authentication failed:", error.message);
    return res.status(401).json({ message: "Google authentication failed" });
  }
};
