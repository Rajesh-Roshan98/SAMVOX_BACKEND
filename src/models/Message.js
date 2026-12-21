const mongoose = require("mongoose");
const { APP_CONSTANTS, MESSAGE_TYPES, API_MESSAGES } = require("../constants");

const messageSchema = new mongoose.Schema(
  {
    // ==========================================
    // EXISTING LOGIC (DO NOT TOUCH)
    // ==========================================
    // 🔥 DYNAMIC REFERENCE: Message can belong to EITHER a Chat or a Group
    targetId: { 
      type: mongoose.Schema.Types.ObjectId, 
      required: true, 
      refPath: "targetModel" 
    },
    targetModel: { 
      type: String, 
      required: true, 
      enum: [APP_CONSTANTS.TARGET_MODELS.CHAT, APP_CONSTANTS.TARGET_MODELS.GROUP] 
    },
    sender: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },
    type: { 
      type: String, 
      enum: Object.values(MESSAGE_TYPES), 
      default: MESSAGE_TYPES.TEXT 
    },
    content: { 
      type: String, 
      trim: true 
    },

    // --- E2EE Fields (Phase 2 — NOT text-indexed) ---
    isEncrypted: {
      type: Boolean,
      default: false
    },
    encryptionVersion: {
      type: Number,
      default: 1
    },
    ciphertext: {
      type: String,
      default: null
    },
    iv: {
      type: String,
      default: null
    },
    senderKeyId: {
      type: Number,
      default: null
    },
    mediaIv: {
      type: String,
      default: null
    },
    originalMimeType: {
      type: String,
      default: null
    },
    originalFileName: {
      type: String,
      default: null
    },
    originalSize: {
      type: Number,
      default: null
    },
    mediaUrl: { 
      type: String,
      maxLength: [ 
        APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH, 
        API_MESSAGES.VALIDATION.ATTACHMENT_URL_TOO_LONG(APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH) 
      ] // 🔥 Secures the Cloudinary URL 
    }, 
    mediaDetails: {
      publicId: { type: String, trim: true },
      resourceType: { 
        type: String, 
        enum: [APP_CONSTANTS.RESOURCE_TYPES.IMAGE, APP_CONSTANTS.RESOURCE_TYPES.VIDEO, APP_CONSTANTS.RESOURCE_TYPES.RAW]
      },
      fileName: { type: String },
      mimeType: { type: String },
      size: { type: Number },
      duration: { type: Number } // Used specifically for voice notes
    },
    readBy: { 
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], 
      default: undefined 
    },
    isEdited: { 
      type: Boolean, 
      default: false 
    },

    // ==========================================
    // 🔥 NEW: Teacher's Schema Specifications (All Phases)
    // ==========================================

    // --- Phase 2: Multiple Attachments Support ---
    attachments: [
      {
        url: { type: String, 
          maxLength: [
            APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH, 
            API_MESSAGES.VALIDATION.ATTACHMENT_URL_TOO_LONG(APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH)
          ] 
        },
        publicId: { type: String, trim: true },
        resourceType: { 
          type: String, 
          enum: [APP_CONSTANTS.RESOURCE_TYPES.IMAGE, APP_CONSTANTS.RESOURCE_TYPES.VIDEO, APP_CONSTANTS.RESOURCE_TYPES.RAW]
        },
        fileName: { type: String },
        mimeType: { type: String },
        size: { type: Number },
        duration: { type: Number },
        iv: { type: String, default: null },
        originalMimeType: { type: String, default: null },
        originalFileName: { type: String, default: null },
        originalSize: { type: Number, default: null }
      }
    ],

    // --- Phase 1: Replies & Forwarding ---
    replyTo: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },
    forwardedFrom: { type: mongoose.Schema.Types.ObjectId, ref: "Message", default: null },

    // --- Phase 1 & 2: Reactions & Mentions ---
    reactions: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        emoji: { type: String }
      }
    ],
    mentions: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    // --- Phase 1: Message Status Tracking ---
    status: {
      sent: { type: Boolean, default: true },
      delivered: { type: Boolean, default: false },
      seen: { type: Boolean, default: false }
    },
    deliveredTo: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    seenBy: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        seenAt: { type: Date, default: Date.now }
      }
    ],

    // --- Phase 1: Editing & Soft Deletes ---
    editedAt: { type: Date },
    deletedForEveryone: { type: Boolean, default: false },
    deletedForUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    // --- Phase 2: Pinning & Starring ---
    pinned: { type: Boolean, default: false },
    starredBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    // --- Phase 3: Expiry & Self-Destruct (Connects to your cleanup cron job!) ---
    isDisappearing: { type: Boolean, default: false },
    expiresAt: { type: Date },

    // --- Phase 3: Rich Payloads (Location, Contacts, Polls) ---
    location: {
      lat: { type: Number },
      lng: { type: Number },
      address: { type: String }
    },
    contact: {
      name: { type: String },
      phone: { type: String },
      vcard: { type: String }
    },
    poll: {
      question: { type: String },
      options: [
        {
          option: { type: String },
          votes: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }]
        }
      ]
    }
  },
  { 
    timestamps: true, 
    versionKey: false, 
    minimize: true 
  }
);

// Compound query index for cron cleanup job to efficiently find expired disappearing messages
messageSchema.index({ isDisappearing: 1, expiresAt: 1 });

module.exports = mongoose.model("Message", messageSchema);