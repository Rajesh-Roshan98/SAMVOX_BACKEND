const winston = require("winston");
const path = require("path"); // 🔥 REQUIRED: For absolute path mapping
const envConfig = require("./envConfig");

const customFormat = winston.format.combine(
  winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ level, message, timestamp, stack }) => {
    return `${timestamp} [${level.toUpperCase()}]: ${stack || message}`;
  })
);

const logger = winston.createLogger({
  level: envConfig.nodeEnv === "development" ? "debug" : "info",
  format: customFormat,
  transports: [
    // 🔥 FIX: Guarantees the file goes to backend/logs/error.log
    new winston.transports.File({ 
      filename: path.join(__dirname, "../../logs/error.log"), 
      level: "error" 
    }),
    // 🔥 FIX: Guarantees the file goes to backend/logs/combined.log
    new winston.transports.File({ 
      filename: path.join(__dirname, "../../logs/combined.log") 
    }),
  ],
});

// Always log to Console (stdout/stderr) so cloud platforms like Render capture production logs
logger.add(
  new winston.transports.Console({
    format:
      envConfig.nodeEnv === "production"
        ? customFormat
        : winston.format.combine(winston.format.colorize(), customFormat),
  })
);

module.exports = logger;

// A Quick "Phase 2" Thought (No action needed right now)
// This file is completely perfect for Phase 1. When your app goes fully live and you have thousands of users chatting, combined.log will grow to be gigabytes in size. In Phase 2, you might want to install a package called winston-daily-rotate-file. It automatically creates a new log file every day (e.g., combined-2026-07-08.log) and deletes logs older than 14 days so your server's hard drive doesn't fill up.

// You absolutely do not need to do this right now, but it's a good architectural note to keep in your back pocket!