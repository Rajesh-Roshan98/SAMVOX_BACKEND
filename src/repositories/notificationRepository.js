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
  },

  // ==========================================
  // 🔥 NEW: Enterprise Optimization (Solves N+1 Problem)
  // ==========================================
  
  /**
   * Fetches unread notification counts for multiple users in a single query.
   * This is critical for group chats where you might need to check 50 users at once.
   */
  getUnreadCountsBatch: async (userIds) => {
    // 1. Run the aggregation pipeline
    const counts = await Notification.aggregate([
      {
        $match: {
          recipient: { $in: userIds },
          isRead: false
        }
      },
      {
        $group: {
          _id: "$recipient", // Group by the recipient ID
          count: { $sum: 1 } // Count how many unread notifications they have
        }
      }
    ]);

    // 2. Format it nicely into an object like { "userId1": 5, "userId2": 0 } 
    // so the service can easily read it.
    const countMap = {};
    counts.forEach(item => {
      countMap[item._id.toString()] = item.count;
    });
    
    return countMap;
  }
};

module.exports = NotificationRepository;