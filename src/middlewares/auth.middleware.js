import jwt from "jsonwebtoken";
import User from "../models/User/user.model.js";

/**
 * @desc Protect routes using cookie-based JWT authentication
 */
export const protect = async (req, res, next) => {
  try {
    // Read token from cookie
    const token = req.cookies?.token;
    if (!token) {
      return res.status(401).json({
        message: "Not authorized, no token found. Please login again.",
        errorCode: "NO_TOKEN",
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach user to request (excluding password)
    req.user = await User.findById(decoded.id).select("-password");

    if (!req.user) {
      return res.status(404).json({ message: "User not found" });
    }

    next();
  } catch (error) {
    console.error("Auth error:", error.name, error.message);

    // Differentiate expired token from invalid token
    if (error.name === "TokenExpiredError") {
      // Clear the stale cookie so the browser doesn't keep sending it
      res.clearCookie("token", {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/",
      });
      return res.status(401).json({
        message: "Session expired. Please login again.",
        errorCode: "TOKEN_EXPIRED",
      });
    }

    // Invalid signature / malformed token
    res.clearCookie("token", {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      path: "/",
    });
    return res.status(401).json({
      message: "Invalid token. Please login again.",
      errorCode: "TOKEN_INVALID",
    });
  }
};

/**
 * @desc Admin-only access middleware
 */
export const admin = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    res.status(403).json({ message: "Admin access required" });
  }
};
