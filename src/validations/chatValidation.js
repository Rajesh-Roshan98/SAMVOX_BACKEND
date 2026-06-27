const Joi = require("joi");

// Reusable MongoDB ObjectId validator
const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/).message("Invalid ID format");

const chatValidation = {
  createChatSchema: Joi.object({
    participantId: objectId.required(),
  }),
};

module.exports = chatValidation;