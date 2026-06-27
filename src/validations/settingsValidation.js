const Joi = require("joi");

const settingsValidation = {
  updateSettingsSchema: Joi.object({
    theme: Joi.string().valid("light", "dark", "system").optional(),
    notifications: Joi.object({
      push: Joi.boolean().optional(),
      email: Joi.boolean().optional(),
      sound: Joi.boolean().optional(),
    }).optional(),
    privacy: Joi.object({
      lastSeen: Joi.boolean().optional(),
      readReceipts: Joi.boolean().optional(),
    }).optional(),
  }).min(1),
};

module.exports = settingsValidation;