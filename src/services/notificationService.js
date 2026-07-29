const NotificationRepository = require("../repositories/notificationRepository");
const NotificationMapper = require("../mappers/notificationMapper");

// 🔥 NEW: Imported your notification types for the Group Module
const { NOTIFICATION_TYPES, EVENT_CONSTANTS, STATUS_CODES } = require("../constants"); 

const eventBus = require("../events/eventBus");

const NotificationService = {
  getUserNotifications: async (userId) => {
    const notifications =
      await NotificationRepository.getUserNotifications(userId);
    return NotificationMapper.toNotificationListResponse(notifications);
  },

  getUnreadCount: async (userId) => {
    const count = await NotificationRepository.getUnreadCount(userId);
    return { unreadCount: count };
  },

  markAsRead: async (userId, notificationIds) => {
    if (!notificationIds || notificationIds.length === 0) {
      throw { statusCode: STATUS_CODES.BAD_REQUEST, message: "No notification IDs provided" };
    }

    await NotificationRepository.markMultipleAsRead(userId, notificationIds);
    return { success: true };
  },

  markAllAsRead: async (userId) => {
    await NotificationRepository.markAllAsRead(userId);
    return { success: true };
  },

  // ==========================================
  // 🔥 NEW: Enterprise Optimization (Solves N+1 Problem)
  // ==========================================
  
  /**
   * Gets unread notification counts for multiple users in a SINGLE query using aggregation.
   * Replaces the need to call Notification.countDocuments() inside a for-loop.
   */
  getUnreadCountsBatch: async (userIds) => {
    if (!userIds || userIds.length === 0) return {};
    
    // Delegates to the repository where the $match and $group aggregation will run
    const counts = await NotificationRepository.getUnreadCountsBatch(userIds);
    return counts;
  },

  // ==========================================
  // 🔥 NEW: Teacher's Group Notifications Strategy
  // ==========================================
  
  /**
   * Triggers an in-app database notification for group events.
   * Your `groupService.js` will call this when roles change, users are added/removed, etc.
   * 
   * @param {String} recipientId - The user receiving the notification
   * @param {String} senderId - The user who performed the action (Admin/Creator)
   * @param {String} groupId - The ID of the group
   * @param {String} type - From NOTIFICATION_TYPES (e.g., ADDED_TO_GROUP, GROUP_ROLE_UPDATED)
   * @param {String} message - The contextual message for the UI
   */
  triggerGroupNotification: async (recipientId, senderId, groupId, type, message) => {
    // Prevent sending a notification to oneself (e.g., if an admin promotes themselves, though unlikely)
    if (!recipientId || recipientId.toString() === senderId?.toString()) {
      return null;
    }

    const notificationData = {
      recipient: recipientId,
      sender: senderId,
      type: type,
      referenceId: groupId, 
      onModel: "Group", // Links to your polymorphic Group model
      message: message
    };

    // Assuming your NotificationRepository has a standard create method
    const notification = await NotificationRepository.createNotification(notificationData);
    if (notification) {
      eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.CREATE, notification);
    }
    
    return notification;
  },

  // ==========================================
  // 🔥 ADDED: Explicit Job Triggers for the Queue Worker
  // ==========================================

  // Internal helper to keep code DRY
  _createAndEmit: async (data) => {
    const notification = await NotificationRepository.createNotification(data);
    if (notification) {
      eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.CREATE, notification);
    }
    return notification;
  },

  // 🔥 OPTIMIZED: Concurrent execution for bulk chat creations
  notifyAddedToChat: async (targetUsers, senderId, chatId) => {
    const promises = targetUsers.map((userId) => {
      // Handles both populated arrays (userId.userId) and raw ID strings
      const actualUserId = userId.userId || userId; 
      if (actualUserId.toString() !== senderId.toString()) {
        return NotificationService._createAndEmit({
          recipient: actualUserId,
          sender: senderId,
          type: NOTIFICATION_TYPES.CHAT_CREATED || "chat_created",
          referenceId: chatId,
          onModel: "Chat",
          message: "started a new conversation with you."
        });
      }
      return null; // For the sender
    });

    const results = await Promise.all(promises);
    return results.filter(Boolean); // Clean out the null values
  },

  // 🔥 OPTIMIZED: Concurrent execution for bulk group additions
  notifyAddedToGroup: async (targetUsers, senderId, groupId) => {
    const promises = targetUsers.map((userId) => {
      const actualUserId = userId.user || userId; 
      if (actualUserId.toString() !== senderId.toString()) {
        return NotificationService._createAndEmit({
          recipient: actualUserId,
          sender: senderId,
          type: NOTIFICATION_TYPES.ADDED_TO_GROUP || "added_to_group",
          referenceId: groupId,
          onModel: "Group",
          message: "added you to a group."
        });
      }
      return null;
    });

    const results = await Promise.all(promises);
    return results.filter(Boolean); 
  },

  notifyRemovedFromGroup: async (targetUserId, senderId, groupId) => {
    return await NotificationService._createAndEmit({
      recipient: targetUserId,
      sender: senderId,
      type: NOTIFICATION_TYPES.REMOVED_FROM_GROUP || "removed_from_group",
      referenceId: groupId,
      onModel: "Group",
      message: "removed you from the group."
    });
  },

  // 🔥 OPTIMIZED: Concurrent execution for bulk mentions
  notifyMentionedInGroup: async (targetUsers, senderId, messageId, chatId) => {
    const promises = targetUsers.map((userId) => {
      if (userId.toString() !== senderId.toString()) {
        return NotificationService._createAndEmit({
          recipient: userId,
          sender: senderId,
          type: NOTIFICATION_TYPES.MENTIONED || "mentioned",
          referenceId: messageId, 
          onModel: "Message", 
          message: "mentioned you in a message."
        });
      }
      return null;
    });

    const results = await Promise.all(promises);
    return results.filter(Boolean); 
  },

  notifyOwnershipTransferred: async (targetUserId, senderId, groupId) => {
    return await NotificationService._createAndEmit({
      recipient: targetUserId,
      sender: senderId,
      type: NOTIFICATION_TYPES.GROUP_ROLE_UPDATED || "group_role_updated",
      referenceId: groupId,
      onModel: "Group",
      message: "made you the owner of the group."
    });
  }
};

module.exports = NotificationService;