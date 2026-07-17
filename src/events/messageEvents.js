const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Repositories, Queues, Sockets, and Constants
const ChatRepository = require("../repositories/chatRepository");
const GroupRepository = require("../repositories/groupRepository");
const { notificationQueue } = require("../queues/notificationQueue");

// Adjust the path based on how you named the export in emitters.js or socketHelpers.js
const socketHelpers = require("../socket/utils/socketHelpers"); 
const { EVENT_CONSTANTS, JOBS } = require("../constants");

/**
 * Registers all message-related event listeners to the global bus.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerMessageEvents = (eventBus) => {

  /**
   * Triggered when a new message is saved to the database.
   */
  eventBus.on(EVENT_CONSTANTS.MESSAGE.NEW, async (message) => {
    try {
      // 1. Safe Database Update (No dangerous dynamic model injection!)
      // Note: Make sure updateLastMessage is defined in your repositories
      if (message.targetModel === "Chat") {
        await ChatRepository.updateLastMessage(message.targetId, message._id);
      } else if (message.targetModel === "Group") {
        await GroupRepository.updateLastMessage(message.targetId, message._id);
      } else {
        logger.warn(`⚠️ Unknown target model for message: ${message.targetModel}`);
        return; // Exit early if the data is malformed
      }

      // 2. Real-time Socket.IO emission
      // Push the message directly to the chat/group room so active users see it instantly
      socketHelpers.emitToRoom(
        message.targetId.toString(), 
        EVENT_CONSTANTS.MESSAGE.NEW, 
        message
      );

      // 3. Background Push Notifications
      // Hand this off to BullMQ so the node thread doesn't freeze while figuring out who is offline
      await notificationQueue.add(JOBS.PUSH_DIRECT, {
        messageId: message._id,
        targetId: message.targetId,
        targetModel: message.targetModel,
        senderId: message.sender
      });

      logger.info(`✅ Message ${message._id} processed (Inbox updated, Sockets fired, Push queued)`);

    } catch (error) {
      logger.error(`❌ Error in MESSAGE.NEW event: ${error?.message || String(error)}`);
    }
  });

  // You can easily add more listeners here later (e.g., MESSAGE.DELIVERED, MESSAGE.READ)
};

// 🔥 Export the registration function instead of the bus itself
module.exports = registerMessageEvents;