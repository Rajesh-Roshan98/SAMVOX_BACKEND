const mongoose = require("mongoose");
const { APP_CONSTANTS } = require("../constants");
const { hashPassword, comparePassword } = require("../utils/hashPassword");

const otpSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null // Nullable because for new signups, the user might not exist yet
    },

    // ==========================================
    // Target Identifier & TTL Expiry
    // ==========================================
    email: { 
      type: String, 
      required: true, 
      lowercase: true, 
      trim: true 
    },

    // ==========================================
    // OTP Security & Hashing
    // ==========================================
    otp: { 
      type: String, 
      required: true,
      select: false // Prevents leaking OTP in standard DB queries
    },

    // Dynamic enum from APP_CONSTANTS (Replaces hardcoded array)
    purpose: { 
      type: String, 
      enum: Object.values(APP_CONSTANTS.AUTH.OTP_PURPOSES), 
      required: true 
    },

    // ==========================================
    // Brute-Force & Attempt Tracking
    // ==========================================
    attempts: {
      type: Number,
      default: 0
    },

    isUsed: {
      type: Boolean,
      default: false
    },

    requestedIp: {
      type: String,
      default: null,
      maxlength: [
        APP_CONSTANTS.VALIDATION.IP_ADDRESS_MAX_LENGTH,
        "IP address exceeds maximum length"
      ]
    },

    
    createdAt: { 
      type: Date, 
      default: Date.now 
    },

    // Explicit expiration timestamp for instant in-memory validity verification
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + (APP_CONSTANTS.AUTH.OTP_EXPIRY_MINUTES || 5) * 60 * 1000),
      index: { expires: 0 } // Background MongoDB TTL garbage collection at target timestamp
    }
  },

  { versionKey: false } // No updatedAt needed for OTPs
);

// Note: Compound query indexes are authoritatively managed in src/database/indexes/authIndexes.js

// ==========================================
// PRE-SAVE HOOK: Automatic OTP Hashing
// Automatically hashes the OTP before storing it in the database
// ==========================================
otpSchema.pre("save", async function (next) {
  if (!this.isModified("otp")) return next();
  this.otp = await hashPassword(this.otp);
  next();
});

// ==========================================
// INSTANCE METHODS: Verification & Max Attempt Checks
// ==========================================
otpSchema.methods.isOtpCorrect = async function (enteredOtp) {
  return await comparePassword(enteredOtp, this.otp);
};

otpSchema.methods.isMaxAttemptsExceeded = function () {
  return this.attempts >= APP_CONSTANTS.AUTH.OTP_MAX_ATTEMPTS;
};

otpSchema.methods.isValid = function () {
  const isNotExpired = this.expiresAt && Date.now() < new Date(this.expiresAt).getTime();
  return !this.isUsed && !this.isMaxAttemptsExceeded() && isNotExpired;
};

module.exports = mongoose.model("Otp", otpSchema);