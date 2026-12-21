const logger = require("../config/loggerConfig");
const eventBus = require("./eventBus");

// Import the registration functions from your domain event files
const registerAuthEvents = require("./authEvents");
const registerMessageEvents = require("./messageEvents");
const registerNotificationEvents = require("./notificationEvents");
const registerGroupEvents = require("./groupEvents");
const registerChatEvents = require("./chatEvents");
const registerUserEvents = require("./userEvents");
const registerSettingsEvents = require("./settingsEvents");
const registerSessionEvents = require("./sessionEvents");
const registerContactEvents = require("./contactEvents");


/**
 * Bootstraps the Event-Driven Architecture.
 * Plugs all domain-specific event listeners into the global event bus.
 * This should be called exactly once during server startup (e.g., in app.js or index.js).
 */
const initializeEvents = () => {
  try {
    logger.info("🔌 Initializing Event-Driven Architecture...");

    // Register all listeners
    registerAuthEvents(eventBus);
    registerMessageEvents(eventBus);
    registerNotificationEvents(eventBus);
    registerGroupEvents(eventBus);
    registerChatEvents(eventBus);
    registerUserEvents(eventBus);
    registerSettingsEvents(eventBus);
    registerSessionEvents(eventBus);
    registerContactEvents(eventBus);


    logger.info("✅ All Event Listeners registered successfully.");
  } catch (error) {
    logger.error(`❌ Failed to initialize Event Listeners: ${error?.message || String(error)}`);
    // Depending on your strictness, you might want to throw the error here 
    // to prevent the server from starting with a broken event system.
    throw error;
  }
};

module.exports = initializeEvents;