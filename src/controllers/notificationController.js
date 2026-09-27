const NotificationService = require("../services/notificationService");
const asyncHandler = require("../utils/asyncHandler");
const ApiResponse = require("../utils/ApiResponse");
const { STATUS_CODES, API_MESSAGES, APP_CONSTANTS } = require("../constants");

// ==========================================
// 1. INBOX & FEED RETRIEVAL
// ==========================================

const getNotifications = asyncHandler(async (req, res) => {
  const queryOptions = {
    page: parseInt(req.query.page, 10) || 1,
    limit: parseInt(req.query.limit, 10) || 20,
    category: req.query.category || null,
    status: req.query.status || null,
    priority: req.query.priority || null,
    isRead: req.query.isRead !== undefined ? req.query.isRead === "true" || req.query.isRead === true : undefined,
    startDate: req.query.startDate || null,
    endDate: req.query.endDate || null,
    sortBy: req.query.sortBy || "createdAt",
    sortOrder: req.query.sortOrder || "desc",
    includeDeleted: req.query.includeDeleted === "true" || req.query.includeDeleted === true,
  };

  const result = await NotificationService.getNotifications(req.user._id, queryOptions);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.NOTIFICATIONS_FETCHED)
  );
});

const getUnreadCount = asyncHandler(async (req, res) => {
  const category = req.query.category || null;
  const countData = await NotificationService.getUnreadCount(req.user._id, category);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, countData, API_MESSAGES.UNREAD_COUNT_FETCHED)
  );
});

const getNotificationById = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  
  // 🔥 Now properly calls the Service Layer instead of the Repository/Mapper
  const response = await NotificationService.getNotificationById(notificationId, req.user._id);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, response, API_MESSAGES.NOTIFICATION_FETCHED)
  );
});

// ==========================================
// 2. MARK READ STATE TRANSITIONS
// ==========================================

const markAsRead = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const updatedNotification = await NotificationService.markAsRead(notificationId, req.user._id);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, updatedNotification, API_MESSAGES.NOTIFICATION_READ)
  );
});

const markManyAsRead = asyncHandler(async (req, res) => {
  const { notificationIds, category } = req.body;
  const result = await NotificationService.markManyAsRead(notificationIds, req.user._id, category);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.NOTIFICATIONS_READ_MANY)
  );
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const category = req.body?.category || req.query?.category || null;
  const result = await NotificationService.markAllAsRead(req.user._id, category);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.ALL_NOTIFICATIONS_READ)
  );
});

// ==========================================
// 3. DELETION (SOFT DELETE)
// ==========================================

const deleteNotification = asyncHandler(async (req, res) => {
  const { notificationId } = req.params;
  const result = await NotificationService.deleteNotification(notificationId, req.user._id);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.NOTIFICATION_DELETED)
  );
});

const deleteManyNotifications = asyncHandler(async (req, res) => {
  const { notificationIds } = req.body;
  const result = await NotificationService.deleteManyNotifications(notificationIds, req.user._id);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.NOTIFICATIONS_DELETED)
  );
});

const clearAllNotifications = asyncHandler(async (req, res) => {
  const category = req.body?.category || req.query?.category || null;

  // Uses purely service layer logic to handle the wipe
  const feed = await NotificationService.getNotifications(req.user._id, {
    limit: APP_CONSTANTS.NOTIFICATION.MAX_BATCH_IDS_LIMIT,
    category,
  });

  // Defensively handle both { notifications: [...] } and raw array responses
  const notificationList = Array.isArray(feed)
    ? feed
    : Array.isArray(feed?.notifications)
    ? feed.notifications
    : [];

  const ids = notificationList
    .map((n) => n?.id || n?._id?.toString())
    .filter(Boolean);

  if (ids.length > 0) {
    await NotificationService.deleteManyNotifications(ids, req.user._id);
  }

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, { clearedCount: ids.length }, API_MESSAGES.NOTIFICATIONS_DELETED)
  );
});

// ==========================================
// Export
// ==========================================
module.exports = {
  getNotifications,
  getUnreadCount,
  getNotificationById,
  markAsRead,
  markManyAsRead,
  markAllAsRead,
  deleteNotification,
  deleteManyNotifications,
  clearAllNotifications,
};