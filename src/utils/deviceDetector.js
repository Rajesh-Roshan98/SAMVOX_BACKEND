const { UAParser } = require("ua-parser-js");

/**
 * Parses a raw User-Agent header into clean device metadata.
 * @param {string} userAgentString 
 * @returns {{ browser: string, os: string, deviceType: string }}
 */
const parseUserAgent = (userAgentString = "") => {
  if (!userAgentString) {
    return {
      browser: "Unknown Browser",
      os: "Unknown OS",
      deviceType: "desktop"
    };
  }

  const parser = new UAParser(userAgentString);
  const result = parser.getResult();

  const browserName = result.browser.name || "Unknown Browser";
  const browserVersion = result.browser.major ? ` ${result.browser.major}` : "";
  const osName = result.os.name || "Unknown OS";
  const osVersion = result.os.version ? ` ${result.os.version}` : "";

  return {
    browser: `${browserName}${browserVersion}`.trim(),
    os: `${osName}${osVersion}`.trim(),
    deviceType: result.device.type || "desktop" // mobile, tablet, or desktop
  };
};

module.exports = { parseUserAgent };