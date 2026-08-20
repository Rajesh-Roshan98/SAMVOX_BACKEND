const geoip = require("geoip-lite");

/**
 * Resolves an IP address into a city and country string.
 * @param {string} ip - Client IP address
 * @returns {string} e.g. "Bhubaneswar, India" or "Local Network"
 */
const getLocationFromIp = (ip) => {
  // Handle local development & private network IPs
  if (!ip || ip === "127.0.0.1" || ip === "::1" || ip.startsWith("192.168.") || ip.startsWith("10.")) {
    return "Local Development";
  }

  try {
    const geo = geoip.lookup(ip);
    if (!geo) return "Unknown Location";

    const city = geo.city ? `${geo.city}, ` : "";
    const country = geo.country || "Unknown Country";

    return `${city}${country}`.trim();
  } catch (error) {
    return "Unknown Location";
  }
};

module.exports = { getLocationFromIp };