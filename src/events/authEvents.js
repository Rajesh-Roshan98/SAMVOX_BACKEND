const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Repositories, Queues, and Constants
const SettingsRepository = require("../repositories/settingsRepository");
const { emailQueue } = require("../queues/emailQueue");

// 🔥 UPDATED: Clean import using your new constants barrel file
const { EVENT_CONSTANTS, JOBS } = require("../constants");

/**
 * Registers all authentication-related event listeners to the global bus.
 * @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerAuthEvents = (eventBus) => {

  /**
   * Triggered immediately after a user successfully registers.
   */
  eventBus.onUnique(EVENT_CONSTANTS.AUTH.REGISTERED, async (user) => {
    try {
      // 1. Create default settings using the Repository (No direct DB Models!)
      // Note: Adjust the method name (e.g., .create) based on your repository logic
      await SettingsRepository.createDefaultSettings(user._id);
      logger.info(`✅ Default settings created for user: ${user._id}`);

      // 2. Fire off the welcome email to the background Queue (No direct SMTP calls!)
      // 🔥 UPDATED: Using the strict JOBS constant
      await emailQueue.add(JOBS.WELCOME_EMAIL, {
        to: user.email,
        subject: "Welcome to SAMVOX!",
        // Ideally, you would import and use your welcomeTemplate.js here
        html: `<h1>Welcome to the chat, ${user.firstName || 'User'}!</h1>` 
      });
      logger.info(`📧 Welcome email queued for: ${user.email}`);
      
    } catch (error) {
      logger.error(`❌ Error in AUTH.REGISTERED event: ${error?.message || String(error)}`);
    }
  });

  /**
   * Triggered when a user requests a password reset.
   */
  eventBus.onUnique(EVENT_CONSTANTS.AUTH.PASSWORD_RESET_REQUESTED, async ({ email, otp }) => {
    try {
      // Instantly pass the task to BullMQ and free up the Node thread
      // 🔥 UPDATED: Using the strict JOBS constant
      await emailQueue.add(JOBS.PASSWORD_RESET_EMAIL, {
        to: email,
        subject: "Your Password Reset OTP",
        // Ideally, you would import and use your otpTemplate.js here
        html: `<p>Your password reset OTP is: <b>${otp}</b></p>` 
      });
      logger.info(`📧 Password reset email queued for: ${email}`);

    } catch (error) {
      logger.error(`❌ Error in AUTH.PASSWORD_RESET_REQUESTED event: ${error?.message || String(error)}`);
    }
  });

};

// 🔥 Export the registration function instead of the bus itself
module.exports = registerAuthEvents;