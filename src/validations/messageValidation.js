const Joi = require("joi");
const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/).message("Invalid ID format");

const messageValidation = {
  sendMessageSchema: Joi.object({
    targetId: objectId.required(),
    targetModel: Joi.string().valid("Chat", "Group").required(),
    type: Joi.string().valid("text", "image", "video", "file").default("text"),
    
    // Content is required ONLY if the type is "text"
    content: Joi.string().when("type", {
      is: "text",
      then: Joi.required().messages({ "string.empty": "Message cannot be empty" }),
      otherwise: Joi.optional().allow(""),
    }),
    
    mediaUrl: Joi.string().uri().optional(),
  }),
};

module.exports = messageValidation;