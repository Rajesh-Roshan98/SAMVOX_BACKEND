const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const envConfig = require("../config/envConfig");

const TokenCrypto = {
  /**
   * Generates a short-lived Access Token (e.g., 15 minutes)
   */
  signAccessToken: (payload) => {
    return jwt.sign(payload, envConfig.jwt.accessSecret, {
      expiresIn: envConfig.jwt.accessExpiresIn,
      algorithm: "HS256",
      issuer: "SAMVOX" // 🔥 Enterprise Security: Locks token to your specific app
    });
  },

  /**
   * Generates a long-lived Refresh Token (e.g., 7 days)
   */
  signRefreshToken: (payload) => {
    const tokenPayload = {
      ...payload,
      tokenFamily: payload.tokenFamily || crypto.randomUUID(),
    };

    return jwt.sign(tokenPayload, envConfig.jwt.refreshSecret, {
      expiresIn: envConfig.jwt.refreshExpiresIn,
      algorithm: "HS256",
      issuer: "SAMVOX"
    });
  },

  /**
   * Verifies an Access Token. Throws an error if invalid/expired.
   */
  verifyAccessToken: (token) => {
    return jwt.verify(token, envConfig.jwt.accessSecret, {
      issuer: "SAMVOX" // 🔥 Enterprise Security: Locks token to your specific app
    });
  },

  /**
   * Verifies a Refresh Token. Throws an error if invalid/expired.
   */
  verifyRefreshToken: (token) => {
    return jwt.verify(token, envConfig.jwt.refreshSecret, {
      issuer: "SAMVOX" // 🔥 Enterprise Security: Locks token to your specific app
    });
  },

  /**
   * 🔥 NEW: Decodes a token WITHOUT verifying the signature.
   * Critical for tokenService.js to extract the 'exp' (expiration) timestamp 
   * so CacheService knows exactly how long to blacklist the token during logout.
   */
  decodeToken: (token) => {
    return jwt.decode(token);
  },

  /**
   * Hashes a refresh token securely using SHA-256 for database storage.
   */
  hashToken: (token) => {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

};

module.exports = TokenCrypto;