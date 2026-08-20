const UserMapper = require("./userMapper");

const ProfileMapper = {
  /**
   * Private Profile (Logged-in user viewing their own profile)
   * Uses Option 1 to avoid duplicate field declarations.
   */
  toPrivateProfile: (user) => {
    if (!user) return null;

    const doc = user.toObject ? user.toObject() : user;
    const baseUser = UserMapper.toUserResponse(doc);

    return {
      ...baseUser,
      settings: doc.settings
        ? {
            theme: doc.settings.theme,
            notifications: doc.settings.notifications,
            privacy: doc.settings.privacy,
          }
        : null,
    };
  },

  /**
   * Public Profile (Viewing another user's profile)
   * Defers to UserMapper.toPublicProfile to keep email private.
   */
  toPublicProfile: (user, stats = {}) => {
    if (!user) return null;

    return UserMapper.toPublicProfile(user, stats);
  },
};

module.exports = ProfileMapper;