const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Repositories, Queues, Sockets, and Constants
const ChatRepository = require("../repositories/chatRepository");
const GroupRepository = require("../repositories/groupRepository");
const { notificationQueue } = require("../queues/notificationQueue");

// 🔥 NEW: Import the dedicated MessageEmitters we created in step 7!
const MessageEmitters = require("../socket/utils/messageEmitters"); 
const socketHelpers = require("../socket/utils/socketHelpers");

// Note: We removed SOCKET_EVENTS from here because messageEmitters.js handles it internally now!
const { EVENT_CONSTANTS, JOBS, APP_CONSTANTS, SOCKET_EVENTS } = require("../constants");

/**
 * Registers all message-related event listeners to the global bus.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerMessageEvents = (eventBus) => {

  /**
   * ==========================================
   * 🔥 Phase 1: Core Messaging (Existing Logic preserved)
   * ==========================================
   */
  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.NEW, async (message) => {
    try {
      const senderId = message.sender?._id || message.sender;
      const timestamp = message.createdAt || Date.now();

      // 1. Safe Database Update (No dangerous dynamic model injection!)
      if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.CHAT) {
        await ChatRepository.updateLastMessage(message.targetId, message._id, senderId, timestamp);
      } else if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.GROUP) {
        await GroupRepository.updateLastMessage(message.targetId, message._id, timestamp);
      } else {
        logger.warn(`⚠️ Unknown target model for message: ${message.targetModel}`);
        return; // Exit early if the data is malformed
      }

      // 2. Real-time Socket.IO emission via our new Emitters file!
      MessageEmitters.emitNewMessage(message.targetId, message);

      // 2b. Also emit to direct-chat recipient's personal room so inbox/unread badges update
      // even when they are viewing a different chat or sitting on the /chat list.
      if (message.targetModel === APP_CONSTANTS.TARGET_MODELS.CHAT) {
        const chat = await ChatRepository.findChatById(message.targetId);
        if (chat?.participants) {
          chat.participants.forEach((p) => {
            const pId = (p.userId?._id || p.userId || p)?.toString();
            if (pId && pId !== senderId?.toString()) {
              socketHelpers.emitToUser(pId, SOCKET_EVENTS.MESSAGE_RECEIVED, message);
            }
          });
        }
      }

      // 3. Background Push Notifications
      // Hand this off to BullMQ so the node thread doesn't freeze
      await notificationQueue.add(JOBS.PUSH_DIRECT, {
        messageId: message._id,
        targetId: message.targetId,
        targetModel: message.targetModel,
        senderId: senderId
      });

      logger.info(`✅ Message ${message._id} processed (Inbox updated, Sockets fired, Push queued)`);

    } catch (error) {
      logger.error(`❌ Error in MESSAGE.NEW event: ${error?.message || String(error)}`);
    }
  });

  /**
   * ==========================================
   * 🔥 Phase 1: Status Tracking & Soft Deletes
   * ==========================================
   */
  
  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.DELIVERED, (payload) => {
    // payload expects: { messageId, targetId, userId }
    MessageEmitters.emitMessageDelivered(payload.targetId, payload);
  });

  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.READ, (payload) => {
    // payload expects: { messageId, targetId, userId, seenAt }
    MessageEmitters.emitMessageSeen(payload.targetId, payload);
  });

  // 🔥 NEW: Added to support the new markSeen controller logic cleanly
  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.SEEN, (payload) => {
    // payload expects: { messageId, targetId, userId, seenAt }
    MessageEmitters.emitMessageSeen(payload.targetId, payload);
  });

  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.DELETED, (payload) => {
    // payload expects: { messageId, targetId, deletedForEveryone }
    MessageEmitters.emitMessageDeleted(payload.targetId, payload);
  });

  // 🔥 UPDATED: Now uses the official EVENT_CONSTANTS.MESSAGE.EDITED
  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.EDITED, (payload) => {
    // payload expects: { messageId, targetId, content, editedAt }
    MessageEmitters.emitMessageEdited(payload.targetId, payload);
  });

  /**
   * ==========================================
   * 🔥 Phase 2: Rich Media & Interactions
   * ==========================================
   */

  // 🔥 UPDATED: Now uses the official EVENT_CONSTANTS.MESSAGE.REACTION
  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.REACTION, (payload) => {
    // payload expects: { messageId, targetId, userId, emoji }
    MessageEmitters.emitMessageReaction(payload.targetId, payload);
  });

  // 🔥 NEW: Emits the reaction removal to the frontend
  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.REACTION_REMOVED, (payload) => {
    // payload expects: { messageId, targetId, userId, emoji }
    MessageEmitters.emitMessageReactionRemoved(payload.targetId, payload);
  });

  // 🔥 NEW: Emits the starring action to sync across user devices
  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.STARRED, (payload) => {
    // payload expects: { messageId, targetId, userId, starred }
    MessageEmitters.emitMessageStarred(payload.targetId, payload);
  });

  // 🔥 UPDATED: Now uses the official EVENT_CONSTANTS.MESSAGE.MENTION
  eventBus.onUnique(EVENT_CONSTANTS.MESSAGE.MENTION, async (payload) => {
    try {
      // Phase 2: Pushing explicit notifications when someone is @mentioned
      await notificationQueue.add(JOBS.PUSH_MENTION || "push_mention", payload);
      logger.info(`🔔 Mention notification queued for chat: ${payload.targetId}`);
    } catch (error) {
      logger.error(`❌ Error queueing mention notification: ${error.message}`);
    }
  });

};

module.exports = registerMessageEvents;