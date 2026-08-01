const TokenService = require("../../services/tokenService");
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

    // Verify the JWT
    const decoded = TokenService.verifyAccessToken(token);
    
    // ==========================================
    // 🔥 TEACHER FIX #2: PAYLOAD VALIDATION
    // Protects the rate limiter and database from malformed, empty tokens
    // ==========================================
    if (!decoded || !decoded.userId || !validators.isValidObjectId(decoded.userId)) {
      return next(new ApiError(
        STATUS_CODES.UNAUTHORIZED, 
        API_MESSAGES.TOKEN_INVALID
      ));
    }

    // Check the Connection Rate Limit to prevent connection spam
    const isAllowed = await CacheService.checkSocketConnectionLimit(decoded.userId);
    if (!isAllowed) {
      logger.warn(`🛑 Socket Connection Blocked (Rate Limit): User ${decoded.userId}`);
      // 🔥 Using STATUS_CODES.TOO_MANY_REQUESTS (429)
      return next(new ApiError(
        STATUS_CODES.TOO_MANY_REQUESTS, 
        API_MESSAGES.CONNECTION_RATE_LIMIT
      ));
    }

    // ==========================================
    // 🔥 TEACHER FIX #1: PREVENT INCONSISTENCY BUGS
    // Attach the user context to the socket instance for downstream handlers
    // ==========================================
    socket.user = {
      _id: decoded.userId,    // Added for Mongoose-style checks
      userId: decoded.userId  // Kept for JWT-style checks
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