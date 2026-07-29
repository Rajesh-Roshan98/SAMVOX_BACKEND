const mongoose = require("mongoose");
const { ROLES, APP_CONSTANTS } = require("../constants");

const chatSchema = new mongoose.Schema(
  {
    // ==========================================
    // 🔥 FIXED: Participants Array Structure
    // ==========================================
    participants: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        role: { 
          type: String, 
          enum: [ROLES.GROUP.ADMIN, ROLES.GROUP.MEMBER, ROLES.GROUP.CREATOR], // Safe, driven by roles.js
          default: ROLES.GROUP.MEMBER 
        },
        joinedAt: { type: Date, default: Date.now }
      }
    ],
    
    // 🔥 EXISTING LOGIC PRESERVED: Last Message Ref
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },

    // ==========================================
    // 🔥 FIXED: Renamed to `chatType` per strategy
    // ==========================================
    chatType: { 
      type: String, 
      enum: [APP_CONSTANTS.CHAT.TYPES.DIRECT, APP_CONSTANTS.CHAT.TYPES.GROUP], 
      default: APP_CONSTANTS.CHAT.TYPES.DIRECT,
      required: true 
    },
    groupId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Group",
      default: null 
    },
    createdBy: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User" 
    },

    // ==========================================
    // 🔥 NEW: Last Message Metadata (For sorting chat lists)
    // ==========================================
    lastMessageAt: { 
      type: Date,
      default: Date.now
    },
    lastMessageSender: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User" 
    },

    // ==========================================
    // 🔥 NEW: Chat Global State
    // ==========================================
    isActive: { 
      type: Boolean, 
      default: true 
    },
    isDeleted: { 
      type: Boolean, 
      default: false 
    },
    isLocked: { 
      type: Boolean, 
      default: false 
    },

    // ==========================================
    // 🔥 NEW: User Preferences Arrays (Isolation per user)
    // ==========================================
    deletedForUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    archivedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    mutedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    pinnedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    blockedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    // ==========================================
    // 🔥 NEW: Metadata & Unread Tracking
    // ==========================================
    metadata: {
      directChatKey: { 
        type: String, 
        // Example format: "userAid_userBid" (Sorted alphabetically)
        // Ensures only ONE direct chat exists between two users
      },
      // 🔥 NEW: Cached Group details to prevent extra DB lookups
      chatName: { 
        type: String,
        maxLength: APP_CONSTANTS.GROUP.MAX_NAME_LENGTH 
      },
      chatAvatar: { 
        type: String,
        maxLength: APP_CONSTANTS.VALIDATION.GROUP_ICON_URL_MAX_LENGTH 
      },
      chatDescription: { 
        type: String,
        maxLength: APP_CONSTANTS.GROUP.MAX_DESCRIPTION_LENGTH 
      }
    },
    
    // Tracks unread messages for each user ID
    // Example: { "userAid": 0, "userBid": 5 }
    unreadCounts: {
      type: Map,
      of: Number,
      default: {}
    },

    // ==========================================
    // 🔥 NEW: Clear Chat Timestamps
    // ==========================================
    // Tracks the exact timestamp when a user clicked "Clear Chat".
    // When fetching messages, we only fetch messages AFTER this date for this user.
    // Example: { "userAid": "2026-07-28T10:00:00.000Z" }
    clearedAt: {
      type: Map,
      of: Date,
      default: {}
    }
  },
  { 
    timestamps: true, 
    versionKey: false // Keeps documents as small as possible
  }
);

// 🔥 FIXED: Update index to target the nested userId
// Optimize loading a user's 1-on-1 inbox
chatSchema.index({ "participants.userId": 1 });

// Note: As per your architecture, the rest of the complex indexes (compound sorting, etc.)
// will be placed cleanly inside `src/database/indexes/chatIndexes.js`

module.exports = mongoose.model("Chat", chatSchema);