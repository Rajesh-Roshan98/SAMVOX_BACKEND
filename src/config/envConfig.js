require("dotenv").config();

// Centralized source of truth for all environment variables
const envConfig = {
  // Core Server
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  clientUrl: process.env.CLIENT_URL || "http://localhost:3000",
  
  // Databases & Cache
  dbUrl: process.env.DB_URL, // 🔥 Fixed: Matched to your .env.example
  redisUrl: process.env.REDIS_URL,
  redisEnabled: process.env.USE_REDIS === "true", // 🔥 Fixed: Corrected the boolean logic!
  
  // Security & Cryptography
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  },
  encryptionKey: process.env.ENCRYPTION_KEY,
  
  // File Storage Factory
  storageProvider: process.env.STORAGE_PROVIDER || "cloudinary",
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },

  // Email Dispatch (BullMQ)
  email: {
    smtpHost: process.env.SMTP_HOST,
    smtpPort: parseInt(process.env.SMTP_PORT, 10) || 587,
    smtpUser: process.env.SMTP_USER,
    smtpPass: process.env.SMTP_PASS,
    fromEmail: process.env.FROM_EMAIL,
    fromName: process.env.FROM_NAME,
  },

  // Application Feature Flags
  features: {
    enableCache: process.env.ENABLE_CACHE === "true",
    enableEmails: process.env.ENABLE_EMAILS === "true",
    enableEmailVerification: process.env.ENABLE_EMAIL_VERIFICATION === "true", // 🔥 Added
    enablePushNotifications: process.env.ENABLE_PUSH_NOTIFICATIONS === "true", // 🔥 Added
    maintenanceMode: process.env.MAINTENANCE_MODE === "true", // 🔥 Added
    maintenanceDisabledModules: process.env.MAINTENANCE_DISABLED_MODULES || "", // e.g., "chat,uploads"
  }
};

module.exports = envConfig;