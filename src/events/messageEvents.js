const mongoose = require("mongoose");
const eventBus = require("./eventBus");
const logger = require("../config/loggerConfig");

/**
 * Triggered when a new message is saved to the database.
 */
eventBus.on("message:new", async (message) => {
  try {
    // Dynamically grab either the Chat or Group model based on the message
    const TargetModel = mongoose.model(message.targetModel);
    
    // Update the inbox to show this as the most recent message
    await TargetModel.findByIdAndUpdate(
      message.targetId,
      { lastMessage: message._id },
      { new: true }
    );
    
  } catch (error) {
    logger.error(`❌ Error updating lastMessage for ${message.targetModel}: ${error.message}`);
  }
});

module.exports = eventBus;