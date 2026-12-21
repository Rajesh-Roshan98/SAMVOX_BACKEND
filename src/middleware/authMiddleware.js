const TokenService = require("../services/tokenService"); 
const SessionService = require("../services/sessionService");
const userRepository = require("../repositories/userRepository");       // 🔥 Layered Architecture
const sessionRepository = require("../repositories/sessionRepository"); // 🔥 Layered Architecture
const CacheService = require("../services/cacheService");                  // 🔥 For Token Blacklisting
const CsrfSecurity = require("../security/csrf");
const logger = require("../config/loggerConfig");                       // 🔥 For enterprise logging
const { getDBStatus } = require("../config/dbConnect");
const { STATUS_CODES, API_MESSAGES, ERROR_CODES } = require("../constants");

const isDBError = (err) => {
  return (
    err.name === "MongoServerSelectionError" ||
    err.name === "MongoNetworkError" ||
    err.message?.includes("ECONNREFUSED") ||
    err.message?.includes("ENOTFOUND")
  );
};

const authMiddleware = async (req, res, next) => { 
  try {
    // 1. Circuit Breaker
    if (!getDBStatus()) {
      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({ 
        success: false, 
        message: API_MESSAGES.SERVICE_UNAVAILABLE 
      });
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(STATUS_CODES.UNAUTHORIZED).json({ 
        success: false, 
        message: API_MESSAGES.SESSION_EXPIRED,
        errorCode: ERROR_CODES.AUTH_015
      });
    }

    const token = authHeader.split(" ")[1];

    // ==========================================
    // 🔥 NEW: O(1) Redis Token Blacklist Check
    // ==========================================
    const isBlacklisted = await CacheService.isTokenBlacklisted(token);
    if (isBlacklisted) {
      return res.status(STATUS_CODES.UNAUTHORIZED).json({ 
        success: false, 
        message: API_MESSAGES.SESSION_EXPIRED,
        errorCode: ERROR_CODES.AUTH_003
      });
    }

    // 2. Verify JWT Token structurally
    const decoded = TokenService.verifyAccessToken(token);

    // 🔥 SECURITY GUARD: Prevent x-device-id header spoofing
    const headerDeviceId = req.headers["x-device-id"];
    if (headerDeviceId && headerDeviceId !== decoded.deviceId) {
      logger.warn(`🚨 Security: Device ID mismatch. Header: ${headerDeviceId}, Token: ${decoded.deviceId}. RequestId: ${req.id || req.requestId || "N/A"}`);
      return res.status(STATUS_CODES.FORBIDDEN).json({
        success: false,
        message: API_MESSAGES.FORBIDDEN,
        errorCode: ERROR_CODES.AUTH_016
      });
    }

    // 🔥 Cryptographic source of truth: Overwrite req.deviceId with verified token value
    req.deviceId = decoded.deviceId;

    // ==========================================
    // Multi-Device Check via Device ID
    // ==========================================
    const activeSession = await sessionRepository.findCurrentSession(
      decoded.userId, 
      decoded.deviceId
    );
    
    if (!activeSession) {
      return res.status(STATUS_CODES.UNAUTHORIZED).json({ 
        success: false, 
        message: API_MESSAGES.SESSION_EXPIRED,
        errorCode: ERROR_CODES.AUTH_003
      });
    }

    // 🔥 Track session activity asynchronously, throttled to once every 5 minutes to save DB writes
    const FIVE_MINUTES_MS = 5 * 60 * 1000;
    const lastActiveMs = activeSession.lastActiveAt ? new Date(activeSession.lastActiveAt).getTime() : 0;
    if (Date.now() - lastActiveMs > FIVE_MINUTES_MS) {
      SessionService.updateSessionActivity(
        activeSession._id,
        req.clientIp || req.ip,
        req.userAgent || req.headers["user-agent"]
      ).catch((err) => logger.warn(`Failed to update session activity: ${err.message}`));
    }

    // ==========================================
    // 🔥 UPDATED: Fetch User via Repository
    // ==========================================
    const user = await userRepository.findById(decoded.userId);
    if (!user) {
      return res.status(STATUS_CODES.UNAUTHORIZED).json({ 
        success: false, 
        message: API_MESSAGES.SESSION_EXPIRED,
        errorCode: ERROR_CODES.USER_001
      });
    }

    // ==========================================
    // 🔥 NEW: 30-Day Account Deletion Interceptor
    // ==========================================
    if (user.isDeleted && user.deletionScheduledAt) {
      return res.status(STATUS_CODES.FORBIDDEN).json({ 
        success: false, 
        message: API_MESSAGES.ACCOUNT_DELETION_PENDING
      });
    }

    // 🔥 Security: Enforce isActive for deactivated or suspended accounts
    if (user.isActive === false) {
      return res.status(STATUS_CODES.FORBIDDEN).json({ 
        success: false, 
        message: API_MESSAGES.ACCOUNT_SUSPENDED
      });
    }

    // Attach user and multi-device session context for downstream controllers
    req.user = {
      _id: user._id,       
      userId: user._id,    
      name: user.name,     
      email: user.email,
      role: user.role, 
      avatar: user.avatar || null,
      isEmailVerified: user.isEmailVerified,
      isActive: user.isActive, // 🔥 ADDED: Expose account active standing
    };
    req.token = token;
    req.sessionId = activeSession._id; // 🔥 NEW: Expose session ID to routes

    // 🔥 Enforce that the CSRF token matches this active session
    return CsrfSecurity.enforceSessionBinding(req, res, next);
  } catch (err) {
    if (isDBError(err)) {
      logger.error(`❌ Database unavailable: ${err.message}`);
      return res.status(STATUS_CODES.SERVICE_UNAVAILABLE).json({ 
        success: false, 
        message: API_MESSAGES.DB_ERROR
      });
    }

    if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError') {
      return res.status(STATUS_CODES.UNAUTHORIZED).json({ 
        success: false, 
        message: API_MESSAGES.SESSION_EXPIRED,
        errorCode: err.name === 'TokenExpiredError' ? ERROR_CODES.AUTH_001 : ERROR_CODES.AUTH_002
      });
    }
    
    logger.error(`❌ Auth Middleware Error: ${err.message || String(err)}`);
    return res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ 
      success: false, 
      message: API_MESSAGES.SERVER_ERROR
    });
  }
};

module.exports = authMiddleware;