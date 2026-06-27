const Joi = require("joi");

const userValidation = {
  searchSchema: Joi.object({
    query: Joi.string().min(1).max(50).required().messages({
      "string.empty": "Search query cannot be empty",
    }),
    limit: Joi.number().integer().min(1).max(50).optional(),
  }),
};

module.exports = userValidation;