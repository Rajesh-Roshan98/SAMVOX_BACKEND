const crypto = require("crypto");
const envConfig = require("../config/envConfig"); // 🔥 UPDATED: Centralized config
const logger = require("../config/loggerConfig"); // 🔥 NEW: Security logging
const { STATUS_CODES, APP_CONSTANTS } = require("../constants"); // 🔥 NEW: Standardized status codes

// Fixed 2-hour token lifetime from issuance
const CSRF_TTL_MS = APP_CONSTANTS.SECURITY.CSRF_TTL_MS;

const CsrfSecurity = {
  /**
   * Internal helper: signs token payload with dedicated HMAC secret.
   */
  _sign: (payload) => {
    if (!envConfig.csrfHmacSecret) {
      throw new Error("CSRF_HMAC_SECRET is missing from environment variables.");
    }
    return crypto.createHmac("sha256", envConfig.csrfHmacSecret).update(payload).digest("hex");
  },

  /**
   * Helper: Resolves production cookie naming (__Host- prefix prevents subdomain injection).
   */
  getCookieName: () => (envConfig.nodeEnv === "production" ? "__Host-XSRF-TOKEN" : "XSRF-TOKEN"),

  /**
   * Generates a signed, expiring, context-bound CSRF token and sets the cookie.
   * Run this when a user visits the app for the first time or logs in.
   * Format: base64url(nonce.expiresAt.contextId.signature)
   */
  generateCsrfToken: (res, contextId = "anon") => {
    // Generate a random 32-byte hex string
    const nonce = crypto.randomBytes(32).toString("hex");
    const expiresAt = Date.now() + CSRF_TTL_MS;
    const safeContextId = String(contextId).trim() || "anon";
    
    // Create the payload and sign it
    const rawPayload = `${nonce}.${expiresAt}.${safeContextId}`;
    const signature = CsrfSecurity._sign(rawPayload);

    const token = Buffer.from(`${rawPayload}.${signature}`).toString("base64url");
    const isProd = envConfig.nodeEnv === "production";

    // Send it to the frontend via a standard (non-HttpOnly) cookie
    // The React frontend will read this cookie and attach it to future requests
    res.cookie(CsrfSecurity.getCookieName(), token, {
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      httpOnly: false, // Must be false so Axios/Fetch can read it
      path: "/",
      maxAge: CSRF_TTL_MS,
    });

    return token;
  },

  /**
   * Explicitly clears the CSRF cookie on logout, revocation, or password resets.
   */
  clearCsrfCookie: (res) => {
    const isProd = envConfig.nodeEnv === "production";
    res.clearCookie(CsrfSecurity.getCookieName(), {
      secure: isProd,
      sameSite: isProd ? "none" : "lax",
      path: "/",
    });
  },

  /**
   * Enforces session binding on authenticated routes (called inside authMiddleware).
   */
  enforceSessionBinding: (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      return next();
    }

    if (req.sessionId && req.csrfContextId) {
      const expectedSessionId = req.sessionId.toString();
      if (req.csrfContextId !== expectedSessionId) {
        logger.warn(`🚨 CSRF Blocked: Authenticated session context mismatch. RequestId: ${req.id || req.requestId || "N/A"}`);
        return res.status(STATUS_CODES.FORBIDDEN || 403).json({
          success: false,
          message: "CSRF token does not match the active authenticated session.",
        });
      }
    }

    next();
  },

  /**
   * Middleware to verify the CSRF token on protected routes.
   */
  verifyCsrf: (req, res, next) => {
    // Safe methods don't modify data, so they don't need CSRF protection
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
      return next();
    }

    // Exact Origin / Referer Validation with multi-origin support
    try {
      const allowedOrigins = String(envConfig.clientUrl || "")
        .split(",")
        .map((u) => u.trim())
        .filter(Boolean)
        .map((u) => new URL(u).origin);
      let requestOrigin = req.headers["origin"];

      if (!requestOrigin && req.headers["referer"]) {
        requestOrigin = new URL(req.headers["referer"]).origin;
      }

      if (requestOrigin && allowedOrigins.length > 0 && !allowedOrigins.includes(requestOrigin)) {
        logger.warn(`🚨 CSRF Blocked: Unauthorized Origin. RequestId: ${req.id || req.requestId || "N/A"}`);
        return res.status(STATUS_CODES.FORBIDDEN || 403).json({
          success: false,
          message: "Cross-origin request blocked by security policy.",
        });
      }
    } catch {
      logger.warn(`🚨 CSRF Blocked: Malformed Origin/Referer header. RequestId: ${req.id || req.requestId || "N/A"}`);
      return res.status(STATUS_CODES.FORBIDDEN || 403).json({
        success: false,
        message: "Invalid Origin or Referer header.",
      });
    }

    // 🔥 W3C Sec-Fetch-Site Validation (allows cross-site only when Origin already matched CLIENT_URL)
    const isProd = envConfig.nodeEnv === "production";
    const fetchSite = req.headers["sec-fetch-site"];
    const allowedFetchSites = isProd ? ["same-origin", "same-site", "cross-site"] : ["same-origin", "same-site"];
    if (fetchSite && !allowedFetchSites.includes(fetchSite)) {
      logger.warn(`🚨 CSRF Blocked: Untrusted Sec-Fetch-Site '${fetchSite}'. RequestId: ${req.id || req.requestId || "N/A"}`);
      return res.status(STATUS_CODES.FORBIDDEN || 403).json({
        success: false,
        message: "Cross-site request blocked by browser metadata policy.",
      });
    }

    // Read the token from the header (sent by Axios/Fetch)
    const headerToken = req.headers["x-csrf-token"] || req.headers["x-xsrf-token"];
    
    // Read the token from the cookie (safely checks if req.cookies exists)
    const cookieToken = req.cookies && req.cookies[CsrfSecurity.getCookieName()];

    if (!headerToken || !cookieToken) {
      logger.warn(`⚠️ CSRF Blocked: Token missing. RequestId: ${req.id || req.requestId || "N/A"}`);
      return res.status(STATUS_CODES.FORBIDDEN || 403).json({
        success: false,
        message: "CSRF verification failed. Token missing.",
      });
    }

    // 🔥 CRITICAL FIX: Buffer.from throws if lengths mismatch in timingSafeEqual.
    // We must ensure they are the exact same length before comparing.
    if (headerToken.length !== cookieToken.length) {
      logger.warn(`⚠️ CSRF Blocked: Token length mismatch. RequestId: ${req.id || req.requestId || "N/A"}`);
      return res.status(STATUS_CODES.FORBIDDEN || 403).json({
        success: false,
        message: "CSRF verification failed. Token mismatch.",
      });
    }

    // The header and the cookie MUST match exactly
    // Using crypto.timingSafeEqual prevents timing-attack guessing
    const isMatch = crypto.timingSafeEqual(
      Buffer.from(headerToken),
      Buffer.from(cookieToken)
    );

    if (!isMatch) {
      logger.warn(`⚠️ CSRF Blocked: Token mismatch. RequestId: ${req.id || req.requestId || "N/A"}`);
      return res.status(STATUS_CODES.FORBIDDEN || 403).json({
        success: false,
        message: "CSRF verification failed. Token mismatch.",
      });
    }

    // 🔥 NEW: Cryptographic Payload, Expiration, and Session validation
    try {
      const decodedString = Buffer.from(headerToken, "base64url").toString("utf8");
      const parts = decodedString.split(".");

      if (parts.length !== 4) {
        throw new Error("Malformed token structure.");
      }

      const [nonce, expiresAtStr, contextId, signature] = parts;

      if (!/^[0-9a-fA-F]{64}$/.test(nonce)) {
        throw new Error("Invalid nonce format.");
      }

      // Check Expiration
      const expiresAt = Number(expiresAtStr);
      if (!Number.isSafeInteger(expiresAt) || Date.now() > expiresAt) {
        logger.warn(`⚠️ CSRF Blocked: Expired token. RequestId: ${req.id || req.requestId || "N/A"}`);
        return res.status(STATUS_CODES.FORBIDDEN || 403).json({
          success: false,
          message: "CSRF token has expired. Please refresh your session.",
        });
      }

      // Verify HMAC integrity
      const rawPayload = `${nonce}.${expiresAtStr}.${contextId}`;
      const expectedSignature = CsrfSecurity._sign(rawPayload);

      if (signature.length !== expectedSignature.length) {
        throw new Error("Signature length mismatch.");
      }

      const isSignatureValid = crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
      );

      if (!isSignatureValid) {
        logger.warn(`🚨 CSRF Blocked: Invalid signature. RequestId: ${req.id || req.requestId || "N/A"}`);
        return res.status(STATUS_CODES.FORBIDDEN || 403).json({
          success: false,
          message: "CSRF signature verification failed.",
        });
      }

      // Stash validated contextId for downstream authMiddleware & refresh handlers
      req.csrfContextId = contextId;

      next();
    } catch (err) {
      logger.error(`❌ CSRF Verification Error: ${err.message}`);
      return res.status(STATUS_CODES.FORBIDDEN || 403).json({
        success: false,
        message: "CSRF validation failed: Invalid token payload.",
      });
    }
  }
};

module.exports = CsrfSecurity;