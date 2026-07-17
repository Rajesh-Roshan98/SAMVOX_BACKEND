const mongoose = require("mongoose");
const { APP_CONSTANTS } = require("../constants");

const groupSchema = new mongoose.Schema(
  {
    name: { 
      type: String, 
      required: true, 
      trim: true, 
      maxLength: 100 
    },
    description: { 
      type: String, 
      trim: true, 
      maxLength: 255 
    },
    avatar: { 
      type: String, 
      default: "",
      maxLength: APP_CONSTANTS.VALIDATION.AVATAR_URL_MAX_LENGTH // 🔥 Secures the group icon URL 
    }, // URL to Cloudinary
    
    // Role management
    creator: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true 
    },
    admins: { 
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], 
      default: undefined 
    },
    members: [{ 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User" 
    }],
    
    // Quick reference for the inbox view
    lastMessage: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "Message" 
    },
    
    // Settings
    isPublic: { 
      type: Boolean, 
      default: false 
    }, // If true, anyone can join via link
  },
  { 
    timestamps: true, 
    versionKey: false, // Saves bytes per document
    minimize: true     // Drops empty objects automatically
  }
);

// Optional: Index for quickly finding all groups a user is part of
groupSchema.index({ members: 1 });

module.exports = mongoose.model("Group", groupSchema);