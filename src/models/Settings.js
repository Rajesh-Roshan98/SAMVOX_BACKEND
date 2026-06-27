const mongoose = require("mongoose");

const settingsSchema = new mongoose.Schema(
  {
    user: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true, 
      unique: true 
    },
    theme: { 
      type: String, 
      enum: ["light", "dark", "system"], 
      default: "system" 
    },
    notifications: {
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      sound: { type: Boolean, default: true },
    },
    privacy: {
      showLastSeen: { type: Boolean, default: true },
      showReadReceipts: { type: Boolean, default: true },
    }
  },
  { timestamps: true, minimize: true }
);

module.exports = mongoose.model("Settings", settingsSchema);