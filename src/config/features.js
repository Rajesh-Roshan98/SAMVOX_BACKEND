const envConfig = require("./envConfig");

// 🔥 NEW: Parse the disabled modules string into a clean, searchable array
const disabledModules = envConfig.features.maintenanceDisabledModules
  .split(",")
  .map(mod => mod.trim().toLowerCase());

// Feature flags allow you to turn features on/off without changing core logic
const features = {
  ...envConfig.features, // Automatically pulls in enableCache, globalMaintenance, etc.
  
  // Your brilliant auto-disable logic, kept perfectly intact!
  enableMediaUploads: !!envConfig.cloudinary.cloudName, 

  // 🔥 NEW: The Surgical Feature Toggles Map (The Scalpel)
  // If a module's name is in the .env string, it evaluates to `true` (Maintenance Active)
  modules: {
    auth: disabledModules.includes("auth"),
    profile: disabledModules.includes("profile"),
    chat: disabledModules.includes("chat"),
    uploads: disabledModules.includes("uploads"),
    notifications: disabledModules.includes("notifications"),
  }
};

module.exports = features;