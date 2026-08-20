const TokenService = require("../../services/tokenService");
const sessionRepository = require("../../repositories/sessionRepository");
const userRepository = require("../../repositories/userRepository");
const CacheService = require("../../services/cacheService");
const logger = require("../../config/loggerConfig");
const ApiError = require("../../utils/ApiError");
const validators = require("../../utils/validators");
const { STATUS_CODES, API_MESSAGES } = require("../../constants");

const socketAuthMiddleware = async (socket, next) => {
  try {
    // Read the token from the handshake auth payload
    const token = socket.handshake.auth?.token;

    if (!token) {
      // 🔥 Using STATUS_CODES.UNAUTHORIZED (401) and dynamic API_MESSAGES
      return next(new ApiError(
        STATUS_CODES.UNAUTHORIZED, 
        API_MESSAGES.TOKEN_MISSING
      ));
    }

    // 1. Check Redis Token Blacklist (O(1) Check)
    const isBlacklisted = await CacheService.isTokenBlacklisted(token);
    if (isBlacklisted) {
      return next(new ApiError(
        STATUS_CODES.UNAUTHORIZED, 
        API_MESSAGES.SESSION_EXPIRED
      ));
    }

    // 2. Verify the JWT
    const decoded = TokenService.verifyAccessToken(token);
    
    // Payload Validation
    if (!decoded || !decoded.userId || !validators.isValidObjectId(decoded.userId)) {
      return next(new ApiError(
        STATUS_CODES.UNAUTHORIZED, 
        API_MESSAGES.TOKEN_INVALID
      ));
    }

    // 3. Verify Active Mongo Session using decoded.deviceId
    const activeSession = await sessionRepository.findCurrentSession(
      decoded.userId,
      decoded.deviceId
    );

    if (!activeSession) {
      return next(new ApiError(
        STATUS_CODES.UNAUTHORIZED, 
        API_MESSAGES.SESSION_EXPIRED
      ));
    }

    // 🔥 NEW: Verify User existence & Account Standing (Suspension & Deletion Checks)
    const user = await userRepository.findById(decoded.userId);
    if (!user) {
      return next(new ApiError(STATUS_CODES.UNAUTHORIZED, API_MESSAGES.USER_NOT_FOUND));
    }

    if (user.isDeleted && user.deletionScheduledAt) {
      return next(new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.ACCOUNT_DELETION_PENDING));
    }

    if (user.isActive === false) {
      return next(new ApiError(
        STATUS_CODES.FORBIDDEN, 
        API_MESSAGES.ACCOUNT_SUSPENDED || "Your account has been suspended."
      ));
    }

    // 4. Check Connection Rate Limit
    const isAllowed = await CacheService.checkSocketConnectionLimit(decoded.userId);
    if (!isAllowed) {
      logger.warn(`🛑 Socket Connection Blocked (Rate Limit): User ${decoded.userId}`);
      return next(new ApiError(
        STATUS_CODES.TOO_MANY_REQUESTS, 
        API_MESSAGES.CONNECTION_RATE_LIMIT
      ));
    }

    // 5. Attach user context and multi-device identifiers for socketRegistry
    socket.userId = decoded.userId.toString();
    socket.deviceId = decoded.deviceId;
    socket.sessionId = activeSession._id.toString();
    socket.user = {
      _id: user._id,
      userId: user._id,
      name: user.name,
      email: user.email,
      role: user.role || decoded.role || "user",
      isActive: user.isActive
    };

    next();
  } catch (error) {
    logger.error(`🛑 Socket Auth Error: ${error.message}`);
    
    // If it's a JWT error (like TokenExpiredError or JsonWebTokenError), reject auth
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
      // 🔥 Using STATUS_CODES.UNAUTHORIZED (401)
      return next(new ApiError(
        STATUS_CODES.UNAUTHORIZED, 
        API_MESSAGES.TOKEN_INVALID
      ));
    }

    // 🔥 NEW: For any other unexpected socket auth failure, use your teacher's suggested constant
    return next(new ApiError(
      STATUS_CODES.UNAUTHORIZED,
      API_MESSAGES.SOCKET_AUTH_FAILED
    )); 
  }
};

module.exports = socketAuthMiddleware;