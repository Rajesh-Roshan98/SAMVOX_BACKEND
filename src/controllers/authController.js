const CsrfSecurity = require("../security/csrf");
const AuthService = require("../services/authService");
const UserService = require("../services/userService");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const { getLocationFromIp } = require("../utils/geoLocator");
const { STATUS_CODES, API_MESSAGES } = require("../constants");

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

  // 🔥 Pass req.csrfContextId and requestMetadata for session binding validation & activity updates
  const result = await AuthService.refreshAccessToken(req.body, req.csrfContextId, requestMetadata);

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

  // 🔥 Clear CSRF cookie on single-device logout
  CsrfSecurity.clearCsrfCookie(res);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const logoutAll = asyncHandler(async (req, res) => {
  const authHeader = req.headers.authorization;
  const userId = req.user._id;

  const result = await AuthService.logoutAll(authHeader, userId);

  // 🔥 Clear CSRF cookie on single-device logout
  CsrfSecurity.clearCsrfCookie(res);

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

  // 🔥 Clear CSRF cookie on single-device logout
  CsrfSecurity.clearCsrfCookie(res);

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

  // Clear CSRF cookie because all active sessions were terminated
  CsrfSecurity.clearCsrfCookie(res);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const deleteAccount = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const authHeader = req.headers.authorization;
  
  // AuthService validates password, schedules deletion, revokes sessions, and blacklists active JWT
  const result = await AuthService.deleteAccount(userId, req.body, authHeader);

  // Clear CSRF cookie
  CsrfSecurity.clearCsrfCookie(res);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, result.message)
  );
});

// ==========================================
// 4. USER CONTEXT
// ==========================================

const getMe = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  
  // Directly fetch current user profile via UserService
  const result = await UserService.getUserById(userId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.CURRENT_USER_FETCHED)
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
  enableTwoFactor,
  disableTwoFactor,
  verifyTwoFactor,
  loginWithGoogle,
  loginWithGithub
};