const logger = require("../config/loggerConfig");

const SUPPORTED_RESOURCE_TYPES = Object.freeze(["image", "video", "raw"]);

/**
 * Extracts valid Cloudinary media files ({ publicId, resourceType }) from a single message document or plain object.
 *
 * @param {Object} message - Message document or object containing mediaDetails and/or attachments
 * @returns {Array<{publicId: string, resourceType: "image"|"video"|"raw"}>}
 */
const extractMessageMedia = (message) => {
  if (!message || typeof message !== "object") return [];

  const mediaList = [];
  const seenPublicIds = new Set();

  const addMedia = (item, source) => {
    if (!item || typeof item !== "object") return;
    const { publicId, resourceType } = item;

    if (!publicId || typeof publicId !== "string" || publicId.trim() === "") {
      // If item has a URL or fileName but no publicId, it's a legacy record
      if (item.url || item.fileName) {
        logger.warn(
          `⚠️ [MediaExtractor] Skipped legacy media in message ${message._id || "unknown"} (${source}): missing valid publicId`
        );
      }
      return;
    }

    const trimmedId = publicId.trim();

    const normalizedType =
      resourceType && SUPPORTED_RESOURCE_TYPES.includes(resourceType)
        ? resourceType
        : "image";

    if (!seenPublicIds.has(trimmedId)) {
      seenPublicIds.add(trimmedId);
      mediaList.push({
        publicId: trimmedId,
        resourceType: normalizedType,
      });
    }
  };

  // 1. Check single mediaDetails
  if (message.mediaDetails) {
    addMedia(message.mediaDetails, "mediaDetails");
  }

  // 2. Check multiple attachments array
  if (Array.isArray(message.attachments) && message.attachments.length > 0) {
    for (const att of message.attachments) {
      addMedia(att, "attachments");
    }
  }

  return mediaList;
};

/**
 * Extracts valid media files from an array of message documents or objects.
 *
 * @param {Array<Object>} messages - Array of message documents or objects
 * @returns {Array<{publicId: string, resourceType: "image"|"video"|"raw"}>}
 */
const extractBulkMessagesMedia = (messages) => {
  if (!Array.isArray(messages) || messages.length === 0) return [];

  const allMedia = [];
  const seenPublicIds = new Set();

  for (const message of messages) {
    const media = extractMessageMedia(message);
    for (const item of media) {
      if (!seenPublicIds.has(item.publicId)) {
        seenPublicIds.add(item.publicId);
        allMedia.push(item);
      }
    }
  }

  return allMedia;
};

module.exports = {
  extractMessageMedia,
  extractBulkMessagesMedia,
  SUPPORTED_RESOURCE_TYPES,
};
