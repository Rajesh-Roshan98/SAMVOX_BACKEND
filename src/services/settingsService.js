const SettingsRepository = require("../repositories/settingsRepository");

const SettingsService = {
  getSettings: async (userId) => {
    const settings = await SettingsRepository.findByUserId(userId);
    if (!settings) throw { statusCode: 404, message: "Settings not found" };
    return settings;
  },

  updateSettings: async (userId, settingsData) => {
    const updatedSettings = await SettingsRepository.updateSettings(userId, settingsData);
    if (!updatedSettings) throw { statusCode: 404, message: "Failed to update settings" };
    return updatedSettings;
  }
};

module.exports = SettingsService;