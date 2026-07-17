const mongoose = require("mongoose");
const { APP_CONSTANTS, MESSAGE_TYPES } = require("../constants");

const messageSchema = new mongoose.Schema(
  {
    // 🔥 DYNAMIC REFERENCE: Message can belong to EITHER a Chat or a Group
    targetId: { 
      type: mongoose.Schema.Types.ObjectId, 
      required: true, 
      refPath: "targetModel" 
    },
    targetModel: { 
      type: String, 
      required: true, 
      enum: ["Chat", "Group"] 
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
    mediaUrl: { 
      type: String,
      maxLength: APP_CONSTANTS.VALIDATION.ATTACHMENT_URL_MAX_LENGTH // 🔥 Secures the Cloudinary URL 
    }, 

    // 🔥 NEW: The Backpack to hold the Upload Module's extra data!
    mediaDetails: {
      fileName: { type: String },
      mimeType: { type: String },
      size: { type: Number },
      duration: { type: Number } // Used specifically for voice notes
    },
    
    readBy: { 
      type: [{ type: mongoose.Schema.Types.ObjectId, 
        ref: "User" }], 
        default: undefined 
      },
    isEdited: { 
      type: Boolean, 
      default: false 
    },
  },
  { 
    timestamps: true, 
    versionKey: false, 
    minimize: true 
  }
);

// Compound index to quickly load messages for ANY specific chat or group, sorted by time
messageSchema.index({ targetId: 1, createdAt: -1 });

module.exports = mongoose.model("Message", messageSchema);