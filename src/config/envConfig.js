require("dotenv").config();

const nodeEnv = (process.env.NODE_ENV || "development").trim().toLowerCase();

// Centralized source of truth for all environment variables
const envConfig = {
  // Core Server
  port: parseInt(process.env.PORT, 10),
  nodeEnv,
  isProduction: nodeEnv === "production",
  isDevelopment: nodeEnv === "development",
  isTest: nodeEnv === "test",
  clientUrl: process.env.CLIENT_URL,
  serverUrl: process.env.SERVER_URL,
  appVersion: process.env.npm_package_version,
  
  // Databases & Cache
  dbUrl: process.env.DB_URL, // 🔥 Fixed: Matched to your .env.example
  redisUrl: process.env.REDIS_URL,
  redisEnabled: process.env.USE_REDIS === "true", // 🔥 Fixed: Corrected the boolean logic!
  
  // Security & Cryptography
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
  },
  encryptionKey: process.env.ENCRYPTION_KEY,
  csrfHmacSecret: process.env.CSRF_HMAC_SECRET,
  
  // File Storage Factory
  storageProvider: process.env.STORAGE_PROVIDER,
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },

  // Email Dispatch (BullMQ / Gmail API / SMTP)
  email: {
    smtpHost: process.env.SMTP_HOST,
    smtpPort: parseInt(process.env.SMTP_PORT, 10),
    smtpUser: process.env.SMTP_USER,
    smtpPass: process.env.SMTP_PASS,
    fromEmail: process.env.FROM_EMAIL,
    fromName: process.env.FROM_NAME,
    gmailClientId: process.env.GMAIL_CLIENT_ID || "",
    gmailClientSecret: process.env.GMAIL_CLIENT_SECRET || "",
    gmailRefreshToken: process.env.GMAIL_REFRESH_TOKEN || "",
  },

  // Social OAuth Providers (Phase 3)
  oauth: {
    googleClientId: process.env.GOOGLE_CLIENT_ID || "",
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    githubClientId: process.env.GITHUB_CLIENT_ID || "",
    githubClientSecret: process.env.GITHUB_CLIENT_SECRET || "",
    redirectUri:
      process.env.OAUTH_REDIRECT_URI ||
      (process.env.SERVER_URL ? `${process.env.SERVER_URL.replace(/\/+$/, "")}/api/v1/auth/google/callback` : ""),
  },

  // Application Feature Flags
  features: {
    enableCache: process.env.ENABLE_CACHE === "true",
    enableEmails: process.env.ENABLE_EMAILS === "true",
    enableEmailVerification: process.env.ENABLE_EMAIL_VERIFICATION === "true",
    enablePushNotifications: process.env.ENABLE_PUSH_NOTIFICATIONS === "true",
    globalMaintenance: process.env.MAINTENANCE_MODE === "true",
    maintenanceDisabledModules: process.env.MAINTENANCE_DISABLED_MODULES || "", // e.g., "chat,uploads"
    maintenanceDisabledEndpoints: process.env.MAINTENANCE_DISABLED_ENDPOINTS || "", // 🔥 NEW: e.g., "GET:/api/v1/settings/contact"
    enable2FA: process.env.ENABLE_2FA === "true",
    enableOAuth: process.env.ENABLE_OAUTH === "true",
  }
};

module.exports = envConfig;