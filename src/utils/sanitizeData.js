const SanitizeData = {
  // 🔥 Cleans undefined/null fields before DB updates
  cleanObject: (obj) => {
    if (!obj || typeof obj !== "object") return obj;
    return Object.entries(obj).reduce((acc, [key, value]) => {
      if (value !== undefined && value !== null) {
        acc[key] = value;
      }
      return acc;
    }, {});
  },

  // 🔥 XSS Prevention for user messages/bios
  escapeHtml: (unsafeText) => {
    if (!unsafeText || typeof unsafeText !== "string") return unsafeText;
    return unsafeText
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  // 🔥 Regex Injection Prevention for MongoDB search routes
  escapeRegExp: (string) => {
    if (!string || typeof string !== "string") return "";
    return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
};

module.exports = SanitizeData;