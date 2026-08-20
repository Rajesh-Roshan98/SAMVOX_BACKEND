const SessionService = require("../services/sessionService");
const ApiResponse = require("../utils/ApiResponse");
const asyncHandler = require("../utils/asyncHandler");
const { STATUS_CODES, API_MESSAGES } = require("../constants");

// ==========================================
// 1. SESSION DIRECTORY & DETAILS (PHASE 1)
// ==========================================

const getActiveSessions = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const currentDeviceId = req.deviceId; // Provided by requestContextMiddleware

  const result = await SessionService.getActiveSessions(userId, currentDeviceId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.SESSIONS_FETCHED)
  );
});

const getSessionById = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  // 🔥 FIX: Safely fallback to req.params.id if the route is defined that way
  const sessionId = req.params.sessionId || req.params.id; 
  const currentDeviceId = req.deviceId;

  const result = await SessionService.getSessionById(userId, sessionId, currentDeviceId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.SESSION_DETAILS_FETCHED)
  );
});

// ==========================================
// 2. SESSION REVOCATION / LOGOUTS (PHASE 1)
// ==========================================

const revokeSession = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  // 🔥 FIX: Safely fallback to req.params.id
  const sessionId = req.params.sessionId || req.params.id;

  const result = await SessionService.revokeSession(userId, sessionId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const revokeOtherSessions = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const currentDeviceId = req.deviceId;

  const result = await SessionService.revokeOtherSessions(userId, currentDeviceId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const revokeAllSessions = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const result = await SessionService.revokeAllSessions(userId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

// ==========================================
// 3. FUTURE PROOFING (PHASE 2 & 3)
// ==========================================

const getCurrentSession = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const currentDeviceId = req.deviceId;

  const result = await SessionService.getCurrentSession(userId, currentDeviceId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.SESSION_DETAILS_FETCHED)
  );
});

const updateSessionName = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  // 🔥 FIX: Standardized to handle both :id and :sessionId route params
  const sessionId = req.params.sessionId || req.params.id; 
  const { deviceName } = req.body;

  const result = await SessionService.updateSessionName(userId, sessionId, deviceName);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.SESSION_NAME_UPDATED)
  );
});

const trustDevice = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  // 🔥 FIX: Standardized to handle both :id and :sessionId route params
  const sessionId = req.params.sessionId || req.params.id; 

  const result = await SessionService.trustDevice(userId, sessionId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const untrustDevice = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  // 🔥 FIX: Standardized to handle both :id and :sessionId route params
  const sessionId = req.params.sessionId || req.params.id; 

  const result = await SessionService.untrustDevice(userId, sessionId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, null, result.message)
  );
});

const getSessionStatistics = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  const result = await SessionService.getSessionStatistics(userId);

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.SESSION_STATS_FETCHED)
  );
});

const getSessionHistory = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const currentDeviceId = req.deviceId;
  const { page, limit } = req.query;

  const result = await SessionService.getSessionHistory(
    userId,
    page,
    limit,
    currentDeviceId
  );

  return res.status(STATUS_CODES.OK).json(
    new ApiResponse(STATUS_CODES.OK, result, API_MESSAGES.SESSIONS_FETCHED)
  );
});

module.exports = {
  getActiveSessions,
  getSessionById,
  revokeSession,
  revokeOtherSessions,
  revokeAllSessions,
  getCurrentSession,
  updateSessionName,
  trustDevice,
  untrustDevice,
  getSessionStatistics,
  getSessionHistory
};