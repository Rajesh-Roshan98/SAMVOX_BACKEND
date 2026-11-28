const SanitizeData = require("../utils/sanitizeData");
const { APP_CONSTANTS } = require("../constants");

/**
 * Session Module Data Transfer Objects (DTOs)
 * Sanitizes incoming requests AND structures outgoing session response data.
 */
const SessionDTO = {
    // ==========================================
    // 1. INCOMING REQUEST DTOs (Input Sanitization)
    // ==========================================

    refreshTokenDto: (bodyData = {}, cookieData = {}) => {
        const rawToken = cookieData.samvox_refresh_token || bodyData.refreshToken || "";
        const rawDeviceId = bodyData.deviceId || "";
        const rawDeviceName = bodyData.deviceName || "";

        const sanitizedObj = {
        refreshToken: rawToken.trim() || undefined,
        deviceId: rawDeviceId.trim() || undefined,
        deviceName: SanitizeData ? SanitizeData.escapeHtml(rawDeviceName.trim()) : rawDeviceName.trim()
        };

        return SanitizeData ? SanitizeData.cleanObject(sanitizedObj) : sanitizedObj;
    },

    sessionIdParamDto: (paramsData = {}) => {
        return {
        sessionId: paramsData.sessionId || paramsData.id || null
        };
    },

    logoutDeviceDto: (bodyData = {}) => {
        const rawDeviceId = bodyData.deviceId || "";
        return {
        deviceId: rawDeviceId.trim() || null
        };
    },

    revokeOtherSessionsDto: (bodyData = {}, currentDeviceId = null) => {
        const rawDeviceId = bodyData.currentDeviceId || currentDeviceId || "";
        return {
        currentDeviceId: rawDeviceId.trim() || null
        };
    },

    paginationDto: (queryData = {}) => {
        return {
        page: Math.max(parseInt(queryData.page, 10) || APP_CONSTANTS.DEFAULT_PAGE, 1),
        limit: Math.min(
            Math.max(parseInt(queryData.limit, 10) || APP_CONSTANTS.SESSION.MAX_ACTIVE_SESSIONS_PER_USER, 1),
            APP_CONSTANTS.SESSION.MAX_ACTIVE_SESSIONS_PER_USER
        )
        };
    },

    // ==========================================
    // 2. OUTGOING RESPONSE DTOs (Without Message Strings)
    // ==========================================

    /**
     * Builds response envelope for a single session operation (e.g., current session).
     * 
     * @param {Object} mappedSession - The sanitized session object from SessionMapper.
     */
    buildSessionResponse: (mappedSession) => {
        return {
        session: mappedSession || null,
        };
    },

    /**
     * Builds response envelope for active session directory list views.
     * Includes total active session counts for multi-device dashboard UI.
     * 
     * @param {Array} mappedSessions - Array of sanitized sessions from SessionMapper.
     */
    buildSessionListResponse: (mappedSessions = []) => {
        const validSessions = Array.isArray(mappedSessions) ? mappedSessions : [];
        
        return {
        totalActiveSessions: validSessions.length,
        sessions: validSessions,
        };
    },

    /**
     * Builds detailed response envelope for single-session security inspections.
     * 
     * @param {Object} mappedSession - Detailed sanitized session from SessionMapper.
     */
    buildSessionDetailsResponse: (mappedSession) => {
        return {
        session: mappedSession || null,
        };
    },

    /**
     * Builds response envelope for session statistics (Future Phase 2/3 requirement).
     * Aggregates total devices, active counts, and platform breakdown.
     * 
     * @param {Object} stats - Raw statistics object from the database/service.
     */
    buildSessionStatisticsResponse: (stats = {}) => {
        return {
        statistics: {
            totalSessions: stats.totalSessions ?? 0,
            activeDevices: stats.activeDevices ?? 0,
            trustedDevices: stats.trustedDevices ?? 0,
            deviceBreakdown: {
            web: stats.webDevices ?? 0,
            mobile: stats.mobileDevices ?? 0,
            desktop: stats.desktopDevices ?? 0,
            other: stats.otherDevices ?? 0,
            },
        },
        };
    },
};

module.exports = SessionDTO;