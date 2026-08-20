const mongoose = require("mongoose");
const { APP_CONSTANTS } = require("../constants");

const sessionSchema = new mongoose.Schema(
  {
    userId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },
    
    // ==========================================
    // Security & Token Hash (Replaces plain text token)
    // ==========================================
    refreshTokenHash: {
      type: String,
      required: true,
      select: false,
    },

    // ==========================================
    // Device & Location Metadata
    // ==========================================
    userAgent: {
      type: String,
      default: "",
      maxlength: [
        APP_CONSTANTS.VALIDATION.USER_AGENT_MAX_LENGTH,
        "User agent exceeds maximum length",
      ],
    },

    location: {
      type: String, // e.g., "Bhubaneswar, IN"
      default: APP_CONSTANTS.SESSION?.DEFAULT_LOCATION,
      maxlength: [
        APP_CONSTANTS.VALIDATION?.LOCATION_MAX_LENGTH,
        "Location exceeds maximum length",
      ],
    },

    isTrustedDevice: {
      type: Boolean,
      default: false,
    },

    // Optional family string for token reuse detection (security breach detection)
    tokenFamily: {
      type: String,
      default: null,
      index: true,
    },
    
    // Session tracking (Unique client device fingerprint/UUID)
    deviceId: {
      type: String,
      required: true,
      index: true,
    },
    
    deviceName: {
      type: String,
      default: APP_CONSTANTS.SESSION.DEFAULT_DEVICE_NAME,
      maxlength: [
        APP_CONSTANTS.VALIDATION.DEVICE_NAME_MAX_LENGTH,
        "Device name exceeds maximum length",
      ],
    },

    browser: {
      type: String,
      default: APP_CONSTANTS.SESSION.DEFAULT_BROWSER,
    },

    os: {
      type: String,
      default: APP_CONSTANTS.SESSION.DEFAULT_OS,
    },

    ipAddress: {
      type: String,
      default: APP_CONSTANTS.SESSION.DEFAULT_IP,
      maxlength: [
        APP_CONSTANTS.VALIDATION.IP_ADDRESS_MAX_LENGTH,
        "IP address exceeds maximum length",
      ],
    },

    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
    
    // Allow manual revocation without deleting the log immediately (if needed for security audits)
    isRevoked: { 
      type: Boolean, 
      default: false 
    },
    
    // 🔥 OPTIMIZATION: Auto-delete the document when the token expires
    expiresAt: {
      type: Date,
      required: true,
      index: { expires: 0 }, // Automatic TTL cleanup index
    },
  },
  { 
    timestamps: true, 
    versionKey: false 
  }
);

// ==========================================
// INSTANCE METHOD: Check if session is active and valid
// ==========================================
sessionSchema.methods.isValid = function () {
  return !this.isRevoked && this.expiresAt > new Date();
};

module.exports = mongoose.model("Session", sessionSchema);