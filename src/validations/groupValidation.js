const Joi = require("joi");
const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/).message("Invalid ID format");

const groupValidation = {
  createGroupSchema: Joi.object({
    name: Joi.string().min(3).max(50).required(),
    description: Joi.string().max(200).optional().allow(""),
    members: Joi.array().items(objectId).min(1).required().messages({
      "array.min": "A group must have at least one additional member",
    }),
    isPublic: Joi.boolean().default(false),
  }),

  updateGroupSchema: Joi.object({
    name: Joi.string().min(3).max(50).optional(),
    description: Joi.string().max(200).optional().allow(""),
    isPublic: Joi.boolean().optional(),
  }).min(1), // Prevents empty update requests

  memberActionSchema: Joi.object({
    userId: objectId.required(),
  }),
};

module.exports = groupValidation;