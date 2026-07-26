const NotificationRepository = require("../repositories/notificationRepository");
const NotificationMapper = require("../mappers/notificationMapper");

// 🔥 NEW: Imported your notification types for the Group Module
const { NOTIFICATION_TYPES, EVENT_CONSTANTS } = require("../constants"); 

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
      throw { statusCode: 400, message: "No notification IDs provided" };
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
  }
};

module.exports = NotificationService;