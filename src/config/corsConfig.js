const envConfig = require("./envConfig");

// Supports multiple origins (e.g., local dev and production Vercel)
// In production, CLIENT_URL is mandatory and validated by validateEnv.
// In development/test, fallback to http://localhost:3000 if CLIENT_URL is absent.
const defaultDevOrigin = (envConfig.nodeEnv === "development" || envConfig.nodeEnv === "test")
  ? "http://localhost:3000"
  : "";

const rawClientUrl = envConfig.clientUrl || defaultDevOrigin;

const allowedOrigins = rawClientUrl
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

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
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "x-csrf-token",
    "x-device-id",
    "x-device-name",
    "x-request-id",
  ],
  exposedHeaders: ["x-request-id"],
  
  // 🔥 PERF UPGRADE: Cache preflight responses for 24 hours (in seconds)
  // Stops the browser from sending an OPTIONS request before every API call
  maxAge: 86400,
  optionsSuccessStatus: 200 // Some legacy browsers (IE11, various SmartTVs) choke on 204
};

module.exports = corsOptions;