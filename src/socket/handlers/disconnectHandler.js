const SocketRegistry = require("../socketRegistry");
const onlineStatusHandler = require("./onlineStatusHandler");
const UserService = require("../../services/userService");
const logger = require("../../config/loggerConfig");
const CacheService = require("../../services/cacheService"); // 🔥 IMPORT CACHE SERVICE

const disconnectHandler = {
  handleDisconnect: async (io, socket) => {
    const userId = socket.user.userId;

    // Remove this specific device from the registry
    const isCompletelyOffline = SocketRegistry.removeSocket(userId, socket.id);

    // If the user closed their LAST active connection, they are officially offline
    if (isCompletelyOffline) {
      try {
        // ==========================================
        // 🔥 NEW: RATE LIMIT DB UPDATES
        // ==========================================
        const isAllowed = await CacheService.checkSocketConnectionLimit(userId);
        
        if (isAllowed) {
          await UserService.updateProfile(userId, { 
            status: "offline", 
            lastSeen: new Date() 
          });
          onlineStatusHandler.broadcastOffline(io, userId);
          logger.info(`💤 User completely offline: ${userId}`);
        } else {
          logger.warn(`🛑 Disconnect toggle spam blocked for user: ${userId}`);
        }
      } catch (error) {
        logger.error(`Error updating disconnect status for ${userId}: ${error.message}`);
      }
    }
  }
};

module.exports = disconnectHandler;