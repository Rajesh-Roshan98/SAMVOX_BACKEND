/**
 * Generic middleware to validate request bodies against a Joi schema.
 * @param {Object} schema - The Joi validation schema
 */
const validateRequest = (schema) => {
  return (req, res, next) => {
    // abortEarly: false ensures we return ALL errors at once, not just the first one it finds
    const { error } = schema.validate(req.body, { abortEarly: false });

    if (error) {
      // Extract the clean messages and format them into a single string or array
      const errorMessage = error.details.map((detail) => detail.message.replace(/"/g, "")).join(", ");
      
      return res.status(400).json({
        success: false,
        message: "Validation Error",
        errors: errorMessage,
      });
    }

    next();
  };
};

module.exports = validateRequest;