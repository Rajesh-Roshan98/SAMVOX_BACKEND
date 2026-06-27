const Settings = require("../models/Settings");

const SettingsRepository = {
  createDefaultSettings: async (userId) => {
    return await Settings.create({ user: userId });
  },

  findByUserId: async (userId) => {
    return await Settings.findOne({ user: userId }).lean();
  },

  updateSettings: async (userId, updateData) => {
    return await Settings.findOneAndUpdate(
      { user: userId }, 
      updateData, 
      { new: true, lean: true }
    );
  }
};

module.exports = SettingsRepository;