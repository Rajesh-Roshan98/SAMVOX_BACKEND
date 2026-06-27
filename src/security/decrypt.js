const crypto = require("crypto");

const ALGORITHM = "aes-256-gcm";

/**
 * Decrypts a string that was encrypted with AES-256-GCM.
 * @param {string} hash - The combined hash string (Format: iv:authTag:encryptedText)
 * @returns {string} - The original plain text
 */
const decrypt = (hash) => {
  if (!hash) return hash;

  const ENCRYPTION_KEY = Buffer.from(process.env.ENCRYPTION_KEY, "hex");

  // Split the string back into its 3 original parts
  const parts = hash.split(":");
  if (parts.length !== 3) throw new Error("Invalid encrypted text format");

  const iv = Buffer.from(parts[0], "hex");
  const authTag = Buffer.from(parts[1], "hex");
  const encryptedText = parts[2];

  // Create the decipher
  const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  
  // Apply the Auth Tag
  decipher.setAuthTag(authTag);

  // Decrypt the text
  let decrypted = decipher.update(encryptedText, "hex", "utf8");
  decrypted += decipher.final("utf8");

  return decrypted;
};

module.exports = decrypt;