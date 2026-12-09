const envConfig = require("./envConfig");


const validateEnv = () => {
  // 1. Core Required Variables (Must exist for the app to boot)
  const requiredVariables = [
    { key: "PORT", value: envConfig.port },
    { key: "NODE_ENV", value: envConfig.nodeEnv },
    { key: "CLIENT_URL", value: envConfig.clientUrl },
    { key: "SERVER_URL", value: envConfig.serverUrl },
    { key: "DB_URL", value: envConfig.dbUrl },
    { key: "JWT_ACCESS_SECRET", value: envConfig.jwt.accessSecret },
    { key: "JWT_REFRESH_SECRET", value: envConfig.jwt.refreshSecret },
    { key: "JWT_ACCESS_EXPIRES_IN", value: envConfig.jwt.accessExpiresIn },
    { key: "JWT_REFRESH_EXPIRES_IN", value: envConfig.jwt.refreshExpiresIn },
    { key: "ENCRYPTION_KEY", value: envConfig.encryptionKey },
    { key: "CSRF_HMAC_SECRET", value: envConfig.csrfHmacSecret },
    { key: "STORAGE_PROVIDER", value: envConfig.storageProvider },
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

  // 4. Conditional: Email Dispatch (Gmail REST API over HTTPS or SMTP)
  if (envConfig.features.enableEmails) {
    const hasGmailApi =
      Boolean(envConfig.email.gmailClientId) &&
      Boolean(envConfig.email.gmailClientSecret) &&
      Boolean(envConfig.email.gmailRefreshToken);

    if (hasGmailApi) {
      requiredVariables.push({ key: "FROM_EMAIL", value: envConfig.email.fromEmail });
    } else {
      requiredVariables.push(
        { key: "SMTP_HOST", value: envConfig.email.smtpHost },
        { key: "SMTP_PORT", value: envConfig.email.smtpPort },
        { key: "SMTP_USER", value: envConfig.email.smtpUser },
        { key: "SMTP_PASS", value: envConfig.email.smtpPass },
        { key: "FROM_EMAIL", value: envConfig.email.fromEmail }
      );
    }
  }

  const missingVariables = requiredVariables.filter((env) => !env.value || Number.isNaN(env.value));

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
    const csrfLen = envConfig.csrfHmacSecret?.length || 0;

    if (accessLen < 32 || refreshLen < 32 || csrfLen < 32) {
      console.error("❌ FATAL ERROR: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be at least 32 characters long in production.");
      process.exit(1);
    }
  }

  // 7. Port Number Safety Checks
  if (isNaN(envConfig.port)) {
    console.error("❌ FATAL ERROR: PORT must be a valid integer port number (e.g., 5000).");
    process.exit(1);
  }

  const usesSmtp =
    envConfig.features.enableEmails &&
    !(envConfig.email.gmailClientId && envConfig.email.gmailClientSecret && envConfig.email.gmailRefreshToken);

  if (usesSmtp && isNaN(envConfig.email.smtpPort)) {
    console.error("❌ FATAL ERROR: SMTP_PORT must be a valid integer port number (e.g., 587 or 465).");
    process.exit(1);
  }

  // 8. Maintenance Disabled Endpoints Format Check (Must be METHOD:PATH)
  if (envConfig.features.maintenanceDisabledEndpoints) {
    const endpoints = envConfig.features.maintenanceDisabledEndpoints
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean);

    const validMethods = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"];

    for (const endpoint of endpoints) {
      const colonIndex = endpoint.indexOf(":");
      if (colonIndex === -1) {
        console.error(
          `❌ FATAL ERROR: Invalid endpoint in MAINTENANCE_DISABLED_ENDPOINTS: "${endpoint}". Missing ":" separator.`
        );
        process.exit(1);
      }

      const method = endpoint.slice(0, colonIndex).trim().toUpperCase();
      const path = endpoint.slice(colonIndex + 1).trim();

      if (!validMethods.includes(method) || !path.startsWith("/")) {
        console.error(
          `❌ FATAL ERROR: Invalid endpoint in MAINTENANCE_DISABLED_ENDPOINTS: "${endpoint}". Must follow format "METHOD:/path" (e.g., "GET:/api/v1/settings/contact").`
        );
        process.exit(1);
      }
    }
  }

  console.log("✅ Environment variables validated successfully.");
};

module.exports = validateEnv;