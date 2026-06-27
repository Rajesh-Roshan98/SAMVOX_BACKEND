const EventEmitter = require("events");

// Create a singleton instance
const eventBus = new EventEmitter();

// Optional: Increase the max listeners if your app grows massive to prevent memory leak warnings
eventBus.setMaxListeners(20);

module.exports = eventBus;