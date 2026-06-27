const DateHelpers = {
  /**
   * Returns a human-readable relative time string (e.g., "5 minutes ago").
   */
  timeSince: (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " years ago";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " months ago";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " days ago";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " hours ago";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " minutes ago";
    
    return "just now";
  },

  /**
   * Checks if a date has passed a certain expiration limit (in minutes).
   */
  isExpired: (createdAt, expirationMinutes) => {
    const now = new Date();
    const expiryTime = new Date(createdAt.getTime() + expirationMinutes * 60000);
    return now > expiryTime;
  }
};

module.exports = DateHelpers;