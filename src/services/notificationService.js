const NotificationRepository = require("../repositories/notificationRepository");
const NotificationMapper = require("../mappers/notificationMapper");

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
  }
};

module.exports = NotificationService;