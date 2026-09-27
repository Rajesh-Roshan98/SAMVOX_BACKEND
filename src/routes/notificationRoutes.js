const express = require("express");
const router = express.Router();

// Controllers
const notificationController = require("../controllers/notificationController");

// Middlewares
const authMiddleware = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// Validations & Constants
const notificationValidation = require("../validations/notificationValidation");

// ==========================================
// 🔒 Global Authentication Barrier
// All notification routes require an authenticated session
// ==========================================
router.use(authMiddleware);

// ==========================================
// 1. Inbox & Feed Retrieval Routes
// ==========================================

/**
 * @route   GET /api/v1/notifications
 * @desc    Get paginated notifications with optional filters
 * @access  Private
 */
router.get(
  "/",
  rateLimitMiddleware("notifications"),
  validate(notificationValidation.getNotificationsSchema, "query"),
  notificationController.getNotifications
);

/**
 * @route   GET /api/v1/notifications/unread-count
 * @desc    Get total unread count and optional category breakdown
 * @access  Private
 */
router.get(
  "/unread-count",
  rateLimitMiddleware("notifications"),
  validate(notificationValidation.unreadCountQuerySchema, "query"),
  notificationController.getUnreadCount
);

// ==========================================
// 2. Mark Read State Transitions
// ==========================================

/**
 * @route   PATCH /api/v1/notifications/read-all
 * @desc    Mark all notifications as read across the inbox
 * @access  Private
 */
router.patch(
  "/read-all",
  rateLimitMiddleware("read_notifications"),
  validate(notificationValidation.unreadCountQuerySchema, "query"),
  notificationController.markAllAsRead
);

/**
 * @route   PATCH /api/v1/notifications/read-many
 * @desc    Mark multiple selected notifications as read in batch
 * @access  Private
 */
router.patch(
  "/read-many",
  rateLimitMiddleware("read_notifications"),
  validate(notificationValidation.markMultipleAsReadSchema, "body"),
  notificationController.markManyAsRead
);

// ==========================================
// 3. Deletion Routes (Soft Delete)
// ==========================================

/**
 * @route   DELETE /api/v1/notifications/clear-all
 * @desc    Wipe/clear all notifications in the tray
 * @access  Private
 */
router.delete(
  "/clear-all",
  rateLimitMiddleware("delete_notifications"),
  notificationController.clearAllNotifications
);

/**
 * @route   DELETE /api/v1/notifications/delete-many
 * @desc    Delete multiple selected notifications in batch
 * @access  Private
 */
router.delete(
  "/delete-many",
  rateLimitMiddleware("delete_notifications"),
  validate(notificationValidation.deleteMultipleSchema, "body"),
  notificationController.deleteManyNotifications
);

// ==========================================
// 4. Single Notification Dynamic Routes (/:notificationId)
// ==========================================

/**
 * @route   GET /api/v1/notifications/:notificationId
 * @desc    Get single notification details
 * @access  Private
 */
router.get(
  "/:notificationId",
  rateLimitMiddleware("notifications"),
  validate(notificationValidation.notificationIdParamSchema, "params"),
  notificationController.getNotificationById
);

/**
 * @route   PATCH /api/v1/notifications/:notificationId/read
 * @desc    Mark a single notification as read
 * @access  Private
 */
router.patch(
  "/:notificationId/read",
  rateLimitMiddleware("read_notifications"),
  validate(notificationValidation.markAsReadParamSchema, "params"),
  notificationController.markAsRead
);

/**
 * @route   DELETE /api/v1/notifications/:notificationId
 * @desc    Delete a single notification
 * @access  Private
 */
router.delete(
  "/:notificationId",
  rateLimitMiddleware("delete_notifications"),
  validate(notificationValidation.deleteNotificationParamSchema, "params"),
  notificationController.deleteNotification
);

module.exports = router;