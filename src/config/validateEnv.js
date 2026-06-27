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