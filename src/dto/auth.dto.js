const SanitizeData = require("../utils/sanitizeData");
const { APP_CONSTANTS } = require("../constants");

/**
 * Auth & OTP Module Data Transfer Objects (DTOs)
 * Sanitizes and normalizes incoming client requests for Auth & OTP operations
 * before reaching Service and Repository layers.
 */
const AuthDTO = {
  // ==========================================
  // 1. REGISTRATION & LOGIN DTOs
  // ==========================================

  /**
   * Sanitizes user registration payload.
   */
  registerDto: (bodyData = {}) => {
    const rawName = bodyData.name || "";
    const rawUsername = bodyData.username || "";
    const rawEmail = bodyData.email || "";

    const sanitizedObj = {
      name: SanitizeData ? SanitizeData.escapeHtml(rawName.trim()) : rawName.trim(),
      email: rawEmail.trim().toLowerCase() || undefined,
      password: bodyData.password || undefined
    };

    if (rawUsername.trim()) {
      sanitizedObj.username = rawUsername.trim().toLowerCase();
    }

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * Sanitizes user login payload including multi-device fields.
   */
  loginDto: (bodyData = {}) => {
    const rawIdentifier = bodyData.identifier || bodyData.email || "";
    const rawDeviceId = bodyData.deviceId || "";
    const rawDeviceName = bodyData.deviceName || "";

    const sanitizedObj = {
      identifier: rawIdentifier.trim().toLowerCase() || undefined,
      password: bodyData.password || undefined,
      deviceId: rawDeviceId.trim() || undefined,
      deviceName: SanitizeData ? SanitizeData.escapeHtml(rawDeviceName.trim()) : rawDeviceName.trim()
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  // ==========================================
  // 2. OTP & EMAIL VERIFICATION DTOs
  // ==========================================

  /**
   * Sanitizes OTP generation / resend request payload.
   * Handles both email verification and password reset purposes.
   */
  sendOtpDto: (bodyData = {}) => {
    const rawEmail = bodyData.email || "";
    const rawPurpose = bodyData.purpose || "";

    const sanitizedObj = {
      email: rawEmail.trim().toLowerCase() || undefined,
      purpose: rawPurpose.trim() || undefined
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * Sanitizes OTP verification request payload.
   */
  verifyOtpDto: (bodyData = {}) => {
    const rawEmail = bodyData.email || "";
    const rawOtp = bodyData.otp || "";
    const rawPurpose = bodyData.purpose || "";
    const rawDeviceId = bodyData.deviceId || "";
    const rawDeviceName = bodyData.deviceName || "";

    const sanitizedObj = {
      email: rawEmail.trim().toLowerCase() || undefined,
      otp: rawOtp.trim() || undefined,
      purpose: rawPurpose.trim() || undefined,
      deviceId: rawDeviceId.trim() || undefined,
      deviceName: SanitizeData ? SanitizeData.escapeHtml(rawDeviceName.trim()) : rawDeviceName.trim(),
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  // ==========================================
  // 3. PASSWORD RESET & CHANGE DTOs
  // ==========================================

  /**
   * Sanitizes forgot password request payload.
   */
  forgotPasswordDto: (bodyData = {}) => {
    const rawEmail = bodyData.email || "";

    const sanitizedObj = {
      email: rawEmail.trim().toLowerCase() || undefined
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * Sanitizes password reset payload using OTP verification.
   */
  resetPasswordDto: (bodyData = {}) => {
    const rawEmail = bodyData.email || "";
    const rawOtp = bodyData.otp || "";

    const sanitizedObj = {
      email: rawEmail.trim().toLowerCase() || undefined,
      otp: rawOtp.trim() || undefined,
      newPassword: bodyData.newPassword || undefined
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * Sanitizes authenticated password change payload.
   */
  changePasswordDto: (bodyData = {}) => {
    return {
      currentPassword: bodyData.currentPassword || undefined,
      newPassword: bodyData.newPassword || undefined
    };
  },

  // ==========================================
  // 4. TWO-FACTOR AUTHENTICATION DTOs
  // ==========================================

  /**
   * Sanitizes 2FA login challenge verification payload.
   */
  verify2FaDto: (bodyData = {}) => {
    const rawOtp = bodyData.otp || bodyData.token || "";
    const rawMfaToken = bodyData.mfaToken || "";
    const rawDeviceId = bodyData.deviceId || "";
    const rawDeviceName = bodyData.deviceName || "";

    const sanitizedObj = {
      mfaToken: rawMfaToken.trim() || undefined,
      otp: rawOtp.trim() || undefined,
      deviceId: rawDeviceId.trim() || undefined,
      deviceName: SanitizeData ? SanitizeData.escapeHtml(rawDeviceName.trim()) : rawDeviceName.trim(),
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * Sanitizes Google / GitHub OAuth payload.
   */
  oauthLoginDto: (bodyData = {}) => {
    const rawCode = bodyData.code || "";
    const rawIdToken = bodyData.idToken || "";
    const rawDeviceId = bodyData.deviceId || "";
    const rawDeviceName = bodyData.deviceName || "";

    const sanitizedObj = {
      code: rawCode.trim() || undefined,
      idToken: rawIdToken.trim() || undefined,
      deviceId: rawDeviceId.trim() || undefined,
      deviceName: SanitizeData ? SanitizeData.escapeHtml(rawDeviceName.trim()) : rawDeviceName.trim(),
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * Sanitizes Step-Up Identity Verification payload (Password or Email OTP).
   */
  verifyIdentityDto: (bodyData = {}) => {
    const rawMethod = (bodyData.method || "password").trim().toLowerCase();
    const rawOtp = bodyData.otp || "";

    const sanitizedObj = {
      method: rawMethod === "otp" ? "otp" : "password",
      password: bodyData.password || undefined,
      otp: rawOtp.trim() || undefined,
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  // ==========================================
  // 5. ACCOUNT DELETION & RESTORATION DTOs
  // ==========================================

  /**
   * Sanitizes account deletion request payload (Requires password verification).
   */
  deleteAccountDto: (bodyData = {}) => {
    const rawReason = bodyData.reason || "";

    const sanitizedObj = {
      password: bodyData.password || undefined,
      reason: SanitizeData ? SanitizeData.escapeHtml(rawReason.trim()) : rawReason.trim()
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  },

  /**
   * Sanitizes account restoration payload when canceling scheduled deletion during login.
   */
  restoreAccountDto: (bodyData = {}) => {
    const rawEmail = bodyData.email || "";

    const sanitizedObj = {
      email: rawEmail.trim().toLowerCase() || undefined,
      password: bodyData.password || undefined
    };

    return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
  }
};

module.exports = AuthDTO;