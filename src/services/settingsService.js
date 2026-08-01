const SettingsRepository = require("../repositories/settingsRepository");
const sanitizeData = require("../utils/sanitizeData");
const ApiError = require("../utils/ApiError");
const { STATUS_CODES, API_MESSAGES, ERROR_CODES } = require("../constants");

const SettingsService = {
  getSettings: async (userId) => {
    const settings = await SettingsRepository.findByUserId(userId);
    
    if (!settings) {
      throw new ApiError(
        STATUS_CODES.NOT_FOUND, 
        API_MESSAGES.NOT_FOUND || "Settings not found", 
        [], 
        ERROR_CODES.SETTINGS_001 || "SETTINGS_001"
      );
    }
    
    return settings;
  },

  updateSettings: async (userId, settingsData) => {
    // 🔥 Sanitize: Strip undefined and null keys before DB update
    const cleanedData = sanitizeData.cleanObject(settingsData);

    const updatedSettings = await SettingsRepository.updateSettings(userId, cleanedData);
    
    if (!updatedSettings) {
      throw new ApiError(
        STATUS_CODES.NOT_FOUND, 
        "Failed to update settings", 
        [], 
        ERROR_CODES.SETTINGS_002 || "SETTINGS_002"
      );
    }
    
    return updatedSettings;
  }
};

module.exports = SettingsService;