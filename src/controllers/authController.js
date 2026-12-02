const CsrfSecurity = require("../security/csrf");
const AuthService = require("../services/authService");
const UserService = require("../services/userService");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const envConfig = require("../config/envConfig");
const { getLocationFromIp } = require("../utils/geoLocator");
const { STATUS_CODES, API_MESSAGES, APP_CONSTANTS } = require("../constants");

const REFRESH_COOKIE_NAME = "samvox_refresh_token";

const setRefreshTokenCookie = (res, token) => {
  if (!token) return;
  const ttlDays = APP_CONSTANTS.AUTH?.REFRESH_TOKEN_TTL_DAYS || 7;
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: Boolean(envConfig.isProduction),
    sameSite: envConfig.isProduction ? "none" : "lax",
    path: "/api/v1/auth",
    maxAge: ttlDays * 24 * 60 * 60 * 1000,
  });
};

const clearRefreshTokenCookie = (res) => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: Boolean(envConfig.isProduction),
    sameSite: envConfig.isProduction ? "none" : "lax",
    path: "/api/v1/auth",
  });
};

// ==========================================
// 1. REGISTRATION & VERIFICATION
// ==========================================

const register = asyncHandler(async (req, res) => {
  // Pass req.body and the IP address from requestContextMiddleware
  const result = await AuthService.registerUser(req.body, req.clientIp);

  return res.status(STATUS_CODES.CREATED).json(
    new ApiResponse(STATUS_CODES.CREATED, result, result.message)
  );
});

const verifyEmail = asyncHandler(async (req, res) => {
  const result = await AuthService.verifyEmail(req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const resendOtp = asyncHandler(async (req, res) => {
  const result = await AuthService.resendVerificationOtp(req.body, req.clientIp);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

// ==========================================
// 2. LOGIN & SESSION MANAGEMENT
// ==========================================

const login = asyncHandler(async (req, res) => {
  const clientIp = req.clientIp || req.ip || "127.0.0.1";

  const requestMetadata = {
    clientIp,
    userAgent: req.userAgent || req.headers["user-agent"] || "",
    location: getLocationFromIp(clientIp), // 🔥 ADDED: Resolved location
  };

  const result = await AuthService.loginUser(req.body, requestMetadata);

  // Store refreshToken in HttpOnly cookie & strip from JSON payload
  if (result?.tokens?.refreshToken) {
    setRefreshTokenCookie(res, result.tokens.refreshToken);
    delete result.tokens.refreshToken;
  }

  // 🔥 Generate & rotate CSRF token bound to the new MongoDB Session ID
  const csrfToken = CsrfSecurity.generateCsrfToken(res, result.session.id);
  result.csrfToken = csrfToken;

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.LOGIN_SUCCESS)
  );
});

const refreshToken = asyncHandler(async (req, res) => {
  const clientIp = req.clientIp || req.ip || "127.0.0.1";
  const requestMetadata = {
    clientIp,
    userAgent: req.userAgent || req.headers["user-agent"] || "",
  };

  const refreshPayload = {
    ...req.body,
    deviceId: req.body?.deviceId || req.deviceId || req.headers["x-device-id"],
    refreshToken: req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken,
  };

  // 🔥 Pass req.csrfContextId and requestMetadata for session binding validation & activity updates
  const result = await AuthService.refreshAccessToken(refreshPayload, req.csrfContextId, requestMetadata);

  if (result?.refreshToken) {
    setRefreshTokenCookie(res, result.refreshToken);
    delete result.refreshToken;
  }

  // 🔥 Rotate CSRF token using the resolved active Mongo Session ID
  const newCsrfToken = CsrfSecurity.generateCsrfToken(res, result.sessionId);
  delete result.sessionId; // Prevent internal session ID leakage
  result.csrfToken = newCsrfToken;

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.TOKEN_REFRESHED)
  );
});

const logout = asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization;
  const userId = req.user._id;
  const currentDeviceId = req.deviceId; // Attached by requestContextMiddleware

  const result = await AuthService.logout(authHeader, req.body, userId, currentDeviceId);

  // 🔥 Clear CSRF & refresh cookies on single-device logout
  CsrfSecurity.clearCsrfCookie(res);
  clearRefreshTokenCookie(res);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const logoutAll = asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization;
  const userId = req.user._id;

  const result = await AuthService.logoutAll(authHeader, userId);

  // 🔥 Clear CSRF & refresh cookies on logoutAll
  CsrfSecurity.clearCsrfCookie(res);
  clearRefreshTokenCookie(res);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

// ==========================================
// 3. PASSWORD MANAGEMENT & ACCOUNT
// ==========================================

const forgotPassword = asyncHandler(async (req, res) => {
  const result = await AuthService.forgotPassword(req.body, req.clientIp);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const verifyResetOtp = asyncHandler(async (req, res) => {
  const result = await AuthService.verifyResetOtp(req.body);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const resetPassword = asyncHandler(async (req, res) => {
  const result = await AuthService.resetPassword(req.body);

  // 🔥 Clear CSRF & refresh cookies since all sessions were revoked
  CsrfSecurity.clearCsrfCookie(res);
  clearRefreshTokenCookie(res);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const changePassword = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const authHeader = req.headers.authorization;
  const clientIp = req.clientIp || req.ip || "127.0.0.1";
  const requestMetadata = {
    clientIp,
    deviceName: req.deviceName || req.userAgent,
    location: getLocationFromIp(clientIp), // 🔥 ADDED: Automatically resolved location
  };

  const result = await AuthService.changePassword(userId, req.body, requestMetadata, authHeader);

  // Clear CSRF & refresh cookies because all active sessions were terminated
  CsrfSecurity.clearCsrfCookie(res);
  clearRefreshTokenCookie(res);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const deleteAccount = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const authHeader = req.headers.authorization;
  
  // AuthService validates password, schedules deletion, revokes sessions, and blacklists active JWT
  const result = await AuthService.deleteAccount(userId, req.body, authHeader);

  // Clear CSRF & refresh cookies
  CsrfSecurity.clearCsrfCookie(res);
  clearRefreshTokenCookie(res);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, result.message)
  );
});

// ==========================================
// 4. USER CONTEXT & STEP-UP IDENTITY VERIFICATION
// ==========================================

const getMe = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  
  // Directly fetch current user profile via UserService
  const result = await UserService.getUserById(userId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.CURRENT_USER_FETCHED)
  );
});

