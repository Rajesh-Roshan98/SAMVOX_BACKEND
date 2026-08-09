const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Queues, Emitters, and Constants
const { notificationQueue } = require("../queues/notificationQueue");
// 🔥 NEW: Imported MessageEmitters to handle the consolidated Chat socket logic
const MessageEmitters = require("../socket/utils/messageEmitters"); 
const { EVENT_CONSTANTS, JOBS, APP_CONSTANTS } = require("../constants");

/**
 * Registers all chat-related event listeners to the global bus.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerChatEvents = (eventBus) => {

  /**
   * ==========================================
   * 🔥 Phase 1: Core Chat Operations
   * ==========================================
   */
  
  eventBus.onUnique(EVENT_CONSTANTS.CHAT.CREATED, async (payload) => {
    try {
      // payload expects: { chatId, chatData, creatorId }
      
      // 1. Real-time Socket.IO emission via consolidated MessageEmitters
      MessageEmitters.emitChatCreated(payload.chatId, payload);

      // 2. Background Push Notifications (Handed off to BullMQ)
      // We only notify for Direct Chats here, because Group creation has its own invite logic.
      if (payload.chatData && payload.chatData.chatType === APP_CONSTANTS.CHAT.TYPES.DIRECT) {
        await notificationQueue.add(JOBS.PUSH_CHAT_CREATED || "push_chat_created", {
          chatId: payload.chatId,
          targetUsers: payload.chatData.participants,
          senderId: payload.creatorId
        });
      }

      logger.info(`✅ Chat ${payload.chatId} creation processed (Sockets fired, Push queued)`);
    } catch (error) {
      logger.error(`❌ Error in CHAT.CREATED event: ${error?.message || String(error)}`);
    }
  });

  eventBus.onUnique(EVENT_CONSTANTS.CHAT.UPDATED, (payload) => {
    // payload expects: { chatId, updateData, updatedBy }
    MessageEmitters.emitChatUpdated(payload.chatId, payload);
  });

  /**
   * ==========================================
   * 🔥 Phase 2: User Preferences & State (UI Flags)
   * ==========================================
   */
  
  eventBus.onUnique(EVENT_CONSTANTS.CHAT.ARCHIVED, (payload) => {
    // payload expects: { chatId, userId, isArchived }
    MessageEmitters.emitChatArchived(payload.chatId, payload);
  });

  eventBus.onUnique(EVENT_CONSTANTS.CHAT.MUTED, (payload) => {
    // payload expects: { chatId, userId, isMuted }
    MessageEmitters.emitChatMuted(payload.chatId, payload);
  });

  eventBus.onUnique(EVENT_CONSTANTS.CHAT.PINNED, (payload) => {
    // payload expects: { chatId, userId, isPinned }
    MessageEmitters.emitChatPinned(payload.chatId, payload);
  });

  /**
   * ==========================================
   * 🔥 Phase 3: Deletion & History Management
   * ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.CHAT.DELETED, (payload) => {
    // payload expects: { chatId, userId, isDeleted }
    MessageEmitters.emitChatDeleted(payload.chatId, payload);
  });

  // 🔥 NEW: Added listener for restored chats
  eventBus.onUnique(EVENT_CONSTANTS.CHAT.RESTORED, (payload) => {
    // payload expects: { chatId, userId }
    MessageEmitters.emitChatRestored(payload.chatId, payload);
  });

  eventBus.onUnique(EVENT_CONSTANTS.CHAT.CLEARED, (payload) => {
    // payload expects: { chatId, userId, clearedAt }
    MessageEmitters.emitChatCleared(payload.chatId, payload);
  });

};

module.exports = registerChatEvents;