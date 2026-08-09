const EventEmitter = require("events");
const logger = require("../config/loggerConfig");
const {EVENT_CONSTANTS} = require("../constants");

// Create a singleton instance
const eventBus = new EventEmitter();

// Optional: Increase the max listeners if your app grows massive to prevent memory leak warnings
eventBus.setMaxListeners(20);

// 🔥 CRUCIAL SAFETY NET 1: Catch custom system errors
eventBus.on(EVENT_CONSTANTS.SYSTEM.ERROR, (error) => {
  logger.error(`🔥 Global EventBus Error: ${error?.message || String(error)}`);
});

// 🔥 CRUCIAL SAFETY NET 2: Catch native Node.js unhandled errors
// By default, if any code emits an "error" event and nothing is listening, Node.js will instantly crash.
eventBus.on("error", (error) => {
  logger.error(`⚠️ Unhandled Native EventEmitter Error: ${error?.message || String(error)}`);
});

/**
 * Custom wrapper to guarantee only ONE active listener exists for an event.
 * Automatically clears previous listeners to prevent duplicate triggers during HMR/reloads.
 */
eventBus.onUnique = function (event, listener) {
  this.removeAllListeners(event);
  return this.on(event, listener);
};

module.exports = eventBus;