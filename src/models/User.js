const mongoose = require("mongoose");
const { hashPassword, comparePassword } = require("../utils/hashPassword");
const {ROLES, APP_CONSTANTS, API_MESSAGES} = require("../constants");

const userSchema = new mongoose.Schema(
  {
    // ==========================================
    // Core Identity Fields
    // ==========================================
    name: { 
        type: String, 
        trim: true, 
        maxlength: [ 
            APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH, 
            API_MESSAGES.VALIDATION.NAME_TOO_LONG(APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH) 
        ] // 🔥 Dynamic from constants
    },

    username: { 
        type: String, 
        required: true, 
        unique: true, 
        trim: true, 
        lowercase: true,
        index: true // 🚀 Teacher's Fix: Prevents full collection scans!
    },

    email: { 
        type: String, 
        required: true, 
        unique: true, 
        trim: true, 
        lowercase: true,
        index: true // 🚀 Added for fast login lookups
    },

    password: { 
        type: String, 
        required: true, 
        select: false 
    }, // Excluded from queries by default

    // 🔥 Added bio (required by your profileValidation)
    bio: {
        type: String,
        trim: true,
        maxlength: [ 
            APP_CONSTANTS.VALIDATION.BIO_MAX_LENGTH, 
            API_MESSAGES.VALIDATION.BIO_TOO_LONG(APP_CONSTANTS.VALIDATION.BIO_MAX_LENGTH) 
        ], // 🔥 Dynamic from constants
        default: ""
    },

    avatar: { 
        type: String, 
        default: "",
        maxlength: [ 
            APP_CONSTANTS.VALIDATION.AVATAR_URL_MAX_LENGTH, 
            API_MESSAGES.VALIDATION.AVATAR_TOO_LONG(APP_CONSTANTS.VALIDATION.AVATAR_URL_MAX_LENGTH) 
        ] // 🔥 Dynamic from constants
    }, // URL to Cloudinary
    
    // 🔥 Added coverImage (required by your profileValidation)
    coverImage: {
        type: String,
        default: "",
        maxlength: [ 
            APP_CONSTANTS.VALIDATION.COVER_IMAGE_URL_MAX_LENGTH, 
            API_MESSAGES.VALIDATION.COVER_IMAGE_TOO_LONG(APP_CONSTANTS.VALIDATION.COVER_IMAGE_URL_MAX_LENGTH) 
        ] // 🔥 Dynamic from constants
    },

    role: { 
        type: String, 
        enum: Object.values(ROLES.SYSTEM), 
        default: ROLES.SYSTEM.USER 
    },

    // ==========================================
    // 🔥 TEACHER'S STRATEGY: Presence & Status
    // ==========================================

    isOnline: {
      type: Boolean,
      default: false,
      index: true
    },

    presenceStatus: { 
      type: String, 
      enum: ["online", "offline", "away", "busy"], 
      default: "offline" 
    },

    statusMessage: {
      type: String,
      trim: true,
      maxlength: [
        APP_CONSTANTS.VALIDATION.STATUS_MESSAGE_MAX_LENGTH,
        API_MESSAGES.VALIDATION.STATUS_MESSAGE_TOO_LONG(APP_CONSTANTS.VALIDATION.STATUS_MESSAGE_MAX_LENGTH)
      ],
      default: ""
    },
    
    lastSeen: { 
      type: Date, 
      default: null 
    },

    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ],

    mutedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
      }
    ],

    recentContacts: [
      {
        userId: { 
          type: mongoose.Schema.Types.ObjectId, 
          ref: "User",
          required: true
        },
        lastInteraction: { 
          type: Date, 
          default: Date.now 
        }
      }
    ],
    
    // ==========================================
    // System & Flags
    // ==========================================

    isEmailVerified: { 
        type: Boolean, 
        default: false 
    },

    // 🔥 Added isDeleted (CRITICAL: Your profileRepository relies on this!)
    isDeleted: {
        type: Boolean,
        default: false,
        index: true // 🚀 Indexed because every single query filters by this
    }
  },
  { 
    timestamps: true,
    minimize: true // Drops empty objects
  }
);

// Backward Compatibility Virtual for `status`
userSchema.virtual("status").get(function () {
  return this.presenceStatus;
}).set(function (val) {
  this.presenceStatus = val;
});

// ==========================================
// 🔥 AUTOMATIC PASSWORD HASHING (Pre-Save Hook)
// Automatically hashes the password before saving if modified
// ==========================================
userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();
  this.password = await hashPassword(this.password);
  next();
});

// ==========================================
// 🔥 INSTANCE METHOD: Compare Password
// Enables user.comparePassword(enteredPassword) directly on user documents
// ==========================================
userSchema.methods.isPasswordCorrect = async function (enteredPassword) {
  return await comparePassword(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);