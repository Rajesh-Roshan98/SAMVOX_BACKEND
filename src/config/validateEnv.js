const envConfig = require("./envConfig");


const validateEnv = () => {
  // 1. Core Required Variables (Must exist for the app to boot)
  const requiredVariables = [
    { key: "DB_URL", value: envConfig.dbUrl }, // 🔥 Fixed to match new config
    { key: "CLIENT_URL", value: envConfig.clientUrl }, // 🔥 Critical for secure CORS
    { key: "JWT_ACCESS_SECRET", value: envConfig.jwt.accessSecret },
    { key: "JWT_REFRESH_SECRET", value: envConfig.jwt.refreshSecret },
    { key: "ENCRYPTION_KEY", value: envConfig.encryptionKey }, // 🔥 Critical for secure payloads
  ];

  // 2. Conditional: Redis (Triggers if caching or queues are enabled)
  if (envConfig.redisEnabled) {
    requiredVariables.push({ key: "REDIS_URL", value: envConfig.redisUrl });
  }

  // 3. Conditional: Cloudinary
  if (envConfig.storageProvider === "cloudinary") {
    requiredVariables.push(
      { key: "CLOUDINARY_CLOUD_NAME", value: envConfig.cloudinary.cloudName },
      { key: "CLOUDINARY_API_KEY", value: envConfig.cloudinary.apiKey },
      { key: "CLOUDINARY_API_SECRET", value: envConfig.cloudinary.apiSecret }
    );
  }

  // 4. Conditional: Email Dispatch
  if (envConfig.features.enableEmails) {
    requiredVariables.push(
      { key: "SMTP_HOST", value: envConfig.email.smtpHost },
      { key: "SMTP_USER", value: envConfig.email.smtpUser },
      { key: "SMTP_PASS", value: envConfig.email.smtpPass },
      { key: "FROM_EMAIL", value: envConfig.email.fromEmail }
    );
  }

  const missingVariables = requiredVariables.filter((env) => !env.value);

  if (missingVariables.length > 0) {
    const missingKeys = missingVariables.map((env) => env.key).join(", ");
    console.error(`❌ FATAL ERROR: Missing required environment variables: [${missingKeys}]`);
    process.exit(1); // Stop the server immediately to prevent insecure boots
  }

  // 5. Cryptographic Security Check (AES-256 requirement for crypto/encrypt.js)
  if (envConfig.encryptionKey && envConfig.encryptionKey.length !== 64) {
    console.error("❌ FATAL ERROR: ENCRYPTION_KEY must be exactly a 64-character hex string (32 bytes).");
    process.exit(1);
  }

  // 6. JWT Secret Length Guard (Production Security)
  if (envConfig.nodeEnv === "production") {
    const accessLen = envConfig.jwt.accessSecret?.length || 0;
    const refreshLen = envConfig.jwt.refreshSecret?.length || 0;

    if (accessLen < 32 || refreshLen < 32) {
      console.error("❌ FATAL ERROR: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be at least 32 characters long in production.");
      process.exit(1);
    }
  }

  // 7. SMTP Port Number Safety Check
  if (envConfig.features.enableEmails && isNaN(envConfig.email.smtpPort)) {
    console.error("❌ FATAL ERROR: SMTP_PORT must be a valid integer port number (e.g., 587 or 465).");
    process.exit(1);
  }

  console.log("✅ Environment variables validated successfully.");
};

module.exports = validateEnv;