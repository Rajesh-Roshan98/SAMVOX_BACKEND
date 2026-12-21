const ApiError = require("../utils/ApiError");
const { STATUS_CODES, ERROR_CODES, API_MESSAGES, APP_CONSTANTS } = require("../constants");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const { CONTACT } = APP_CONSTANTS;

const validateContactSubmission = (req, res, next) => {
  const { name, email, subject, message } = req.body || {};
  const errors = [];

  if (!name || String(name).trim().length < CONTACT.NAME_MIN_LENGTH) {
    errors.push({ field: "name", message: `Please enter your name (at least ${CONTACT.NAME_MIN_LENGTH} characters).` });
  } else if (String(name).trim().length > CONTACT.NAME_MAX_LENGTH) {
    errors.push({ field: "name", message: `Name cannot exceed ${CONTACT.NAME_MAX_LENGTH} characters.` });
  }

  if (!email || !EMAIL_REGEX.test(String(email).trim())) {
    errors.push({ field: "email", message: "Please enter a valid email address." });
  } else if (String(email).trim().length > CONTACT.EMAIL_MAX_LENGTH) {
    errors.push({ field: "email", message: `Email cannot exceed ${CONTACT.EMAIL_MAX_LENGTH} characters.` });
  }

  if (!subject || String(subject).trim().length < CONTACT.SUBJECT_MIN_LENGTH) {
    errors.push({ field: "subject", message: `Subject must be at least ${CONTACT.SUBJECT_MIN_LENGTH} characters.` });
  } else if (String(subject).trim().length > CONTACT.SUBJECT_MAX_LENGTH) {
    errors.push({ field: "subject", message: `Subject cannot exceed ${CONTACT.SUBJECT_MAX_LENGTH} characters.` });
  }

  if (!message || String(message).trim().length < CONTACT.MESSAGE_MIN_LENGTH) {
    errors.push({ field: "message", message: `Message must be at least ${CONTACT.MESSAGE_MIN_LENGTH} characters.` });
  } else if (String(message).trim().length > CONTACT.MESSAGE_MAX_LENGTH) {
    errors.push({ field: "message", message: `Message cannot exceed ${CONTACT.MESSAGE_MAX_LENGTH} characters.` });
  }

  if (errors.length > 0) {
    return next(
      new ApiError(
        STATUS_CODES.BAD_REQUEST,
        API_MESSAGES.VALIDATION_ERROR,
        errors,
        ERROR_CODES.SYS_008
      )
    );
  }

  return next();
};

module.exports = {
  validateContactSubmission,
};