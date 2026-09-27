const mongoose = require("mongoose");
const {
  NOTIFICATION_TYPES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
  NOTIFICATION_STATUS,
  APP_CONSTANTS,
} = require("../constants");

const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    senderId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User" 
    },

    type: {
      type: String,
      enum: Object.values(NOTIFICATION_TYPES),
      required: true,
    },

    category: {
      type: String,
      enum: Object.values(NOTIFICATION_CATEGORIES),
      required: true,
      default: NOTIFICATION_CATEGORIES.CHAT,
    },

    priority: {
      type: String,
      enum: Object.values(NOTIFICATION_PRIORITIES),
      default: NOTIFICATION_PRIORITIES.NORMAL,
    },

    status: {
      type: String,
      enum: Object.values(NOTIFICATION_STATUS),
      default: NOTIFICATION_STATUS.UNREAD,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: APP_CONSTANTS.VALIDATION.NOTIFICATION_TITLE_MAX_LENGTH,
    },

    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: APP_CONSTANTS.VALIDATION.NOTIFICATION_BODY_MAX_LENGTH,
    },

    // 🔥 DYNAMIC REFERENCE: The alert can link to EITHER a Chat or a Group
    targetId: { 
      type: mongoose.Schema.Types.ObjectId, 
      refPath: "targetModel" 
    },

    targetModel: { 
      type: String, 
      enum: Object.values(APP_CONSTANTS.TARGET_MODELS) 
    },

    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    isRead: { 
      type: Boolean, 
      default: false 
    },

    readAt: {
      type: Date,
      default: null,
    },

    isDelivered: {
      type: Boolean,
      default: false,
    },

    deliveredAt: {
      type: Date,
      default: null,
    },

    isDeleted: {
      type: Boolean,
      default: false,
    },

    deletedAt: {
      type: Date,
      default: null,
    },

    groupKey: {
      type: String,
      default: null,
      trim: true,
    },

    expiresAt: {
      type: Date,
      default: null,
    },

    // Multi-channel transport tracking
    channels: {
      type: [String],
      enum: Object.values(APP_CONSTANTS.NOTIFICATION.CHANNELS),
      default: [APP_CONSTANTS.NOTIFICATION.CHANNELS.IN_APP],
    },

    // Push gateway receipt metadata (FCM message ID / APNs ID)
    pushDetails: {
      messageId: { type: String, default: null },
      sentAt: { type: Date, default: null },
      failedReason: { type: String, default: null },
    },

    // Interactive actions / Deep linking for mobile clients
    actionUrl: {
      type: String,
      default: null,
      trim: true,
    },

    // Distributed idempotency key to prevent double-sends on worker retries
    idempotencyKey: {
      type: String,
      default: null,
      trim: true,
    },

  },
  { timestamps: true, versionKey: false },
);


// Helper method to mark notification as read and sync status enum
notificationSchema.methods.markAsRead = function () {
  this.isRead = true;
  this.status = NOTIFICATION_STATUS.READ;
  this.readAt = new Date();
  return this.save();
};

// Helper method to soft delete
notificationSchema.methods.softDelete = function () {
  this.isDeleted = true;
  this.status = NOTIFICATION_STATUS.DELETED;
  this.deletedAt = new Date();
  return this.save();
};

module.exports = mongoose.model("Notification", notificationSchema);
