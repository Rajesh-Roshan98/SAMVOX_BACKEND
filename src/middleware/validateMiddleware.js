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
    // Bypasses the "Empty Box" error for pure file uploads.
    // If Multer successfully attached a file, but no text fields were sent,
    // we skip body validation so the valid file upload isn't accidentally blocked!
    if (source === "body" && (req.file || (req.files && req.files.length > 0)) && Object.keys(req.body).length === 0) {
      return next();
    }

    // abortEarly: false ensures we return ALL errors at once
    // 🔥 UPDATED: Dynamically checks req.body, req.query, or req.params based on the source
    const { error } = schema.validate(req[source], { abortEarly: false });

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

    next();
  };
};

module.exports = validateRequest;