const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema(
  {
    email: { 
      type: String, 
      required: true },
    otp: { 
      type: String, 
      required: true 
    },
    purpose: { 
      type: String, 
      enum: ["verify_email", "reset_password"], 
      required: true 
    },
    
    // 🔥 OPTIMIZATION: Auto-delete OTPs after 10 minutes
    createdAt: { 
      type: Date, 
      default: Date.now, 
      expires: 600 
    } 
  },
  { versionKey: false } // No updatedAt needed for OTPs
);

module.exports = mongoose.model("Otp", otpSchema);