const SessionRepository = require("../repositories/sessionRepository");

const SessionService = {
  getActiveDevices: async (userId) => {
    return await SessionRepository.getUserActiveSessions(userId);
  },

  revokeDeviceAccess: async (userId, targetToken) => {
    // Ensure the session actually belongs to the user requesting the revocation
    const session = await SessionRepository.findSessionByToken(targetToken);
    
    if (!session || session.user.toString() !== userId.toString()) {
      throw { statusCode: 404, message: "Session not found or unauthorized" };
    }

    await SessionRepository.revokeSession(targetToken);
    return true;
  },

  revokeAllOtherDevices: async (userId, currentDeviceToken) => {
    await SessionRepository.revokeAllUserSessions(userId);
    
    // Restore the current device's session so the user isn't kicked out of the device they are holding
    await SessionRepository.createSession({
      user: userId,
      token: currentDeviceToken,
      isValid: true,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    });
    
    return true;
  }
};

module.exports = SessionService;