const logger = require("../config/loggerConfig");

// 🔥 Enterprise Upgrades: Using Queues and Constants
const { emailQueue } = require("../queues/emailQueue");
const { EVENT_CONSTANTS, JOBS } = require("../constants");

/**
- Registers all contact-related event listeners to the global bus.
- Handles background tasks like support inbox notification emails
- and sender auto-reply confirmations.
- @param {EventEmitter} eventBus - The singleton event bus instance
 */
const registerContactEvents = (eventBus) => {

  /**
- ==========================================
- 🔥 Phase 1: Contact Inquiry Lifecycle
- ==========================================
   */

  eventBus.onUnique(EVENT_CONSTANTS.CONTACT.INQUIRY_SUBMITTED, async (payload) => {
    try {
      // payload expects: { inquiryId, name, email, subject, message, ipAddress }
      const tasks = [];

      // 1. Queue internal support inbox notification email
      if (JOBS.CONTACT_INQUIRY_EMAIL) {
        tasks.push(
          emailQueue.add(JOBS.CONTACT_INQUIRY_EMAIL, {
            inquiryId: payload.inquiryId,
            name: payload.name,
            email: payload.email,
            subject: payload.subject,
            message: payload.message,
            ipAddress: payload.ipAddress || "Unknown IP",
            timestamp: new Date(),
          })
        );
      }

      // 2. Queue sender auto-reply confirmation email
      if (payload?.email && JOBS.CONTACT_AUTOREPLY_EMAIL) {
        tasks.push(
          emailQueue.add(JOBS.CONTACT_AUTOREPLY_EMAIL, {
            email: payload.email,
            name: payload.name || "User",
            subject: payload.subject,
            timestamp: new Date(),
          })
        );
      }

      if (tasks.length > 0) {
        await Promise.all(tasks);
      }

      logger.info(`📨 CONTACT.INQUIRY_SUBMITTED event processed for ${payload?.email} (${payload?.inquiryId})`);
    } catch (error) {
      logger.error(`❌ Error in CONTACT.INQUIRY_SUBMITTED event: ${error?.message || String(error)}`);
    }
  });

};

module.exports = registerContactEvents;