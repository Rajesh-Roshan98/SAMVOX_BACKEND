const crypto = require("crypto");
const envConfig = require("../config/envConfig"); // 🔥 UPDATED: Use centralized config
const logger = require("../config/loggerConfig"); // 🔥 NEW: For secure error logging

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // GCM standard requires a 12-byte initialization vector

/**
 * Encrypts a plain text string using AES-256-GCM.
 * @param {string} text - The text to encrypt
 * @returns {string} - The encrypted string (Format: iv:authTag:encryptedText)
 * @throws {Error} - Fails securely if encryption cannot be performed
 */
const encrypt = (text) => {
  if (!text) return text;
  
  try {
    // 1. Fetch key from central config and ensure it exists
    if (!envConfig.encryptionKey) {
      throw new Error("ENCRYPTION_KEY is missing from environment variables.");
    }

    const ENCRYPTION_KEY = Buffer.from(envConfig.encryptionKey, "hex");

    // 2. AES-256-GCM strictly requires a 32-byte (256-bit) key
    if (ENCRYPTION_KEY.length !== 32) {
      throw new Error("ENCRYPTION_KEY must be exactly 32 bytes long (64 hex characters).");
    }

    // Generate a random Initialization Vector
    const iv = crypto.randomBytes(IV_LENGTH);

    // Create the cipher
    const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);

    // Encrypt the text
    let encrypted = cipher.update(text, "utf8", "hex");
    encrypted += cipher.final("hex");

    // Get the Auth Tag (Proves the data hasn't been tampered with)
    const authTag = cipher.getAuthTag().toString("hex");

    // Return all 3 pieces joined by colons so it can be stored in a single database string
    return `${iv.toString("hex")}:${authTag}:${encrypted}`;
    
  } catch (error) {
    // 🔥 NEW: Log the failure securely without logging the sensitive 'text' variable
    logger.error(`❌ Encryption Error: ${error.message}`);
    throw new Error("Failed to encrypt secure data."); // Throw generic error to mask internal logic
  }
};

module.exports = encrypt;