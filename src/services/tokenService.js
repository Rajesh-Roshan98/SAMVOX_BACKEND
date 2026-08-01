const TokenCrypto = require("../security/jwt");
const generateTokens = require("../utils/generateTokens");

const TokenService = {
  generateAuthTokens: (user) => {
    const userId = user._id || user.id;
    const role = user.role || "user";

    return {
      accessToken: generateTokens.generateAccessToken(userId, role),
      refreshToken: generateTokens.generateRefreshToken(userId, role),
    };
  },

  verifyAccessToken: (token) => {
    return TokenCrypto.verifyAccessToken(token);
  },

  verifyRefreshToken: (token) => {
    return TokenCrypto.verifyRefreshToken(token);
  },
};

module.exports = TokenService;
