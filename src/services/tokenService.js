const TokenCrypto = require("../security/jwt");

const TokenService = {
  generateAuthTokens: (user) => {
    const payload = { userId: user._id, role: user.role };

    return {
      accessToken: TokenCrypto.signAccessToken(payload),
      refreshToken: TokenCrypto.signRefreshToken(payload),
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
