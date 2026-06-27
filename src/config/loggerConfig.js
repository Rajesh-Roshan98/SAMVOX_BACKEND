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

// If we're not in production, also log to the console with colors
if (envConfig.nodeEnv !== "production") {
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(winston.format.colorize(), customFormat),
    })
  );
}

module.exports = logger;