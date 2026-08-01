// 🔥 NEW: Import your error class and constants
const ApiError = require("../utils/ApiError");
const {STATUS_CODES, API_MESSAGES} = require("../constants");

/**
 * Generic middleware to validate request bodies against a Joi schema.
 * @param {Object} schema - The Joi validation schema
 * @param {String} source - The request property to validate ("body", "query", "params"). Defaults to "body".
 */
const validateRequest = (schema, source = "body") => {
  return (req, res, next) => {
    // 🔥 FIXED: The Multer file bypass has been completely removed.
    // Joi will now securely validate every request, even if a file is attached.

    // abortEarly: false ensures we return ALL errors at once
    // 🔥 UPDATED: Dynamically checks req.body, req.query, or req.params based on the source
    // 🔥 CRITICAL FIX: Added 'value' extraction and 'allowUnknown: true' for Joi sanitization support
    const { error, value } = schema.validate(req[source], { 
      abortEarly: false, 
      allowUnknown: true 
    });

    if (error) {
      // 🔥 Extract the clean messages into a neat array
      const errorDetails = error.details.map((detail) => detail.message.replace(/"/g, ""));
      
      // 🔥 Send the error down the waterfall to your Global Error Handler!
      // Notice we pass `errorDetails` as the 3rd parameter (the `errors` array in ApiError)
      return next(
        new ApiError(
          STATUS_CODES.BAD_REQUEST, 
          API_MESSAGES.VALIDATION_ERROR, 
          errorDetails
        )
      );
    }

    // 🔥 REASSIGN the source to the sanitized output so controllers receive the cleaned data
    req[source] = value;

    next();
  };
};

module.exports = validateRequest;