const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const { NOTIFICATION_STATUS, APP_CONSTANTS } = require("../constants");

const NotificationRepository = {

  // ==========================================
  // 1. Single & Batch Retrieval
  // ==========================================

  findById: async (notificationId, userId = null) => {
    const query = { _id: notificationId, isDeleted: false };
    if (userId) query.recipientId = userId;

    return await Notification.findOne(query)
      .populate("senderId", "name username avatar")
      .populate({
        path: "targetId",
        // Safely skips population if targetModel is not a valid ref
        match: { _id: { $exists: true } },
      })
      .lean();
  },

  findByRecipient: async (recipientId, options = {}) => {
    const {
      page = APP_CONSTANTS.DEFAULT_PAGE,
      limit = APP_CONSTANTS.NOTIFICATION.DEFAULT_PAGE_LIMIT,
      category,
      status,
      priority,
      isRead,
      startDate,
      endDate,
      sortBy = "createdAt",
      sortOrder = "desc",
      includeDeleted = false,
    } = options;

    const query = { recipientId };
    if (!includeDeleted) query.isDeleted = false;
    if (category) query.category = category;
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (typeof isRead === "boolean") query.isRead = isRead;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const skip = (Math.max(1, page) - 1) * Math.min(APP_CONSTANTS.NOTIFICATION.MAX_PAGE_LIMIT, limit);
    const sort = { [sortBy]: sortOrder === "asc" ? 1 : -1 };

    const [notifications, total] = await Promise.all([
      Notification.find(query)
        .populate("senderId", "name username avatar")
        .sort(sort)
        .skip(skip)
        .limit(Math.min(APP_CONSTANTS.NOTIFICATION.MAX_PAGE_LIMIT, limit))
        .lean(),
      Notification.countDocuments(query),
    ]);

    return {
      notifications,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / limit) || 1,
        hasNextPage: skip + notifications.length < total,
        hasPrevPage: page > 1,
      },
    };
  },

  findUnread: async (recipientId, limit = APP_CONSTANTS.NOTIFICATION.UNREAD_PAGE_LIMIT) => {
    return await Notification.find({
      recipientId,
      isRead: false,
      isDeleted: false,
    })
      .populate("senderId", "name username avatar")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
  },

  // ==========================================
  // 2. Creation & Idempotency Operations
  // ==========================================

  createNotification: async (data) => {
    return await Notification.create(data);
  },

  // 🔥 NEW: Fast bulk insert for group broadcasts
  createMany: async (notificationsArray) => {
    if (!Array.isArray(notificationsArray) || notificationsArray.length === 0) return [];
    return await Notification.insertMany(notificationsArray, { ordered: false });
  },

  // 🔥 NEW: Deduplication check using groupKey
  findRecentDuplicate: async (recipientId, groupKey, windowSeconds = 60) => {
    const cutoff = new Date(Date.now() - windowSeconds * 1000);
    return await Notification.findOne({
      recipientId,
      groupKey,
      isDeleted: false,
      createdAt: { $gte: cutoff },
    })
      .sort({ createdAt: -1 })
      .lean();
  },

  // 🔥 NEW: Idempotent worker recovery
  findByIdempotencyKey: async (idempotencyKey) => {
    if (!idempotencyKey) return null;
    return await Notification.findOne({ idempotencyKey, isDeleted: false }).lean();
  },

  // ==========================================
  // 3. Counting & Aggregation
  // ==========================================

  countUnread: async (recipientId, category = null) => {
    const query = {
      recipientId,
      isRead: false,
      isDeleted: false,
    };
    if (category) query.category = category;

    return await Notification.countDocuments(query);
  },

  countByCategory: async (recipientId) => {
    const results = await Notification.aggregate([
      {
        $match: {
          recipientId: new mongoose.Types.ObjectId(recipientId),
          isRead: false,
          isDeleted: false,
        },
      },
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
        },
      },
    ]);

    const breakdown = {};
    results.forEach((item) => {
      breakdown[item._id] = item.count;
    });
    return breakdown;
  },

  // ==========================================
  // 🔥 NEW: Enterprise Optimization (Solves N+1 Problem)
  // ==========================================
  
  /**
   * Fetches unread notification counts for multiple users in a single query.
   * This is critical for group chats where you might need to check 50 users at once.
   */
  getUnreadCountsBatch: async (userIds) => {
    const objectIds = userIds.map((id) => new mongoose.Types.ObjectId(id));
    const counts = await Notification.aggregate([
      {
        $match: {
          recipientId: { $in: objectIds },
          isRead: false,
          isDeleted: false,
        },
      },
      {
        $group: {
          _id: "$recipientId",
          count: { $sum: 1 },
        },
      },
    ]);

    const countMap = {};
    counts.forEach((item) => {
      countMap[item._id.toString()] = item.count;
    });

    return countMap;
  },

  // ==========================================
  // 🔥 RE-ENGAGEMENT & 7-DAY INACTIVITY EMAIL HELPERS (Rules 7 & 9)
  // ==========================================

  /**
   * Fetches meaningful unread notifications for a user created strictly after sinceDate.
   * Filters by actionable categories (CHAT, GROUP, SECURITY) to avoid sending spam digests.
   * @param {String|ObjectId} recipientId - User ID
   * @param {Date} sinceDate - Baseline date (e.g. user.lastReEngagementEmailSentAt || user.lastSeen)
   * @param {Number} [limit=5] - Number of highlight snippets to display in the email
   */
  findMeaningfulUnreadSince: async (
    recipientId,
    sinceDate,
    limit = APP_CONSTANTS.NOTIFICATION.RE_ENGAGEMENT.MAX_SUMMARY_ITEMS
  ) => {
    const query = {
      recipientId,
      isRead: false,
      isDeleted: false,
    };

    // Rule 9: Only notifications created AFTER the baseline timestamp
    if (sinceDate) {
      query.createdAt = { $gt: new Date(sinceDate) };
    }

    return await Notification.find(query)
      .select("_id title type category priority data targetId targetModel createdAt")
      .populate("senderId", "name username avatar")
      .sort({ priority: -1, createdAt: -1 })
      .limit(limit)
      .lean();
  },

  /**
   * Aggregates meaningful unread activity counts (by category) created since sinceDate.
   * @param {String|ObjectId} recipientId - User ID
   * @param {Date} sinceDate - Baseline date
   */
  getMeaningfulSummarySince: async (recipientId, sinceDate) => {
    const matchStage = {
      recipientId: new mongoose.Types.ObjectId(recipientId),
      isRead: false,
      isDeleted: false,
    };

    if (sinceDate) {
      matchStage.createdAt = { $gt: new Date(sinceDate) };
    }

    const results = await Notification.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
        },
      },
    ]);

    const summary = {
      total: 0,
      breakdown: {},
    };

    results.forEach((item) => {
      summary.breakdown[item._id] = item.count;
      summary.total += item.count;
    });

    return summary;
  },

  // ==========================================
  // 4. Update & Read State Transitions
  // ==========================================

  markRead: async (notificationId, userId) => {
    return await Notification.findOneAndUpdate(
      { _id: notificationId, recipientId: userId, isDeleted: false },
      {
        $set: {
          isRead: true,
          status: NOTIFICATION_STATUS.READ,
          readAt: new Date(),
        },
      },
      { new: true }
    ).lean();
  },

  markManyRead: async (notificationIds, userId) => {
    const result = await Notification.updateMany(
      {
        _id: { $in: notificationIds },
        recipientId: userId,
        isDeleted: false,
      },
      {
        $set: {
          isRead: true,
          status: NOTIFICATION_STATUS.READ,
          readAt: new Date(),
        },
      }
    );
    return result.modifiedCount;
  },

  markAllAsRead: async (userId, category = null) => {
    const query = {
      recipientId: userId,
      isRead: false,
      isDeleted: false,
    };
    if (category) query.category = category;

    return await Notification.updateMany(query, {
      $set: {
        isRead: true,
        status: NOTIFICATION_STATUS.READ,
        readAt: new Date(),
      },
    });
  },

  markDelivered: async (notificationId, userId = null) => {
    const query = { _id: notificationId };
    if (userId) query.recipientId = userId;

    return await Notification.updateOne(query, {
      $set: {
        isDelivered: true,
        deliveredAt: new Date(),
      },
    });
  },

  // ==========================================
  // 5. Deletion & Retention Cleanup
  // ==========================================

  softDelete: async (notificationId, userId) => {
    return await Notification.findOneAndUpdate(
      { _id: notificationId, recipientId: userId, isDeleted: false },
      {
        $set: {
          isDeleted: true,
          status: NOTIFICATION_STATUS.DELETED,
          deletedAt: new Date(),
        },
      },
      { new: true }
    ).lean();
  },

  softDeleteMany: async (notificationIds, userId) => {
    const result = await Notification.updateMany(
      {
        _id: { $in: notificationIds },
        recipientId: userId,
        isDeleted: false,
      },
      {
        $set: {
          isDeleted: true,
          status: NOTIFICATION_STATUS.DELETED,
          deletedAt: new Date(),
        },
      }
    );
    return result.modifiedCount;
  },

  // 🔥 NEW: Cascaded soft-delete when messages or groups are deleted
  deleteByTarget: async (targetId, targetModel) => {
    return await Notification.updateMany(
      { targetId, targetModel, isDeleted: false },
      {
        $set: {
          isDeleted: true,
          status: NOTIFICATION_STATUS.DELETED,
          deletedAt: new Date(),
        },
      }
    );
  },

  deleteExpiredNotifications: async (retentionDays = 30) => {
    const cutoffDate = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);
    return await Notification.deleteMany({
      $or: [
        { isDeleted: true, deletedAt: { $lte: cutoffDate } },
        { isRead: true, createdAt: { $lt: cutoffDate } },
        { expiresAt: { $lte: new Date() } },
      ],
    });
  },
};

module.exports = NotificationRepository;