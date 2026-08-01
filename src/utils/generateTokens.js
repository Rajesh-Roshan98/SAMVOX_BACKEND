const TokenCrypto = require("../security/jwt");

/**
 * Utility functions to generate Access and Refresh tokens for a given user ID
 */
const generateAccessToken = (userId, role = "user") => {
  return TokenCrypto.signAccessToken({ userId, role });
};

const generateRefreshToken = (userId, role = "user") => {
  return TokenCrypto.signRefreshToken({ userId, role });
};

module.exports = {
  generateAccessToken,
  generateRefreshToken
};