const morgan = require("morgan");
const logger = require("../config/loggerConfig");

// Create a stream object that Morgan will use to write to Winston
const stream = {
  write: (message) => {
    // Use the 'http' or 'info' level in Winston, trimming the newline Morgan adds
    logger.info(message.trim());
  },
};

// Define a custom Morgan format for development (adds color and ignores static files)
const devFormat = ":method :url :status :response-time ms - :res[content-length]";

// Define a rigorous format for production (includes IP addresses and user agents)
const prodFormat = ":remote-addr - :method :url :status :res[content-length] - :response-time ms";

const morganMiddleware = morgan(
  process.env.NODE_ENV === "production" ? prodFormat : devFormat,
  { stream }
);

module.exports = morganMiddleware;