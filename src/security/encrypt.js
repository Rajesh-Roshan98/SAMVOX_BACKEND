const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // GCM standard requires a 12-byte initialization vector

/**
 * Encrypts a plain text string using AES-256-GCM.
 * @param {string} text - The text to encrypt
 * @returns {string} - The encrypted string (Format: iv:authTag:encryptedText)
 */
const encrypt = (text) => {
  if (!text) return text;
  
  const ENCRYPTION_KEY = Buffer.from(process.env.ENCRYPTION_KEY, "hex");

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
};

module.exports = encrypt;