const crypto = require("crypto");
const envConfig = require("../config/envConfig"); // 🔥 UPDATED: Use centralized config
const logger = require("../config/loggerConfig"); // 🔥 NEW: For secure error logging

const ALGORITHM = "aes-256-gcm";

/**
 * Decrypts a string that was encrypted with AES-256-GCM.
 * @param {string} hash - The combined hash string (Format: iv:authTag:encryptedText)
 * @returns {string} - The original plain text
 * @throws {Error} - Fails securely if data is tampered with or cannot be decrypted
 */
const decrypt = (hash) => {
  if (!hash) return hash;

  try {
    // 1. Fetch key from central config and ensure it exists
    if (!envConfig.encryptionKey) {
      throw new Error("ENCRYPTION_KEY is missing from environment variables.");
    }

    const ENCRYPTION_KEY = Buffer.from(envConfig.encryptionKey, "hex");

    // 2. AES-256-GCM strictly requires a 32-byte (256-bit) key
    if (ENCRYPTION_KEY.length !== 32) {
      throw new Error("ENCRYPTION_KEY must be exactly 32 bytes long.");
    }

    // 3. Split the string back into its 3 original parts
    const parts = hash.split(":");
    if (parts.length !== 3) {
      throw new Error("Invalid encrypted text format. Expected iv:authTag:encryptedText");
    }

    const iv = Buffer.from(parts[0], "hex");
    const authTag = Buffer.from(parts[1], "hex");
    const encryptedText = parts[2];

    if (iv.length !== 12 || authTag.length !== 16) {
      throw new Error("Invalid IV or authentication tag length.");
    }

    // Create the decipher with explicit 16-byte GCM auth tag length
    const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv, {
      authTagLength: 16,
    });
    
    // Apply the Auth Tag (This throws an error automatically if the data was tampered with!)
    decipher.setAuthTag(authTag);

    // Decrypt the text
    let decrypted = decipher.update(encryptedText, "hex", "utf8");
    decrypted += decipher.final("utf8");

    return decrypted;

  } catch (error) {
    // 🔥 NEW: Log the failure securely (e.g., someone tried to forge a session token)
    logger.error(`❌ Decryption Error: ${error.message}`);
    throw new Error("Failed to decrypt secure data."); // Throw generic error to mask internal logic
  }
};

module.exports = decrypt;