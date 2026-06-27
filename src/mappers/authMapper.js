const ProfileMapper = require("./profileMapper");

const AuthMapper = {
  toLoginResponse: (user, tokens) => {
    return {
      // We send the full profile back on login so the frontend has everything it needs
      user: ProfileMapper.toProfileResponse(user),
      tokens: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
      },
    };
  },
};

module.exports = AuthMapper;