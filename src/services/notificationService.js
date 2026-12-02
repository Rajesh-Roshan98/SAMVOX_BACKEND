const NotificationRepository = require("../repositories/notificationRepository");
const UserRepository = require("../repositories/userRepository");
const NotificationMapper = require("../mappers/notificationMapper");
const NotificationDTO = require("../dto/notification.dto");
const CacheService = require("./cacheService");
const eventBus = require("../events/eventBus");
const Settings = require("../models/Settings"); // Used for Rule 6 preference evaluation
const ApiError = require("../utils/ApiError");
const {
  NOTIFICATION_TYPES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
  NOTIFICATION_STATUS,
  EVENT_CONSTANTS,
  STATUS_CODES,
  ERROR_CODES,
  API_MESSAGES,
  APP_CONSTANTS,
} = require("../constants");
const logger = require("../config/loggerConfig");

const NotificationService = {
  // ==========================================
  // 1. Data Retrieval & Counting
  // ==========================================

  getNotificationById: async (notificationId, userId) => {
    const notification = await NotificationRepository.findById(notificationId, userId);
    if (!notification) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOTIFICATION_NOT_FOUND, [], ERROR_CODES.NTF_001);
    }
    return NotificationMapper.toNotificationResponse(notification);
  },

  getNotifications: async (userId, queryOptions = {}) => {
    const {
      page = APP_CONSTANTS.DEFAULT_PAGE,
      limit = APP_CONSTANTS.NOTIFICATION.DEFAULT_PAGE_LIMIT,
      category = "all",
      isRead,
      status,
      priority,
    } = queryOptions;

    const filterKey = `${category}:${isRead ?? "any"}:${status || "any"}:${priority || "any"}`;

    // 1. Try Redis Cache first
    const cachedData = await CacheService.getNotificationListCache(userId, page, limit, filterKey);
    if (cachedData) {
      return cachedData;
    }

    // 2. Fetch from Database
    const result = await NotificationRepository.findByRecipient(userId, queryOptions);
    const mappedResponse = NotificationMapper.toNotificationListResponse(
      result.notifications,
      result.pagination
    );

    // 3. Cache response in Redis (5 min TTL)
    await CacheService.setNotificationListCache(userId, page, limit, filterKey, mappedResponse);

    return mappedResponse;
  },

  getUnreadCount: async (userId, category = null) => {
    const cacheCategoryKey = category || "all";

    // 1. Try Cache
    const cachedCount = await CacheService.getUnreadNotificationCountCache(userId, cacheCategoryKey);
    if (cachedCount !== null && cachedCount !== undefined) {
      return NotificationMapper.toUnreadCountResponse(cachedCount);
    }

    // 2. Fetch from Database (Total + Breakdown)
    const [totalUnread, breakdown] = await Promise.all([
      NotificationRepository.countUnread(userId, category),
      category ? null : NotificationRepository.countByCategory(userId),
    ]);

    // 3. Cache in Redis
    await CacheService.setUnreadNotificationCountCache(userId, totalUnread, cacheCategoryKey);

    return NotificationMapper.toUnreadCountResponse(totalUnread, breakdown || {});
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
  // 2. Read State Transitions
  // ==========================================

  markAsRead: async (notificationId, userId) => {
    const notification = await NotificationRepository.findById(notificationId, userId);
    if (!notification) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOTIFICATION_NOT_FOUND, [], ERROR_CODES.NTF_001);
    }

    // 🔥 Guard against redundant read requests using error code NTF_002
    if (notification.isRead) {
      throw new ApiError(
        STATUS_CODES.BAD_REQUEST,
        API_MESSAGES.NOTIFICATION_ALREADY_READ || "Notification is already marked as read.",
        [],
        ERROR_CODES.NTF_002
      );
    }

    const updated = await NotificationRepository.markRead(notificationId, userId);

    // Invalidate Redis caches
    await CacheService.invalidateUnreadNotificationCountCache(userId);
    await CacheService.invalidateNotificationListCache(userId);

    const unreadCount = await NotificationRepository.countUnread(userId);

    eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.READ, {
      notificationId,
      userId,
      unreadCount,
    });

    return NotificationMapper.toNotificationResponse(updated);
  },

  markManyAsRead: async (notificationIds, userId, category = null) => {
    if (!Array.isArray(notificationIds) || notificationIds.length === 0) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.NO_NOTIFICATIONS_SELECTED, [], ERROR_CODES.NTF_006);
    }

    const modifiedCount = await NotificationRepository.markManyRead(notificationIds, userId);

    await CacheService.invalidateUnreadNotificationCountCache(userId);
    await CacheService.invalidateNotificationListCache(userId);

    const unreadCount = await NotificationRepository.countUnread(userId);

    eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.READ_MANY, {
      notificationIds,
      userId,
      unreadCount,
      category,
    });

    return { success: true, count: modifiedCount };
  },

  markAllAsRead: async (userId, category = null) => {
    await NotificationRepository.markAllAsRead(userId, category);

    await CacheService.invalidateUnreadNotificationCountCache(userId);
    await CacheService.invalidateNotificationListCache(userId);

    const unreadCount = await NotificationRepository.countUnread(userId);

    eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.ALL_READ, {
      userId,
      category,
      unreadCount,
    });

    return { success: true };
  },

  // ==========================================
  // 3. Deletion & Delivery Tracking
  // ==========================================

  deleteNotification: async (notificationId, userId) => {
    const notification = await NotificationRepository.findById(notificationId, userId);
    if (!notification) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.NOTIFICATION_NOT_FOUND, [], ERROR_CODES.NTF_001);
    }

    await NotificationRepository.softDelete(notificationId, userId);

    await CacheService.invalidateUnreadNotificationCountCache(userId);
    await CacheService.invalidateNotificationListCache(userId);

    const unreadCount = await NotificationRepository.countUnread(userId);

    eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.DELETED, {
      notificationId,
      userId,
      unreadCount,
    });

    return { success: true };
  },

  deleteExpiredNotifications: async (retentionDays = 30) => {
    return await NotificationRepository.deleteExpiredNotifications(retentionDays);
  },

  deleteManyNotifications: async (notificationIds, userId) => {
    if (!Array.isArray(notificationIds) || notificationIds.length === 0) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.NO_NOTIFICATIONS_SELECTED, [], ERROR_CODES.NTF_006);
    }

    const modifiedCount = await NotificationRepository.softDeleteMany(notificationIds, userId);

    await CacheService.invalidateUnreadNotificationCountCache(userId);
    await CacheService.invalidateNotificationListCache(userId);

    const unreadCount = await NotificationRepository.countUnread(userId);

    eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.DELETED_MANY, {
      notificationIds,
      userId,
      unreadCount,
    });

    return { success: true, count: modifiedCount };
  },

  markDelivered: async (notificationId, userId) => {
    await NotificationRepository.markDelivered(notificationId, userId);
    eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.DELIVERED, {
      notificationId,
      userId,
      deliveredAt: new Date(),
    });
    return { success: true };
  },

  // ==========================================
  // 4. Creation Engine (Preference & Anti-Spam Protected)
  // ==========================================

  /**
   * Helper: Checks user notification preferences and deduplication throttle.
   * Enforces Teacher's Strategy Rule 6, Rule 7, and Rule 8.
   */
  shouldDeliverNotification: async (recipientId, category, priority, groupKey = null, type = null, channels = []) => {
    try {
      // 1. 🔒 Critical security alerts unconditionally bypass all mute settings (Rule 7)
      if (
        priority === NOTIFICATION_PRIORITIES.CRITICAL ||
        category === NOTIFICATION_CATEGORIES.SECURITY
      ) {
        return true;
      }

      // 2. Anti-Spam / Deduplication check via Redis throttle lock (Rule 8)
      if (groupKey) {
        const canSend = await CacheService.setNotificationDebounceLock(recipientId, groupKey);
        if (!canSend) {
          logger.info(`🔇 [Deduplication] Throttled duplicate notification burst for user: ${recipientId}, groupKey: ${groupKey}`);
          return false;
        }
      }

      // 3. Check User Settings from Cache / DB (Rule 6)
      let userSettings = await CacheService.getUserSettingsCache(recipientId);
      if (!userSettings) {
        userSettings = await Settings.findOne({ userId: recipientId }).lean();
        if (userSettings) {
          await CacheService.setUserSettingsCache(recipientId, userSettings);
        }
      }

      const notifPrefs = userSettings?.notifications;
      if (!notifPrefs) return true; // Default fallback to deliver

      if (category === NOTIFICATION_CATEGORIES.CHAT && notifPrefs.messageNotifications === false) return false;
      if (category === NOTIFICATION_CATEGORIES.GROUP && notifPrefs.groupNotifications === false) return false;
      if (category === NOTIFICATION_CATEGORIES.SECURITY && notifPrefs.securityAlerts === false) return false;
      if (type === NOTIFICATION_TYPES.USER_MENTIONED && notifPrefs.mentionNotifications === false) return false;
      if (channels?.includes("push") && notifPrefs.pushNotifications === false) return false;
      if (channels?.includes("email") && notifPrefs.emailNotifications === false) return false;

      return true;
    } catch (error) {
      logger.error(`⚠️ Error evaluating notification preferences: ${error.message}`);
      return true; // Fail-open to avoid losing critical alerts
    }
  },

  createNotification: async (payload) => {
    const formattedData = NotificationDTO.toCreatePayload(payload);

    if (!formattedData.recipientId) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, API_MESSAGES.VALIDATION_ERROR, [], ERROR_CODES.NTF_007);
    }

    // Evaluate preference and deduplication
    const shouldDeliver = await NotificationService.shouldDeliverNotification(
      formattedData.recipientId,
      formattedData.category,
      formattedData.priority,
      formattedData.groupKey,
      formattedData.type,
      formattedData.channels
    );

    if (!shouldDeliver) {
      return null;
    }

    // Database write
    const notification = await NotificationRepository.createNotification(formattedData);

    // Invalidate Redis caches
    await CacheService.invalidateUnreadNotificationCountCache(formattedData.recipientId);
    await CacheService.invalidateNotificationListCache(formattedData.recipientId);

    // Calculate updated badge count and emit to EventBus
    const unreadCount = await NotificationRepository.countUnread(formattedData.recipientId);
    const mappedResponse = NotificationMapper.toNotificationResponse(notification);

    eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.CREATED, {
      notification: mappedResponse,
      recipientId: formattedData.recipientId,
      unreadCount,
    });

    return mappedResponse;
  },

  // ==========================================
  // 5. System, Security & Login Triggers (Teacher Spec Section 8)
  // ==========================================

  sendSecurityAlert: async (userId, title, body, metadata = {}) => {
    return await NotificationService.createNotification({
      recipientId: userId,
      type: NOTIFICATION_TYPES.SECURITY_ALERT,
      category: NOTIFICATION_CATEGORIES.SECURITY,
      priority: NOTIFICATION_PRIORITIES.CRITICAL,
      title: title || "Security Alert",
      body,
      targetId: userId,
      targetModel: APP_CONSTANTS.TARGET_MODELS.USER,
      channels: [
        APP_CONSTANTS.NOTIFICATION.CHANNELS.IN_APP,
        APP_CONSTANTS.NOTIFICATION.CHANNELS.EMAIL,
        APP_CONSTANTS.NOTIFICATION.CHANNELS.PUSH,
      ],
      data: metadata,
    });
  },

  sendLoginAlert: async (userId, deviceName, ipAddress, location) => {
    return await NotificationService.createNotification({
      recipientId: userId,
      type: NOTIFICATION_TYPES.NEW_DEVICE_LOGIN,
      category: NOTIFICATION_CATEGORIES.SECURITY,
      priority: NOTIFICATION_PRIORITIES.CRITICAL,
      title: "New Device Login Detected",
      body: `Your account was accessed from ${deviceName || "an unrecognized device"} (${location || ipAddress || "Unknown location"}).`,
      targetId: userId,
      targetModel: APP_CONSTANTS.TARGET_MODELS.USER,
      channels: [
        APP_CONSTANTS.NOTIFICATION.CHANNELS.IN_APP,
        APP_CONSTANTS.NOTIFICATION.CHANNELS.PUSH,
        APP_CONSTANTS.NOTIFICATION.CHANNELS.EMAIL,
      ],
      data: { deviceName, ipAddress, location },
    });
  },

  // ==========================================
  // 6. Cross-Module Domain Triggers (Group & Chat)
  // ==========================================

  triggerGroupNotification: async (recipientId, senderId, groupId, type, message, title = "Group Update") => {
    if (!recipientId || recipientId.toString() === senderId?.toString()) return null;

    return await NotificationService.createNotification({
      recipientId,
      senderId,
      type,
      category: NOTIFICATION_CATEGORIES.GROUP,
      priority: NOTIFICATION_PRIORITIES.HIGH,
      title,
      body: message,
      targetId: groupId,
      targetModel: APP_CONSTANTS.TARGET_MODELS.GROUP,
      groupKey: `group_${groupId}`,
      data: { groupId },
    });
  },

  notifyAddedToChat: async (targetUsers, senderId, chatId) => {
    const promises = targetUsers.map((userObj) => {
      const actualUserId = userObj.userId || userObj.user || userObj;
      if (actualUserId.toString() === senderId?.toString()) return null;

      return NotificationService.createNotification({
        recipientId: actualUserId,
        senderId,
        type: NOTIFICATION_TYPES.CHAT_CREATED,
        category: NOTIFICATION_CATEGORIES.CHAT,
        priority: NOTIFICATION_PRIORITIES.NORMAL,
        title: "New Conversation",
        body: "started a new conversation with you.",
        targetId: chatId,
        targetModel: APP_CONSTANTS.TARGET_MODELS.CHAT,
        groupKey: `chat_${chatId}`,
        data: { chatId },
      });
    });

    const results = await Promise.all(promises);
    return results.filter(Boolean);
  },

  notifyAddedToGroup: async (targetUsers, senderId, groupId) => {
    const promises = targetUsers.map((userObj) => {
      const actualUserId = userObj.user || userObj.userId || userObj;
      if (actualUserId.toString() === senderId?.toString()) return null;

      return NotificationService.createNotification({
        recipientId: actualUserId,
        senderId,
        type: NOTIFICATION_TYPES.ADDED_TO_GROUP,
        category: NOTIFICATION_CATEGORIES.GROUP,
        priority: NOTIFICATION_PRIORITIES.NORMAL,
        title: "Group Invitation",
        body: "added you to a group.",
        targetId: groupId,
        targetModel: APP_CONSTANTS.TARGET_MODELS.GROUP,
        groupKey: `group_${groupId}`,
        data: { groupId },
      });
    });

    const results = await Promise.all(promises);
    return results.filter(Boolean);
  },

  notifyRemovedFromGroup: async (targetUserId, senderId, groupId) => {
    return await NotificationService.createNotification({
      recipientId: targetUserId,
      senderId,
      type: NOTIFICATION_TYPES.REMOVED_FROM_GROUP,
      category: NOTIFICATION_CATEGORIES.GROUP,
      priority: NOTIFICATION_PRIORITIES.HIGH,
      title: "Group Update",
      body: "removed you from the group.",
      targetId: groupId,
      targetModel: APP_CONSTANTS.TARGET_MODELS.GROUP,
      groupKey: `group_${groupId}`,
      data: { groupId },
    });
  },

  notifyMentionedInGroup: async (targetUsers, senderId, messageId, chatId) => {
    const promises = targetUsers.map((userId) => {
      const actualUserId = userId.user || userId.userId || userId;
      if (actualUserId.toString() === senderId?.toString()) return null;

      return NotificationService.createNotification({
        recipientId: actualUserId,
        senderId,
        type: NOTIFICATION_TYPES.USER_MENTIONED,
        category: NOTIFICATION_CATEGORIES.CHAT,
        priority: NOTIFICATION_PRIORITIES.HIGH,
        title: "New Mention",
        body: "mentioned you in a message.",
        targetId: chatId,
        targetModel: APP_CONSTANTS.TARGET_MODELS.CHAT,
        data: { messageId, chatId },
      });
    });

    const results = await Promise.all(promises);
    return results.filter(Boolean);
  },

  notifyOwnershipTransferred: async (targetUserId, senderId, groupId) => {
    return await NotificationService.createNotification({
      recipientId: targetUserId,
      senderId,
      type: NOTIFICATION_TYPES.GROUP_OWNERSHIP_TRANSFERRED,
      category: NOTIFICATION_CATEGORIES.GROUP,
      priority: NOTIFICATION_PRIORITIES.CRITICAL,
      title: "Group Ownership",
      body: "transferred group ownership to you.",
      targetId: groupId,
      targetModel: APP_CONSTANTS.TARGET_MODELS.GROUP,
      data: { groupId },
    });
  },

  // ==========================================
  // 🔥 7. 7-Day Inactivity Digest Engine (Rules 1 - 11)
  // ==========================================

  /**
   * Evaluates all 11 business rules for inactive users, gathers unread activity metadata,
   * updates state tracking in UserRepository, and emits the digest event to EventBus.
   * Called by notificationJob.js during daily sweeps.
   */
  processWeeklyReEngagementDigests: async () => {
    const config = APP_CONSTANTS.NOTIFICATION?.RE_ENGAGEMENT || {
      INACTIVITY_DAYS: 7,
      COOLDOWN_DAYS: 7,
      MAX_EMAILS_PER_MONTH: 4,
      MAX_SUMMARY_ITEMS: 5,
    };

    const inactivityMs = config.INACTIVITY_DAYS * 24 * 60 * 60 * 1000;
    const cooldownMs = config.COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
    const inactivityCutoff = new Date(Date.now() - inactivityMs);
    const now = new Date();

    logger.info("⏳ [Inactivity Digest Engine] Starting candidate scan...");

    // 1. Fetch eligible candidates from UserRepository (Rules 1, 4, 5)
    const candidates = await UserRepository.findInactiveCandidates(
      inactivityCutoff,
      APP_CONSTANTS.NOTIFICATION.RE_ENGAGEMENT.CANDIDATE_BATCH_LIMIT
    );
    if (!candidates || candidates.length === 0) {
      logger.info("ℹ️ [Inactivity Digest Engine] No eligible inactive candidates found.");
      return { processed: 0, sent: 0 };
    }

    let sentCount = 0;

    for (const user of candidates) {
      try {
        const userId = user._id.toString();

        // Rule 10: If user logged in after the last email, reset the re-engagement cycle
        if (
          user.lastSeen &&
          user.lastReEngagementEmailSentAt &&
          user.lastSeen > user.lastReEngagementEmailSentAt
        ) {
          await UserRepository.resetReEngagementCycle(userId);
          user.reEngagementEmailCount = 0;
        }

        // Rule 11: 30-Day Rolling Window Reset
        if (user.reEngagementCountResetAt && now >= user.reEngagementCountResetAt) {
          await UserRepository.resetReEngagementCycle(userId);
          user.reEngagementEmailCount = 0;
        }

        // Rule 11: Rate Limit - Max 4 emails per cycle
        if ((user.reEngagementEmailCount || 0) >= config.MAX_EMAILS_PER_MONTH) {
          continue;
        }

        // Rule 8: 7-Day Cooldown since previous email
        if (user.lastReEngagementEmailSentAt) {
          const elapsed = now.getTime() - new Date(user.lastReEngagementEmailSentAt).getTime();
          if (elapsed < cooldownMs) {
            continue;
          }
        }

        // Rule 6: Check user notification preferences from Cache / DB
        let userSettings = await CacheService.getUserSettingsCache(userId);
        if (!userSettings) {
          userSettings = await Settings.findOne({ userId }).lean();
          if (userSettings) {
            await CacheService.setUserSettingsCache(userId, userSettings);
          }
        }

        const notifPrefs = userSettings?.notifications;
        if (notifPrefs?.emailNotifications === false || notifPrefs?.reEngagementEmails === false) {
          continue;
        }

        // Rules 7 & 9: Query meaningful unread metadata created strictly after baseline
        const baselineDate = user.lastReEngagementEmailSentAt || user.lastSeen;
        const [meaningfulNotifications, summary] = await Promise.all([
          NotificationRepository.findMeaningfulUnreadSince(
            user._id,
            baselineDate,
            config.MAX_SUMMARY_ITEMS
          ),
          NotificationRepository.getMeaningfulSummarySince(user._id, baselineDate),
        ]);

        // If no new meaningful activity occurred, skip user
        if (!meaningfulNotifications || meaningfulNotifications.length === 0 || summary.total === 0) {
          continue;
        }

        // 2. Emit event to EventBus (Caught by notificationEvents.js -> emailQueue)
        eventBus.emit(EVENT_CONSTANTS.NOTIFICATION.DIGEST_GENERATED, {
          email: user.email,
          name: user.name || user.username,
          userId: user._id,
          missedCount: summary.total,
          breakdown: summary.breakdown,
          highlights: meaningfulNotifications.map((n) => ({
            title: n.title,
            category: n.category,
            type: n.type,
            data: n.data || {},
            createdAt: n.createdAt,
          })),
        });

        // 3. Atomically record that the digest email was triggered for this user
        await UserRepository.updateReEngagementSentState(userId, now);
        sentCount++;

        logger.info(`📧 [Inactivity Digest Engine] Emitted digest event for ${user.email} (${summary.total} unread items).`);
      } catch (err) {
        logger.error(`❌ [Inactivity Digest Engine] Error processing user ${user._id}: ${err.message}`);
      }
    }

    logger.info(`✅ [Inactivity Digest Engine] Completed evaluation. Candidates: ${candidates.length}, Emitted: ${sentCount}`);
    return { processed: candidates.length, sent: sentCount };
  },
};

module.exports = NotificationService;