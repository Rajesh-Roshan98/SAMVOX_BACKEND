const crypto = require("crypto");

const CsrfSecurity = {
  /**
   * Generates a new CSRF token pair.
   * Run this when a user logs in or visits the app for the first time.
   */
  generateCsrfToken: (res) => {
    // Generate a random 32-byte hex string
    const csrfToken = crypto.randomBytes(32).toString("hex");

    // Send it to the frontend via a standard (non-HttpOnly) cookie
    // The React frontend will read this cookie and attach it to future requests
    res.cookie("XSRF-TOKEN", csrfToken, {
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });

    return csrfToken;
  },

  /**
   * Middleware to verify the CSRF token on protected routes.
   */
  verifyCsrf: (req, res, next) => {
    // Safe methods don't modify data, so they don't need CSRF protection
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      return next();
    }

    // Read the token from the header (sent by Axios/Fetch)
    const headerToken = req.headers["x-csrf-token"] || req.headers["x-xsrf-token"];
    
    // Read the token from the cookie
    const cookieToken = req.cookies["XSRF-TOKEN"];

    if (!headerToken || !cookieToken) {
      return res.status(403).json({
        success: false,
        message: "CSRF verification failed. Token missing.",
      });
    }

    // The header and the cookie MUST match exactly
    // Using crypto.timingSafeEqual prevents timing-attack guessing
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(headerToken),
      Buffer.from(cookieToken)
    );

    if (!isMatch) {
      return res.status(403).json({
        success: false,
        message: "CSRF verification failed. Token mismatch.",
      });
    }

    next();
  }
};

module.exports = CsrfSecurity;