const UserMapper = require("./userMapper");

const ProfileMapper = {
  // ==========================================
  // Private Profile (What the logged-in user sees)
  // ==========================================
  toPrivateProfile: (user) => {
    if (!user) return null;

    return {
      // Inherit public fields
      ...UserMapper.toUserResponse(user),
      
      // Add private fields
      email: user.email,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
      createdAt: user.createdAt,
      
      // Inject settings safely if they exist in the user object
      settings: user.settings ? {
        theme: user.settings.theme,
        notifications: user.settings.notifications,
        privacy: user.settings.privacy,
      } : null,
    };
  },

  // ==========================================
  // Public Profile (What other users see)
  // ==========================================
  toPublicProfile: (user) => {
    if (!user) return null;
    
    // Defers strictly to UserMapper to guarantee no private fields leak
    return UserMapper.toUserResponse(user);
  }
};

module.exports = ProfileMapper;