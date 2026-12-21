const envConfig = require("./envConfig");

// 🔥 Parse the disabled modules string into a clean, searchable array
const disabledModules = envConfig.features.maintenanceDisabledModules
  .split(",")
  .map(mod => mod.trim().toLowerCase());

// 🔥 NEW: Parse disabled endpoints into an array of uppercase "METHOD:PATH" strings
const disabledEndpoints = envConfig.features.maintenanceDisabledEndpoints
  .split(",")
  .map(endpoint => endpoint.trim().toUpperCase())
  .filter(Boolean);

// Feature flags allow you to turn features on/off without changing core logic
const features = {
  ...envConfig.features,
  
  // 🔥 NEW: Expose parsed endpoints array for middleware checks
  disabledEndpoints,

  // Your brilliant auto-disable logic, kept perfectly intact!
  enableMediaUploads: !!envConfig.cloudinary.cloudName, 

  // 🔥 Read directly from .env via envConfig
  enable2FA: envConfig.features.enable2FA ?? false,
  enableOAuth: envConfig.features.enableOAuth ?? false,

  // 🔥 NEW: The Surgical Feature Toggles Map (The Scalpel)
  // If a module's name is in the .env string, it evaluates to `true` (Maintenance Active)
  modules: {
    auth: disabledModules.includes("auth"),
    sessions: disabledModules.includes("sessions"),
    profile: disabledModules.includes("profile"),
    chats: disabledModules.includes("chats"),
    uploads: disabledModules.includes("uploads"),
    messages: disabledModules.includes("messages"),
    groups: disabledModules.includes("groups"),
    users: disabledModules.includes("users"),
    settings: disabledModules.includes("settings"),
    notifications: disabledModules.includes("notifications"),
    contacts: disabledModules.includes("contacts"),
  }
};

module.exports = features;