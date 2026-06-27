const eventBus = require("./eventBus");
const Settings = require("../models/Settings");
const logger = require("../config/loggerConfig");
// const emailService = require("../services/emailService"); // Uncomment when ready

/**
 * Triggered immediately after a user successfully registers.
 */
eventBus.on("user:registered", async (user) => {
  try {
    // 1. Create default settings for the new user
    await Settings.create({ user: user._id });
    logger.info(`✅ Default settings created for user: ${user._id}`);

    // 2. Fire off the welcome email (or OTP verification email) in the background
    // await emailService.sendWelcomeEmail(user.email, user.firstName);
    
  } catch (error) {
    logger.error(`❌ Error in user:registered event: ${error.message}`);
  }
});

/**
 * Triggered when a user requests a password reset.
 */
eventBus.on("user:password_reset_requested", async ({ email, otp }) => {
  try {
    // await emailService.sendPasswordResetEmail(email, otp);
    logger.info(`📧 Password reset email queued for: ${email}`);
  } catch (error) {
    logger.error(`❌ Error in user:password_reset_requested event: ${error.message}`);
  }
});

module.exports = eventBus;