const sendStepUpOtp = asyncHandler(async (req, res) => {
  const result = await AuthService.sendStepUpOtp(req.user._id, req.clientIp);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const verifyIdentity = asyncHandler(async (req, res) => {
  const result = await AuthService.verifyStepUpIdentity(req.user._id, req.body);
  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, result.message)
  );
});

// ==========================================
// 5. FUTURE PROOFING (PHASE 2 & 3)
// ==========================================

const enableTwoFactor = asyncHandler(async (req, res) => {
  const result = await AuthService.enableTwoFactor(req.user._id);
  return res.status(STATUS_CODES.OK).json(new ApiResponse(STATUS_CODES.OK, result, result.message));
});

const disableTwoFactor = asyncHandler(async (req, res) => {
  const result = await AuthService.disableTwoFactor(req.user._id, req.body);
  return res.status(STATUS_CODES.OK).json(new ApiResponse(STATUS_CODES.OK, result, result.message));
});

const verifyTwoFactor = asyncHandler(async (req, res) => {
  const result = await AuthService.verifyTwoFactor(req.body);
  return res.status(STATUS_CODES.OK).json(new ApiResponse(STATUS_CODES.OK, result, result.message));
});

const loginWithGoogle = asyncHandler(async (req, res) => {
  const result = await AuthService.loginWithGoogle(req.body);
  return res.status(STATUS_CODES.OK).json(new ApiResponse(STATUS_CODES.OK, result, result.message));
});

const loginWithGithub = asyncHandler(async (req, res) => {
  const result = await AuthService.loginWithGithub(req.body);
  return res.status(STATUS_CODES.OK).json(new ApiResponse(STATUS_CODES.OK, result, result.message));
});

module.exports = {
  register,
  verifyEmail,
  resendOtp,
  login,
  refreshToken,
  logout,
  logoutAll,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  changePassword,
  deleteAccount,
  getMe,
  sendStepUpOtp,
  verifyIdentity,
  enableTwoFactor,
  disableTwoFactor,
  verifyTwoFactor,
  loginWithGoogle,
  loginWithGithub
};