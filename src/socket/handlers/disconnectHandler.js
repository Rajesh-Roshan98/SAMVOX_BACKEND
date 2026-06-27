const SocketRegistry = require("../socketRegistry");
const onlineStatusHandler = require("./onlineStatusHandler");
const UserService = require("../../services/userService");
const logger = require("../../config/loggerConfig");

const disconnectHandler = {
  handleDisconnect: async (io, socket) => {
    const userId = socket.user.userId;

    // Remove this specific device from the registry
    const isCompletelyOffline = SocketRegistry.removeSocket(userId, socket.id);

    // If the user closed their LAST active connection, they are officially offline
    if (isCompletelyOffline) {
      try {
        await UserService.updateProfile(userId, { 
          status: "offline", 
          lastSeen: new Date() 
        });
        onlineStatusHandler.broadcastOffline(io, userId);
        logger.info(`💤 User completely offline: ${userId}`);
      } catch (error) {
        logger.error(`Error updating disconnect status for ${userId}: ${error.message}`);
      }
    }
  }
};

module.exports = disconnectHandler;