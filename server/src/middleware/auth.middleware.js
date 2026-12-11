const jwt = require("jsonwebtoken");
const User = require("../models/User");
const config = require("../config/env");

/** Verify the Bearer JWT and attach the (password-free) user to the request. */
const protect = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith("Bearer")) {
    return res.status(401).json({ message: "Not authorized, no token" });
  }

  try {
    if (!config.jwtSecret) {
      return res
        .status(500)
        .json({ message: "Server misconfigured: JWT_SECRET is not set" });
    }

    const token = header.split(" ")[1];
    const decoded = jwt.verify(token, config.jwtSecret);

    const user = User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({ message: "Not authorized, user not found" });
    }

    req.user = User.sanitize(user);
    return next();
  } catch (error) {
    console.error("Auth middleware:", error.message);
    return res.status(401).json({ message: "Not authorized, token failed" });
  }
};

module.exports = { protect };
