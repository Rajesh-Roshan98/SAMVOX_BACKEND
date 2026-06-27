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
    });
  },

  /**
   * Generates a long-lived Refresh Token (e.g., 7 days)
   */
  signRefreshToken: (payload) => {
    return jwt.sign(payload, envConfig.jwt.refreshSecret, {
      expiresIn: envConfig.jwt.refreshExpiresIn,
      algorithm: "HS256",
    });
  },

  /**
   * Verifies an Access Token. Throws an error if invalid/expired.
   */
  verifyAccessToken: (token) => {
    return jwt.verify(token, envConfig.jwt.accessSecret);
  },

  /**
   * Verifies a Refresh Token. Throws an error if invalid/expired.
   */
  verifyRefreshToken: (token) => {
    return jwt.verify(token, envConfig.jwt.refreshSecret);
  }
};

module.exports = TokenCrypto;