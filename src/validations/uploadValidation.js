const Joi = require("joi");

const uploadValidation = {
  // Used if the frontend sends cropping data alongside the avatar image
  avatarMetadataSchema: Joi.object({
    cropX: Joi.number().integer().min(0).optional(),
    cropY: Joi.number().integer().min(0).optional(),
    cropWidth: Joi.number().integer().min(10).optional(),
    cropHeight: Joi.number().integer().min(10).optional(),
  }),
};

module.exports = uploadValidation;