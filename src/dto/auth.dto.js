/**
 * Extracts and sanitizes incoming authentication requests.
 */
const AuthDTO = {
  toRegister: (body) => ({
    username: body.username,
    email: body.email,
    password: body.password,
    firstName: body.firstName,
    lastName: body.lastName,
  }),

  // Captures device info for the multi-session feature
  toLogin: (body, ipAddress, userAgent) => ({
    email: body.email,
    password: body.password,
    ipAddress: ipAddress || "Unknown IP",
    deviceInfo: userAgent || "Unknown Device",
  }),

  toVerifyOtp: (body) => ({
    email: body.email,
    otp: body.otp,
    purpose: body.purpose,
  }),

  toResetPassword: (body) => ({
    email: body.email,
    otp: body.otp,
    newPassword: body.newPassword,
  }),
};

module.exports = AuthDTO;