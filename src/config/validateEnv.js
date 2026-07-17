const envConfig = require("./envConfig");

const validateEnv = () => {
  const requiredVariables = [
    { key: "DB_URL", value: envConfig.dbUrl },
    { key: "JWT_ACCESS_SECRET", value: envConfig.jwt.accessSecret },
    { key: "JWT_REFRESH_SECRET", value: envConfig.jwt.refreshSecret },
    { key: "REDIS_URL", value: envConfig.redisUrl },
  ];

  const missingVariables = requiredVariables.filter((env) => !env.value);

  if (missingVariables.length > 0) {
    const missingKeys = missingVariables.map((env) => env.key).join(", ");
    console.error(`❌ FATAL ERROR: Missing required environment variables: ${missingKeys}`);
    process.exit(1); // Stop the server immediately
  }

  console.log("✅ Environment variables validated successfully");
};

module.exports = validateEnv;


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

  // 2. Conditional: Redis
  if (envConfig.useRedis) {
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
      { key: "SMTP_USER", value: envConfig.email.smtpUser },
      { key: "SMTP_PASS", value: envConfig.email.smtpPass }
    );
  }

  const missingVariables = requiredVariables.filter((env) => !env.value);

  if (missingVariables.length > 0) {
    const missingKeys = missingVariables.map((env) => env.key).join(", ");
    console.error(`❌ FATAL ERROR: Missing required environment variables: [${missingKeys}]`);
    process.exit(1); // Stop the server immediately to prevent insecure boots
  }

  console.log("✅ Environment variables validated successfully.");
};

module.exports = validateEnv;