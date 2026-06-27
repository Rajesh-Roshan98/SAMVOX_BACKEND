const mongoose = require("mongoose");
const NOTIFICATION_TYPES = require("../constants/notificationTypes");

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },

    type: {
      type: String,
      enum: Object.values(NOTIFICATION_TYPES),
      required: true,
    },
    content: { 
      type: String, 
      required: true 
    },

    // 🔥 DYNAMIC REFERENCE: The alert can link to EITHER a Chat or a Group
    targetId: { 
      type: mongoose.Schema.Types.ObjectId, 
      refPath: "targetModel" 
    },
    targetModel: { 
      type: String, 
      enum: ["Chat", "Group"] 
    },

    isRead: { 
      type: Boolean, 
      default: false 
    },

    // Auto-delete read/unread notifications after 30 days
    createdAt: { 
      type: Date, 
      default: Date.now, 
      expires: 2592000 },
  },
  { versionKey: false },
);

// Optimize loading a user's unread notifications
notificationSchema.index({ recipient: 1, isRead: 1 });

module.exports = mongoose.model("Notification", notificationSchema);
