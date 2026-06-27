const TokenService = require("../../services/tokenService");
const logger = require("../../config/loggerConfig");

const socketAuthMiddleware = (socket, next) => {
  try {
    // Read the token from the handshake auth payload
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error("Authentication error: Token missing"));
    }

    // Verify the JWT
    const decoded = TokenService.verifyAccessToken(token);
    
    // Attach the user context to the socket instance for downstream handlers
    socket.user = {
      userId: decoded.userId,
      role: decoded.role
    };

    next();
  } catch (error) {
    logger.warn(`🛑 Socket Auth Blocked: ${error.message}`);
    next(new Error("Authentication error: Invalid token"));
  }
};

module.exports = socketAuthMiddleware;