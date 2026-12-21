const mongoose = require("mongoose");
const { APP_CONSTANTS, ROLES, API_MESSAGES } = require("../constants"); 

const groupSchema = new mongoose.Schema(
  {
    name: { 
      type: String, 
      required: true, 
      trim: true,
      minlength: [
        APP_CONSTANTS.GROUP.MIN_NAME_LENGTH, 
        API_MESSAGES.VALIDATION.GROUP_NAME_TOO_SHORT(APP_CONSTANTS.GROUP.MIN_NAME_LENGTH)
      ], 
      maxlength: [
        APP_CONSTANTS.GROUP.MAX_NAME_LENGTH, 
        API_MESSAGES.VALIDATION.GROUP_NAME_TOO_LONG(APP_CONSTANTS.GROUP.MAX_NAME_LENGTH)
      ]
    },
    description: { 
      type: String, 
      trim: true, 
      maxlength: [
        APP_CONSTANTS.GROUP.MAX_DESCRIPTION_LENGTH, 
        API_MESSAGES.VALIDATION.GROUP_DESC_TOO_LONG(APP_CONSTANTS.GROUP.MAX_DESCRIPTION_LENGTH)
      ] 
    },
    avatar: { 
      type: String, 
      default: "",
      maxlength: [
        APP_CONSTANTS.VALIDATION.GROUP_ICON_URL_MAX_LENGTH, 
        API_MESSAGES.VALIDATION.GROUP_AVATAR_TOO_LONG(APP_CONSTANTS.VALIDATION.GROUP_ICON_URL_MAX_LENGTH)
      ] 
    }, 
    
    avatarPublicId: {
      type: String,
      default: ""
    },
    
    // Role management
    creator: { // Reverted to 'creator' per your application-wide standard
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },
    admins: { 
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], 
      default: undefined,
      validate: [
        function (val) { return val.length <= APP_CONSTANTS.GROUP.MAX_ADMINS; },
        `Admin limit of ${APP_CONSTANTS.GROUP.MAX_ADMINS} exceeded`
      ]
    },
    members: {
      type: [
        { 
          user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          joinedAt: { type: Date, default: Date.now },
          role: {
            type: String,
            enum: Object.values(ROLES.GROUP),
            default: ROLES.GROUP.MEMBER
          }
        }
      ],
      validate: [
        function (val) { return val.length <= APP_CONSTANTS.GROUP.MAX_MEMBERS; },
        `Group capacity of ${APP_CONSTANTS.GROUP.MAX_MEMBERS} reached`
      ]
    },
    
    maxMembers: { 
      type: Number, 
      default: APP_CONSTANTS.GROUP.MAX_MEMBERS 
    },

    lastMessage: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Message" 
    },
    lastActivity: { 
      type: Date,
      default: Date.now
    },
    
    // Settings
    isPublic: { 
      type: Boolean, 
      default: false 
    }, 

    messageExpirationHours: {
      type: Number,
      default: null,
      enum: APP_CONSTANTS.VALIDATION.ALLOWED_EXPIRATIONS_HOURS
    },

    // Invite System
    inviteCode: {
      type: String,
      trim: true,
      unique: true,
      sparse: true 
    },
    inviteCodeHash: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    inviteLink: { 
      type: String
    },
    inviteCodeExpiresAt: {
      type: Date
    },
    inviteMaxUses: {
      type: Number,
      default: null
    },
    inviteUseCount: {
      type: Number,
      default: 0
    },
    inviteCreatedAt: {
      type: Date,
      default: null
    },
    inviteCreatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    inviteLastUsedAt: {
      type: Date,
      default: null
    },
    inviteRevokedAt: {
      type: Date,
      default: null
    },
    inviteVersion: {
      type: Number,
      default: 0
    },
    requireApprovalOnInvite: {
      type: Boolean,
      default: false
    },

    isArchived: { 
      type: Boolean, 
      default: false 
    }, 
    
    // Settings Toggles 
    allowMemberAdd: { 
      type: Boolean, 
      default: true 
    }, 
    allowMemberEditInfo: {
      type: Boolean,
      default: false
    },
    allowMemberSendMessages: {
      type: Boolean,
      default: true
    },
    allowMemberInvite: {
      type: Boolean,
      default: false
    },
    
    pendingRequests: { 
      type: [
        {
          user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
          requestedAt: { type: Date, default: Date.now }
        }
      ],
      default: undefined
    }, 
    
    pinnedMessages: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Message" }],
      default: undefined
    }, 
    
    // System (Soft-Delete)
    isDeleted: {
      type: Boolean,
      default: false
    },
    deletedAt: {
      type: Date,
      default: null
    },

    // ==========================================
    // E2EE Wrapped Group Room Keys (Phase 4)
    // Server NEVER sees plaintext room keys.
    // ==========================================
    isEncrypted: {
      type: Boolean,
      default: false
    },
    currentKeyVersion: {
      type: Number,
      default: 1
    },
    groupKeys: [
      {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        encryptedKey: { type: String, required: true },
        iv: { type: String, required: true },
        version: { type: Number, required: true },
        wrappedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        createdAt: { type: Date, default: Date.now }
      }
    ]
  },
  { 
    timestamps: true, 
    versionKey: false, 
    minimize: true     
  }
);

// Note: Collection indexes are authoritatively managed in src/database/indexes/groupIndexes.js

module.exports = mongoose.model("Group", groupSchema);