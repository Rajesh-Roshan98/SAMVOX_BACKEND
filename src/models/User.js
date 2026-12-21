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
      required: [true, "Full name is required"],
      trim: true,
      minlength: [APP_CONSTANTS.VALIDATION.NAME_MIN_LENGTH || 2, "Name must be at least 2 characters"],
      maxlength: [
        APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH,
        API_MESSAGES.VALIDATION.NAME_TOO_LONG(APP_CONSTANTS.VALIDATION.NAME_MAX_LENGTH)
      ]
    },

    username: {
      type: String,
      required: false,
      unique: true,
      sparse: true,
      trim: true,
      lowercase: true,
      default: undefined,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    authProvider: {
      type: String,
      enum: ["local", "google", "github"],
      default: "local",
    },

    googleId: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined,
    },

    githubId: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined,
    },

    password: {
      type: String,
      required: function () {
        return !this.authProvider || this.authProvider === "local";
      },
      select: false,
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

    avatarPublicId: {
      type: String,
      default: "",
      trim: true
    },
    
    // 🔥 Added coverImage (required by your profileValidation)
    coverImage: {
      type: String,
      default: "",
      maxlength: [
        APP_CONSTANTS.VALIDATION.COVER_IMAGE_URL_MAX_LENGTH,
        API_MESSAGES.VALIDATION.COVER_IMAGE_TOO_LONG(APP_CONSTANTS.VALIDATION.COVER_IMAGE_URL_MAX_LENGTH)
      ] // 🔥 Dynamic from constants
    },

    coverImagePublicId: {
      type: String,
      default: "",
      trim: true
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
      default: false
    },

    presenceStatus: { 
      type: String, 
      enum: Object.values(APP_CONSTANTS.USER.PRESENCE_STATUS),
      default: APP_CONSTANTS.USER.DEFAULT_PRESENCE 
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

    contacts: [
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

    // Place inside userSchema:
    // ==========================================
    // Auth Module & Account Security
    // ==========================================
    isActive: {
      type: Boolean,
      default: true,
    },

    failedLoginAttempts: {
      type: Number,
      default: 0,
    },

    lockUntil: {
      type: Date,
      default: null,
    },

    passwordChangedAt: {
      type: Date,
      default: null,
    },

    deletedAt: {
      type: Date,
      default: null,
    },

    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },

    twoFactorSecret: {
      type: String,
      select: false,
      default: null,
    },

    trustedDevices: [
      {
        deviceId: { type: String, required: true },
        deviceName: { type: String, default: "" },
        trustedAt: { type: Date, default: Date.now },
      },
    ],

    lastLoginAt: {
      type: Date,
      default: null
    },
    lastLoginIp: {
      type: String,
      default: null,
      maxlength: 45
    },
    // Future: Enterprise security scoring (Teacher's phase 2/3)
    securityScore: {
      type: Number,
      default: 100
    },

    // 🔥 Added isDeleted (CRITICAL: Your profileRepository relies on this!)
    isDeleted: {
      type: Boolean,
      default: false,
    },

    deletionScheduledAt: { type: Date, default: null },

    // ==========================================
    // 🔥 Re-Engagement & 7-Day Inactivity Digest Tracking (Rules 8, 9, 10, 11)
    // ==========================================
    lastReEngagementEmailSentAt: {
      type: Date,
      default: null,
    },

    reEngagementEmailCount: {
      type: Number,
      default: 0,
    },

    reEngagementCountResetAt: {
      type: Date,
      default: null,
    },

    // ==========================================
    // E2EE Public Key & Optional Encrypted Recovery Backup (Phase 1)
    // Server NEVER receives or stores plaintext private keys.
    // ==========================================
    publicKey: {
      type: String,
      default: null,
    },

    keyVersion: {
      type: Number,
      default: 1,
    },

    privateKeyBackup: {
      type: {
        salt: { type: String, default: null },
        iv: { type: String, default: null },
        ciphertext: { type: String, default: null },
        version: { type: Number, default: 1 },
        backupType: {
          type: String,
          enum: ["password", "pin", "recovery_code"],
          default: "password",
        },
      },
      default: null,
      select: false,
    },

    recoveryKeyBackup: {
      type: {
        salt: { type: String, default: null },
        iv: { type: String, default: null },
        ciphertext: { type: String, default: null },
        version: { type: Number, default: 1 },
        backupType: {
          type: String,
          enum: ["password", "pin", "recovery_code"],
          default: "recovery_code",
        },
      },
      default: null,
      select: false,
    },
  },
  { 
    timestamps: true,
    minimize: true, // Drops empty objects
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Partial unique index: enforces unique email only for active (non-deleted) accounts
userSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { isDeleted: false } }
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
userSchema.pre("save", async function () {
  if (!this.password || !this.isModified("password")) return;
  this.password = await hashPassword(this.password);
});

// ==========================================
// 🔥 INSTANCE METHOD: Compare Password
// Enables user.comparePassword(enteredPassword) directly on user documents
// ==========================================
userSchema.methods.isPasswordCorrect = async function (enteredPassword) {
  if (!this.password || !enteredPassword) return false;
  return await comparePassword(enteredPassword, this.password);
};

// ==========================================
// INSTANCE METHODS: Account Security
// ==========================================
userSchema.methods.isLocked = function () {
  return !!(this.lockUntil && this.lockUntil > Date.now());
};

// 🔥 Account Status Helper (Validates active standing vs admin suspension)
userSchema.methods.isAccountActive = function () {
  return this.isActive === true;
};

userSchema.methods.isPasswordChangedAfter = function (JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(
      this.passwordChangedAt.getTime() / 1000,
      10
    );
    return JWTTimestamp < changedTimestamp;
  }
  return false;
};

// 🔥 2FA Future-Proofing: Checks if a physical hardware device is trusted
userSchema.methods.isDeviceTrusted = function (deviceId) {
  if (!deviceId || !Array.isArray(this.trustedDevices)) return false;
  return this.trustedDevices.some((d) => d.deviceId === deviceId);
};

// 🔥 Evaluates baseline user eligibility for 7-day inactivity digest
userSchema.methods.isEligibleForReEngagement = function () {
  const maxEmails = APP_CONSTANTS.NOTIFICATION.RE_ENGAGEMENT?.MAX_EMAILS_PER_MONTH || 4;
  const cooldownDays = APP_CONSTANTS.NOTIFICATION.RE_ENGAGEMENT?.COOLDOWN_DAYS || 7;
  const cooldownMs = cooldownDays * 24 * 60 * 60 * 1000;

  // Account must be verified, active, not soft-deleted, and not scheduled for deletion
  if (!this.isEmailVerified || !this.isActive || this.isDeleted || this.deletionScheduledAt) {
    return false;
  }

  // Check 30-day rate limit count
  if (this.reEngagementEmailCount >= maxEmails) {
    return false;
  }

  // Check 7-day cooldown since last email
  if (this.lastReEngagementEmailSentAt) {
    const elapsed = Date.now() - this.lastReEngagementEmailSentAt.getTime();
    if (elapsed < cooldownMs) {
      return false;
    }
  }

  return true;
};

module.exports = mongoose.model("User", userSchema);