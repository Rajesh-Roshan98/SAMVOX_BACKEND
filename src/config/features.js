// Feature flags allow you to turn features on/off without changing core logic
const envConfig = require("./envConfig");

const features = {
  enableEmailVerification: process.env.ENABLE_EMAIL_VERIFICATION === "true",
  enableMediaUploads: !!envConfig.cloudinary.cloudName, // Auto-disables if Cloudinary isn't configured
  enablePushNotifications: process.env.ENABLE_PUSH_NOTIFICATIONS === "true",
  maintenanceMode: process.env.MAINTENANCE_MODE === "true",
};

module.exports = features;