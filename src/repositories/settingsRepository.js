/**
 * @file settingsRepository.js
 * @description Encapsulates all database operations for the Settings collection.
 * Uses atomic $set updates with MongoDB dot-notation to prevent sub-document field overwrites.
 */

const Settings = require("../models/Settings");
const { APP_CONSTANTS } = require("../constants");

/**
 * Transforms an object into MongoDB dot-notation for atomic partial updates.
 * Example: { theme: "dark" } -> { "appearance.theme": "dark" }
 */
const buildDotNotationUpdate = (sectionPrefix, data = {}) => {
  const updateFields = {};
  for (const [key, value] of Object.entries(data)) {
    if (value !== undefined) {
      updateFields[`${sectionPrefix}.${key}`] = value;
    }
  }
  return updateFields;
};

const SettingsRepository = {
  // ==========================================
  // CORE LOGIC & LOOKUPS
  // ==========================================

  // --- Utility Lookups ---
  /**
   * Retrieves user settings by userId.
   * Self-healing: Automatically creates a default record if none exists.
   */
  findByUserId: async (userId) => {
    let settings = await Settings.findOne({ userId });

    if (!settings) {
      settings = await SettingsRepository.createDefaultSettings(userId);
    }

    return settings;
  },

  /**
   * Creates a new Settings document with baseline defaults.
   */
  createDefaultSettings: async (userId) => {
    return await Settings.create({
      userId,
      ...APP_CONSTANTS.DEFAULTS.SETTINGS,
    });
  },

  /**
   * Checks whether a user settings record exists without fetching full document payload.
   */
  existsByUserId: async (userId) => {
    const count = await Settings.countDocuments({ userId });
    return count > 0;
  },

  // ==========================================
  // 🔥 NEW: Settings Module Updates (Phase 1 & 2)
  // ==========================================

  // --- Atomic Section Updates ---
  /**
   * Atomically updates Privacy settings.
   */
  updatePrivacy: async (userId, privacyData) => {
    const updateFields = buildDotNotationUpdate("privacy", privacyData);
    return await Settings.findOneAndUpdate(
      { userId },
      { $set: updateFields },
      { new: true, runValidators: true, upsert: true }
    );
  },

  /**
   * Atomically updates Notification settings.
   */
  updateNotifications: async (userId, notificationData) => {
    const updateFields = buildDotNotationUpdate("notifications", notificationData);
    return await Settings.findOneAndUpdate(
      { userId },
      { $set: updateFields },
      { new: true, runValidators: true, upsert: true }
    );
  },

  /**
   * Atomically updates Chat settings.
   */
  updateChat: async (userId, chatData) => {
    const updateFields = buildDotNotationUpdate("chat", chatData);
    return await Settings.findOneAndUpdate(
      { userId },
      { $set: updateFields },
      { new: true, runValidators: true, upsert: true }
    );
  },

  /**
   * Atomically updates Appearance settings.
   */
  updateAppearance: async (userId, appearanceData) => {
    const updateFields = buildDotNotationUpdate("appearance", appearanceData);
    return await Settings.findOneAndUpdate(
      { userId },
      { $set: updateFields },
      { new: true, runValidators: true, upsert: true }
    );
  },

  /**
   * Atomically updates Security settings.
   */
  updateSecurity: async (userId, securityData) => {
    const updateFields = buildDotNotationUpdate("security", securityData);
    return await Settings.findOneAndUpdate(
      { userId },
      { $set: updateFields },
      { new: true, runValidators: true, upsert: true }
    );
  },

  /**
   * Atomically updates Data & Storage settings.
   */
  updateDataAndStorage: async (userId, dataStorageData) => {
    const updateFields = buildDotNotationUpdate("dataAndStorage", dataStorageData);
    return await Settings.findOneAndUpdate(
      { userId },
      { $set: updateFields },
      { new: true, runValidators: true, upsert: true }
    );
  },

  // --- Reset & Deletion ---
  /**
   * Restores all user settings to system defaults.
   */
  resetToDefaults: async (userId) => {
    return await Settings.findOneAndUpdate(
      { userId },
      { $set: APP_CONSTANTS.DEFAULTS.SETTINGS },
      { new: true, runValidators: true, upsert: true }
    );
  },

  /**
   * Permanently deletes user settings (Used during Account Deletion).
   */
  deleteByUserId: async (userId) => {
    return await Settings.findOneAndDelete({ userId });
  },

  // ==========================================
  // 🔥 FUTURE PROJECTIONS (High Performance)
  // ==========================================

  // --- Sub-document Fetching ---
  /**
   * HIGH-PERFORMANCE PRIVACY CHECK:
   * Fetches ONLY the privacy section when another user checks profile photo,
   * last seen, or group invite permissions. Saves RAM & Mongo network traffic.
   */
  getPrivacySettingsOnly: async (userId) => {
    const result = await Settings.findOne({ userId }).select("privacy").lean();
    return result?.privacy || null;
  },

  /**
   * HIGH-PERFORMANCE NOTIFICATION CHECK:
   * Fetches ONLY notification toggles for background BullMQ jobs.
   */
  getNotificationSettingsOnly: async (userId) => {
    const result = await Settings.findOne({ userId }).select("notifications").lean();
    return result?.notifications || null;
  },

  /**
   * HIGH-PERFORMANCE SECURITY CHECK:
   * Fetches ONLY security settings during login or session checks.
   */
  getSecuritySettingsOnly: async (userId) => {
    const result = await Settings.findOne({ userId }).select("security").lean();
    return result?.security || null;
  },

  /**
   * BATCH PRIVACY QUERY (Future Need):
   * Retrieves privacy settings for multiple user IDs in a single database roundtrip.
   * Used when displaying a list of search results or group participants.
   */
  findPrivacySettingsByUserIds: async (userIds) => {
    return await Settings.find({ userId: { $in: userIds } })
      .select("userId privacy")
      .lean();
  }
};

module.exports = SettingsRepository;