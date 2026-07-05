const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Session = require("../models/Session");
const { getDBStatus } = require("../config/dbConnect");

const isDBError = (err) => {
  return (
    err.name === "MongoServerSelectionError" ||
    err.name === "MongoNetworkError" ||
    err.message?.includes("ECONNREFUSED") ||
    err.message?.includes("ENOTFOUND")
  );
};

// 🔥 Defined as a constant instead of exports.auth
const authMiddleware = async (req, res, next) => { 
  try {
    // 1. Circuit Breaker
    if (!getDBStatus()) {
      return res.status(503).json({ success: false, message: "Service temporarily unavailable (DB disconnected)" });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Authorization token missing" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);

    // 2. Multi-Device Session Check 
    // If a user clicked "Logout" on another device, this blocks the revoked token.
    const activeSession = await Session.findOne({ user: decoded.userId, token: token }).lean();
    if (!activeSession) {
      return res.status(401).json({ success: false, message: "Session expired or logged out from another device" });
    }

    // 3. Fetch User (Roles are handled here now, no separate Admin model needed)
    const user = await User.findById(decoded.userId).select("-password").lean();
    if (!user) {
      return res.status(401).json({ success: false, message: "User no longer exists" });
    }

    req.user = {
      _id: user._id,       // 🔥 FIX 1: Added _id because your profileController relies on it
      userId: user._id,    // Kept this just in case other files still look for userId
      name: user.name,     // 🔥 FIX 2: Replaced firstName/lastName with your new unified name field
      email: user.email,
      role: user.role, 
      avatar: user.avatar || null,
      isEmailVerified: user.isEmailVerified,
    };
    req.token = token;

    next();
  } catch (err) {
    if (isDBError(err)) {
      console.error("❌ Database unavailable:", err.message);
      return res.status(503).json({ success: false, message: "Database unavailable. Please try again." });
    }

    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }
    
    console.error("Auth Middleware Error:", err);
    return res.status(500).json({ success: false, message: "Internal server error during authentication" });
  }
};

// 🔥 Exported directly so your simple require() works perfectly
module.exports = authMiddleware;