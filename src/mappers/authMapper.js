const UserMapper = require("./userMapper");

/**
 * Auth Module Mappers
 * Formats authentication, login credentials, token rotation, and OTP payloads.
 */
const AuthMapper = {
  /**
   * Formats the login response payload combining user profile, JWT tokens, and active session context.
   */
  toLoginResponse: (user, tokens = {}, session = null, csrfToken = null) => {
    if (!user) return null;

    const doc = user.toObject ? user.toObject() : user;

    return {
      user: UserMapper.toUserResponse(doc),
      tokens: {
        accessToken: tokens.accessToken || "",
        refreshToken: tokens.refreshToken || "",
        tokenType: "Bearer",
        expiresIn: tokens.expiresIn || "15m"
      },
      csrfToken: csrfToken || null, // Optional payload injection for frontend state
      session: session
        ? {
            id: session._id ? session._id.toString() : session.id,
            deviceId: session.deviceId || "",
            deviceName: session.deviceName || "Unknown Device",
            isTrustedDevice: session.isTrustedDevice ?? false,
            lastActiveAt: session.lastActiveAt || new Date()
          }
        : null
    };
  },

  /**
   * Formats the registration response payload.
   */
  toRegisterResponse: (user, message = "") => {
    if (!user) return null;

    const doc = user.toObject ? user.toObject() : user;

    return {
      user: UserMapper.toUserResponse(doc),
      isEmailVerified: doc.isEmailVerified ?? false,
      requiresVerification: !(doc.isEmailVerified ?? false),
      message: message || "Verification code sent. Please verify your email to activate your account."
    };
  },

  /**
   * Formats token rotation / refresh responses.
   */
  toTokenResponse: (tokens = {}, csrfToken = null) => {
    return {
      accessToken: tokens.accessToken || "",
      refreshToken: tokens.refreshToken || "",
      tokenType: "Bearer",
      expiresIn: tokens.expiresIn || "15m",
      csrfToken: csrfToken || null // Allows seamless token refresh synchronization
    };
  },

  /**
   * Formats OTP request and resend status responses (excludes raw/hashed OTP codes).
   */
  toOtpResponse: (otpData = {}, cooldownSeconds = 60) => {
    if (!otpData) return null;

    const doc = otpData.toObject ? otpData.toObject() : otpData;

    return {
      email: doc.email || "",
      purpose: doc.purpose || "",
      isUsed: doc.isUsed ?? false,
      resendCooldownSeconds: cooldownSeconds,
      expiresAt: doc.expiresAt || null
    };
  },

  /**
   * Formats 2FA setup and status payload (Phase 2 readiness).
   */
  toTwoFactorResponse: (user, qrCodeUrl = null) => {
    if (!user) return null;

    const doc = user.toObject ? user.toObject() : user;

    return {
      userId: doc._id ? doc._id.toString() : null,
      twoFactorEnabled: doc.twoFactorEnabled ?? false,
      qrCodeUrl: qrCodeUrl || null
    };
  }
};

module.exports = AuthMapper;