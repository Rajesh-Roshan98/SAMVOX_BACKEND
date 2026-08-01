const TokenService = require("../services/tokenService"); // 🔥 UPDATED: Imported your new TokenService
const User = require("../models/User");
const Session = require("../models/Session");
const { getDBStatus } = require("../config/dbConnect");
const { STATUS_CODES, API_MESSAGES } = require("../constants"); // 🔥 ADDED: Imported your central constants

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
      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE || 503).json({ 
        success: false, 
        message: API_MESSAGES.SERVICE_UNAVAILABLE || "Service temporarily unavailable (DB disconnected)" 
      });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(STATUS_CODES.UNAUTHORIZED || 401).json({ 
        success: false, 
        message: API_MESSAGES.TOKEN_MISSING || "Authorization token missing" 
      });
    }

    const token = authHeader.split(" ")[1];
    
    // 🔥 UPDATED: Replaced direct jwt.verify with your centralized TokenService
    const decoded = TokenService.verifyAccessToken(token);

    // 2. Multi-Device Session Check 
    // If a user clicked "Logout" on another device, this blocks the revoked token.
    const activeSession = await Session.findOne({ user: decoded.userId, token: token }).lean();
    if (!activeSession) {
      return res.status(STATUS_CODES.UNAUTHORIZED || 401).json({ 
        success: false, 
        message: API_MESSAGES.SESSION_EXPIRED || "Session expired or logged out from another device" 
      });
    }

    // 3. Fetch User (Roles are handled here now, no separate Admin model needed)
    const user = await User.findById(decoded.userId).select("-password").lean();
    if (!user) {
      return res.status(STATUS_CODES.UNAUTHORIZED || 401).json({ 
        success: false, 
        message: API_MESSAGES.USER_NOT_FOUND || "User no longer exists" 
      });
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
      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE || 503).json({ 
        success: false, 
        message: API_MESSAGES.DB_ERROR || "Database unavailable. Please try again." 
      });
    }

    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return res.status(STATUS_CODES.UNAUTHORIZED || 401).json({ 
        success: false, 
        message: API_MESSAGES.UNAUTHORIZED || "Invalid or expired token" 
      });
    }
    
    console.error("Auth Middleware Error:", err);
    return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR || 500).json({ 
      success: false, 
      message: API_MESSAGES.INTERNAL_SERVER_ERROR || "Internal server error during authentication" 
    });
  }
};

// 🔥 Exported directly so your simple require() works perfectly
module.exports = authMiddleware;