const Session = require("../models/Session");

const SessionRepository = {
  createSession: async (sessionData) => {
    return await Session.create(sessionData);
  },

  findSessionByToken: async (token) => {
    return await Session.findOne({ token, isValid: true }).lean();
  },

  revokeSession: async (token) => {
    return await Session.findOneAndUpdate({ token }, { isValid: false }, { new: true });
  },

  revokeAllUserSessions: async (userId) => {
    return await Session.updateMany({ user: userId }, { isValid: false });
  },

  getUserActiveSessions: async (userId) => {
    return await Session.find({ user: userId, isValid: true })
      .select("-token") // Hide the actual token string from the frontend for security
      .sort({ createdAt: -1 })
      .lean();
  }
};

module.exports = SessionRepository;