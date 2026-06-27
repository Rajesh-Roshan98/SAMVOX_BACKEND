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
};

module.exports = NotificationService;
