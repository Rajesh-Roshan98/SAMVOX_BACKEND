const crypto = require("crypto");
const ContactDTO = require("../dto/contact.dto");
const ContactRepository = require("../repositories/contactRepository");
const CacheService = require("./cacheService");
const eventBus = require("../events/eventBus");
const ApiError = require("../utils/ApiError");
const logger = require("../config/loggerConfig");
const {
  STATUS_CODES,
  ERROR_CODES,
  EVENT_CONSTANTS,
  APP_CONSTANTS,
  API_MESSAGES,
} = require("../constants");

const EMAIL_COOLDOWN_SECONDS = APP_CONSTANTS.CONTACT.EMAIL_COOLDOWN_SECONDS;
const DUPLICATE_WINDOW_SECONDS = APP_CONSTANTS.CONTACT.DUPLICATE_WINDOW_SECONDS;

const buildPayloadHash = ({ email, subject, message }) =>
  crypto
    .createHash("sha256")
    .update(`${email}|${subject.toLowerCase()}|${message.toLowerCase()}`)
    .digest("hex");

const ContactService = {
  submitInquiry: async (bodyData, requestMetadata = {}) => {
    const cleanData = ContactDTO.submitInquiryDto(bodyData);

    // 1. Silent honeypot drop for bots
    if (cleanData.website) {
      logger.warn(`🤖 Honeypot triggered on /contact from IP: ${requestMetadata.clientIp || "unknown"}`);
      return {
        received: true,
        message: API_MESSAGES.CONTACT_SUBMITTED,
      };
    }

    const payloadHash = buildPayloadHash(cleanData);

    // 2. CacheService cooldown & duplicate check (falls back to MongoDB when Redis is disabled)
    const cacheGuard = await CacheService.checkContactGuards(cleanData.email, payloadHash);

    if (cacheGuard) {
      if (cacheGuard.isDuplicate) {
        throw new ApiError(
          STATUS_CODES.TOO_MANY_REQUESTS,
          API_MESSAGES.CONTACT_DUPLICATE_MESSAGE,
          [],
          ERROR_CODES.CONTACT_002
        );
      }

      if (cacheGuard.isOnCooldown) {
        throw new ApiError(
          STATUS_CODES.TOO_MANY_REQUESTS,
          API_MESSAGES.CONTACT_COOLDOWN_ACTIVE,
          [],
          ERROR_CODES.CONTACT_001
        );
      }
    } else {
      const now = Date.now();
      const [recentEmail, duplicateDoc] = await Promise.all([
        ContactRepository.findRecentByEmail(
          cleanData.email,
          new Date(now - EMAIL_COOLDOWN_SECONDS * 1000)
        ),
        ContactRepository.findDuplicateByHash(
          payloadHash,
          new Date(now - DUPLICATE_WINDOW_SECONDS * 1000)
        ),
      ]);

      if (duplicateDoc) {
        throw new ApiError(
          STATUS_CODES.TOO_MANY_REQUESTS,
          API_MESSAGES.CONTACT_DUPLICATE_MESSAGE,
          [],
          ERROR_CODES.CONTACT_002
        );
      }

      if (recentEmail) {
        throw new ApiError(
          STATUS_CODES.TOO_MANY_REQUESTS,
          API_MESSAGES.CONTACT_COOLDOWN_ACTIVE,
          [],
          ERROR_CODES.CONTACT_001
        );
      }
    }

    // 3. Persist inquiry in MongoDB
    const inquiry = await ContactRepository.createInquiry({
      name: cleanData.name,
      email: cleanData.email,
      subject: cleanData.subject,
      message: cleanData.message,
      ipAddress: requestMetadata.clientIp || "",
      userAgent: String(requestMetadata.userAgent || "").slice(0, 500),
      payloadHash,
    });

    // 4. Record cooldown & duplicate guards via CacheService
    await CacheService.setContactGuards(cleanData.email, payloadHash);

    // 5. Emit event for BullMQ email queue (support inbox + auto-reply)
    eventBus.emit(EVENT_CONSTANTS.CONTACT.INQUIRY_SUBMITTED, {
      inquiryId: inquiry._id.toString(),
      name: inquiry.name,
      email: inquiry.email,
      subject: inquiry.subject,
      message: inquiry.message,
      ipAddress: inquiry.ipAddress,
    });

    return {
      inquiryId: inquiry._id.toString(),
      received: true,
      message: API_MESSAGES.CONTACT_SUBMITTED,
    };
  },
};

module.exports = ContactService;