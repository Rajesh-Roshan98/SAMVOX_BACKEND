const Notification = require("../models/Notification");

const NotificationRepository = {
  createNotification: async (data) => {
    return await Notification.create(data);
  },

  getUserNotifications: async (userId, limit = 20) => {
    return await Notification.find({ recipient: userId })
      .populate("sender", "firstName lastName avatar")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  },

  getUnreadCount: async (userId) => {
    return await Notification.countDocuments({ recipient: userId, isRead: false });
  },

  markMultipleAsRead: async (userId, notificationIds) => {
    return await Notification.updateMany(
      { _id: { $in: notificationIds }, recipient: userId },
      { isRead: true }
    );
  },

  markAllAsRead: async (userId) => {
    return await Notification.updateMany(
      { recipient: userId, isRead: false },
      { isRead: true }
    );
  }
};

module.exports = NotificationRepository;