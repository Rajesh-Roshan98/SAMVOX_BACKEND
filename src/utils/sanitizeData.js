const SanitizeData = {
  escapeHtml: (unsafeText) => {
    if (!unsafeText || typeof unsafeText !== "string") return unsafeText;
    return unsafeText
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  },

  escapeRegExp: (string) => {
    // Escapes special regex characters if you are building dynamic MongoDB search queries
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); 
  }
};

module.exports = SanitizeData;