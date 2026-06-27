const envConfig = require("./envConfig");

// Supports multiple origins (e.g., local dev and production Vercel)
// 🔥 IMPROVEMENT: Added .trim() to prevent whitespace issues from .env
const allowedOrigins = envConfig.clientUrl
  .split(",")
  .map(origin => origin.trim());

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // 🔥 IMPROVEMENT: Cleaner .includes() syntax
    if (allowedOrigins.includes(origin) || envConfig.nodeEnv === "development") {
      callback(null, true);
    } else {
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true, // Crucial for sending cookies (Refresh Tokens)
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
};

module.exports = corsOptions;