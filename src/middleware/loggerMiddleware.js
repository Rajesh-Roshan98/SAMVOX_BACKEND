const morgan = require("morgan");
const logger = require("../config/loggerConfig");

/**
 * Stream object that Morgan uses to write to Winston.
 * This bridges the Express HTTP logger (Morgan) with our custom application logger (Winston).
 */
const stream = {
  write: (message) => {
    // Use the 'info' level in Winston, trimming the newline Morgan automatically adds
    logger.info(message.trim());
  },
};

// Define a custom Morgan format for development (concise and readable for debugging)
const devFormat = ":method :url :status :response-time ms - :res[content-length]";

// Define a rigorous format for production (includes IP addresses for security audits)
const prodFormat = ":remote-addr - :method :url :status :res[content-length] - :response-time ms";

/**
 * HTTP Request Logger Middleware.
 * Automatically adapts its logging detail based on the current environment.
 */
const morganMiddleware = morgan(
  process.env.NODE_ENV === "production" ? prodFormat : devFormat,
  { stream,
    skip: (req, res) => req.url === '/health' // 🔥 Ignores health check pings! 
  }
);

module.exports = morganMiddleware;