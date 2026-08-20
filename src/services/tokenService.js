const crypto = require("crypto");
const TokenCrypto = require("../security/jwt");

const TokenService = {
  /**
   * Generates Access and Refresh tokens with proper multi-device context.
   * @param {Object} user - User database document
   * @param {String} deviceId - Unique device identifier (Crucial for authMiddleware)
   */
  generateAuthTokens: (user, deviceId, tokenFamily = null) => {
    // Access token payload (short-lived, stateless auth)
    const accessPayload = {
      userId: user._id || user.id,
      role: user.role || "user",
      deviceId: deviceId 
    };

    // Refresh token payload (preserves existing family on rotation, creates new on login)
    const refreshPayload = {
      userId: user._id || user.id,
      deviceId: deviceId,
      tokenFamily: tokenFamily || crypto.randomUUID()
    };

    return {
      accessToken: TokenCrypto.signAccessToken(accessPayload),
      refreshToken: TokenCrypto.signRefreshToken(refreshPayload),
    };
  },

  verifyAccessToken: (token) => {
    return TokenCrypto.verifyAccessToken(token);
  },

  verifyRefreshToken: (token) => {
    return TokenCrypto.verifyRefreshToken(token);
  },

  // ==========================================
  // 🔥 NEW: ENTERPRISE SECURITY UTILITIES
  // ==========================================

  /**
   * Hashes a refresh token securely using SHA-256 for database storage.
   * Prevents catastrophic leaks if the Session database is compromised.
   */
  hashToken: (token) => {
    return TokenCrypto.hashToken(token);
  },

  /**
   * Decodes a token to extract payload data (like expiration times) without 
   * verifying the cryptographic signature. Critical for Redis Logout Blacklisting.
   */
  decodeToken: (token) => {
    return TokenCrypto.decodeToken(token);
  }
};

module.exports = TokenService;