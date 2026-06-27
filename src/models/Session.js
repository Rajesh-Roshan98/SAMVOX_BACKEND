const mongoose = require("mongoose");

const refreshTokenSchema = new mongoose.Schema(
  {
    user: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true },
    token: { 
      type: String, 
      required: true, 
      unique: true 
    },
    
    // Session tracking (Critical for multi-device/multi-account switching)
    deviceInfo: { type: String }, // e.g., "Chrome on Windows"
    ipAddress: { type: String },
    
    // Allow manual revocation without deleting the log immediately (if needed for security audits)
    isRevoked: { 
      type: Boolean, 
      default: false 
    },
    
    // 🔥 OPTIMIZATION: Auto-delete the document when the token expires
    expiresAt: { 
      type: Date, 
      required: true, 
      expires: 0 
    } 
  },
  { 
    timestamps: true, 
    versionKey: false 
  }
);

// Index to quickly look up a user's active tokens across devices
refreshTokenSchema.index({ user: 1 });

module.exports = mongoose.model("Session", refreshTokenSchema);