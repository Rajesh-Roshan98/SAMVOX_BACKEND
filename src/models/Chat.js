const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
  {
    // For 1-on-1 chats, this array will always contain exactly 2 User IDs
    participants: { 
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      required: true 
    },
    lastMessage: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
  },
  { 
    timestamps: true, 
    versionKey: false // Keeps documents as small as possible
  }
);

// Optimize loading a user's 1-on-1 inbox
chatSchema.index({ participants: 1 });

module.exports = mongoose.model("Chat", chatSchema);