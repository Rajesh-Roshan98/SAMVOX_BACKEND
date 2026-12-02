const AuthRepository = require("../repositories/authRepository");
const UserRepository = require("../repositories/userRepository");
const SessionRepository = require("../repositories/sessionRepository");
const SettingsRepository = require("../repositories/settingsRepository");

const TokenService = require("./tokenService");
const SessionService = require("./sessionService");
const CacheService = require("./cacheService");
const UserService = require("./userService"); // 🔥 ADDED: To trigger account deletion after Auth verifies password

const AuthDTO = require("../dto/auth.dto");
const SessionDTO = require("../dto/session.dto");
const AuthMapper = require("../mappers/authMapper");

const eventBus = require("../events/eventBus");
const ApiError = require("../utils/ApiError");
const { hashPassword } = require("../utils/hashPassword");
const { parseUserAgent } = require("../utils/deviceDetector");
const { generateNumericOTP } = require("../utils/helpers");
const logger = require("../config/loggerConfig"); 

const crypto = require("crypto");
const encrypt = require("../security/encrypt");
const decrypt = require("../security/decrypt");

const { STATUS_CODES, API_MESSAGES, ERROR_CODES, EVENT_CONSTANTS, APP_CONSTANTS } = require("../constants");

const AuthService = {
  // ==========================================
  // 1. REGISTRATION & VERIFICATION
  // ==========================================

  registerUser: async (bodyData, clientIp) => {
    const cleanData = AuthDTO.registerDto(bodyData);

    // 1. Check for duplicates
    const [existingEmail, existingUsername] = await Promise.all([
      UserRepository.findByEmail(cleanData.email),
      cleanData.username ? UserRepository.findByUsername(cleanData.username) : Promise.resolve(null)
    ]);

    if (existingEmail && existingEmail.isEmailVerified) {
      throw new ApiError(STATUS_CODES.CONFLICT, "Email is already registered", [], ERROR_CODES.USER_002);
    }

    if (existingUsername && (!existingEmail || existingUsername._id.toString() !== existingEmail._id.toString())) {
      throw new ApiError(STATUS_CODES.CONFLICT, "Username is already taken", [], ERROR_CODES.USER_002);
    }

    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.EMAIL_VERIFICATION;

    // 2A. Resumable Verification: If unverified account already exists, refresh info & reissue OTP
    if (existingEmail && !existingEmail.isEmailVerified) {
      existingEmail.name = cleanData.name;
      existingEmail.password = cleanData.password;
      if (cleanData.username) existingEmail.username = cleanData.username;
      await existingEmail.save();

      // Guarantee default settings exist even if an earlier registration attempt was interrupted
      try {
        await SettingsRepository.createDefaultSettings(existingEmail._id);
      } catch (settingsErr) {
        if (settingsErr?.code !== 11000) throw settingsErr;
      }

      await AuthRepository.deleteOtpsByEmailAndPurpose(existingEmail.email, purpose);
      const refreshedOtp = generateNumericOTP();
      await AuthRepository.createOtp({
        userId: existingEmail._id,
        email: existingEmail.email,
        otp: refreshedOtp,
        purpose,
        requestedIp: clientIp,
      });

      await CacheService.setOtpCooldown(existingEmail.email);

      eventBus.emit(EVENT_CONSTANTS.AUTH.OTP_GENERATED, {
        email: existingEmail.email,
        otp: refreshedOtp,
        purpose: "EMAIL_VERIFICATION",
      });

      return AuthMapper.toRegisterResponse(existingEmail);
    }

    // 2B. Create New User (Password is hashed automatically by User Schema pre-save hook)
    const newUser = await UserRepository.createUser(cleanData);

    // 3. 🔥 GUARANTEED ONBOARDING: Create default Settings record immediately (rollback user if failed)
    try {
      await SettingsRepository.createDefaultSettings(newUser._id);
    } catch (err) {
      await newUser.deleteOne().catch(() => {});
      throw err;
    }

    // 4. Generate 6-digit OTP
    const otpCode = generateNumericOTP();
    await AuthRepository.createOtp({
      userId: newUser._id,
      email: newUser.email,
      otp: otpCode, // Will be hashed automatically by Otp Schema pre-save hook
      purpose,
      requestedIp: clientIp,
    });

    await CacheService.setOtpCooldown(newUser.email);

    // 5. Emit Events (Offloads email dispatch to BullMQ)
    eventBus.emit(EVENT_CONSTANTS.AUTH.REGISTERED, { userId: newUser._id, email: newUser.email, name: newUser.name });
    eventBus.emit(EVENT_CONSTANTS.AUTH.OTP_GENERATED, { email: newUser.email, otp: otpCode, purpose: "EMAIL_VERIFICATION" });

    return AuthMapper.toRegisterResponse(newUser);
  },

  verifyEmail: async (bodyData) => {
    const cleanData = AuthDTO.verifyOtpDto(bodyData);
    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.EMAIL_VERIFICATION;

    // 1. Find the latest OTP for this email
    const otpRecord = await AuthRepository.findLatestOtp(cleanData.email, purpose);
    if (!otpRecord) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, "No verification code was found. Please request a new code.", [], ERROR_CODES.AUTH_009);
    }

    if (otpRecord.isUsed) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "This verification code has already been used. Please request a new code.", [], ERROR_CODES.AUTH_009);
    }

    if (otpRecord.expiresAt && Date.now() > new Date(otpRecord.expiresAt).getTime()) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "The verification code has expired. Please request a new code.", [], ERROR_CODES.AUTH_010);
    }

    const maxOtpAttempts = APP_CONSTANTS.AUTH?.OTP_MAX_ATTEMPTS || 3;
    const isEmailOtpMaxExceeded = typeof otpRecord.isMaxAttemptsExceeded === "function"
      ? otpRecord.isMaxAttemptsExceeded()
      : (otpRecord.attempts !== undefined && otpRecord.attempts >= maxOtpAttempts);

    if (isEmailOtpMaxExceeded) {
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. This code is no longer valid. Please request a new one.", [], ERROR_CODES.AUTH_011);
    }

    // 2. Mathematically verify the hash
    const isMatch = await otpRecord.isOtpCorrect(cleanData.otp);
    if (!isMatch) {
      await AuthRepository.incrementOtpAttempts(otpRecord._id);
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid verification code. Please check your email and try again.", [], ERROR_CODES.AUTH_009);
    }

    // 3. Mark as used and Verify User
    await AuthRepository.markOtpAsUsed(otpRecord._id);
    const user = await AuthRepository.updateEmailVerificationStatus(cleanData.email);

    eventBus.emit(EVENT_CONSTANTS.AUTH.EMAIL_VERIFIED, { userId: user._id, email: user.email, name: user.name });
    return { success: true, message: API_MESSAGES.EMAIL_VERIFIED };
  },

  resendVerificationOtp: async (bodyData, clientIp) => {
    const cleanData = AuthDTO.sendOtpDto(bodyData);
    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.EMAIL_VERIFICATION;

    // 1. Redis Cooldown Check (Prevents SMS/Email spamming)
    const canSend = await CacheService.checkOtpCooldown(cleanData.email);
    if (!canSend) {
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Please wait before requesting a new code.", [], ERROR_CODES.AUTH_012);
    }

    const user = await UserRepository.findByEmail(cleanData.email);
    if (!user) throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);

    if (user.isEmailVerified) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Email address is already verified. Please sign in.", [], ERROR_CODES.AUTH_021);
    }

    // 2. Clear old OTPs and Generate new one
    await AuthRepository.deleteOtpsByEmailAndPurpose(cleanData.email, purpose);
    const otpCode = generateNumericOTP();
    await AuthRepository.createOtp({
      userId: user._id,
      email: cleanData.email,
      otp: otpCode,
      purpose: purpose,
      requestedIp: clientIp
    });

    await CacheService.setOtpCooldown(cleanData.email);
    eventBus.emit(EVENT_CONSTANTS.AUTH.OTP_GENERATED, { email: cleanData.email, otp: otpCode, purpose: purpose });

    return { success: true, message: API_MESSAGES.OTP_SENT };
  },

  // ==========================================
  // 2. LOGIN & SESSION
  // ==========================================

  loginUser: async (bodyData, requestMetadata) => {
    const cleanData = AuthDTO.loginDto(bodyData);

    // 1. Fetch User allowing soft-deleted recovery grace period lookup
    const user = await UserRepository.findForLogin(cleanData.identifier);
    if (!user) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, API_MESSAGES.INVALID_CREDENTIALS, [], ERROR_CODES.AUTH_007);
    }

    // 2. Security Check: Is Account Locked via brute force?
    if (user.isLocked()) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.ACCOUNT_LOCKED_MSG, [], ERROR_CODES.AUTH_004);
    }

    // 🔥 Security Check: Enforce isActive for deactivated or suspended accounts
    if (user.isActive === false) {
      throw new ApiError(
        STATUS_CODES.FORBIDDEN,
        API_MESSAGES.ACCOUNT_SUSPENDED,
        [],
        ERROR_CODES.AUTH_003
      );
    }

    // 3. Verify Password
    const isMatch = await user.isPasswordCorrect(cleanData.password);
    if (!isMatch) {
      const maxAttempts = APP_CONSTANTS.AUTH?.MAX_LOGIN_ATTEMPTS || 5;
      const lockDuration = APP_CONSTANTS.AUTH?.ACCOUNT_LOCK_DURATION_MINUTES || 15;

      // 🔥 Atomic database update: prevents race condition on concurrent brute-force attacks
      const updatedUser = await AuthRepository.incrementFailedLoginAttempts(
        user._id,
        maxAttempts,
        lockDuration
      );

      if (updatedUser?.lockUntil && updatedUser.failedLoginAttempts >= maxAttempts) {
        eventBus.emit(EVENT_CONSTANTS.AUTH.LOCKOUT_TRIGGERED, { email: user.email });
      }

      throw new ApiError(STATUS_CODES.UNAUTHORIZED, API_MESSAGES.INVALID_CREDENTIALS, [], ERROR_CODES.AUTH_007);
    }

    // 4. Security Check: Is Email Verified?
    if (!user.isEmailVerified) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Please verify your email first.", [], ERROR_CODES.AUTH_008);
    }

    // 5. Account Restoration Check: If account is soft-deleted and inside grace period, restore it
    if (user.isDeleted && user.deletionScheduledAt) {
      if (new Date() < new Date(user.deletionScheduledAt)) {
        await UserRepository.restoreAccount(user._id);
        user.isDeleted = false;
        user.deletionScheduledAt = null;
        eventBus.emit(EVENT_CONSTANTS.AUTH.ACCOUNT_RESTORED, { userId: user._id, email: user.email });
        logger.info(`♻️ Account successfully restored during login for user: ${user._id}`);
      } else {
        throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Account deletion grace period has expired.", [], ERROR_CODES.AUTH_007);
      }
    }

    // 6. Reset brute-force trackers AND record Last Login IP/Time
    await AuthRepository.recordSuccessfulLogin(user._id, requestMetadata.clientIp);

    // ==========================================
    // 🔥 7. ENFORCE MAX_ACTIVE_SESSIONS_PER_USER (FIFO Eviction)
    // ==========================================
    const maxSessions = APP_CONSTANTS.SESSION?.MAX_ACTIVE_SESSIONS_PER_USER || APP_CONSTANTS.AUTH?.MAX_ACTIVE_SESSIONS_PER_USER || 5;

    // Check if this device is already registered
    const existingDeviceSession = await SessionRepository.findCurrentSession(user._id, cleanData.deviceId);

    // If logging in from a NEW device and session cap is reached, evict the least recently active session
    if (!existingDeviceSession) {
      const activeCount = await SessionRepository.countActiveSessions(user._id);

      if (activeCount >= maxSessions) {
        const oldestSession = await SessionRepository.findOldestSession(user._id, cleanData.deviceId);
        if (oldestSession) {
          await SessionService.revokeSession(user._id, oldestSession._id.toString());
          logger.info(`♻️ Evicted oldest session (${oldestSession._id}) for user ${user._id} to enforce MAX_ACTIVE_SESSIONS (${maxSessions})`);
        }
      }
    }

    // 8. Parse Device Metadata from User-Agent & Request Context
    const rawUserAgent = requestMetadata?.userAgent || "";
    const { browser, os } = parseUserAgent(rawUserAgent);

    const tokens = TokenService.generateAuthTokens(user, cleanData.deviceId);
    const decodedRefresh = TokenService.decodeToken(tokens.refreshToken);
    const hashedRefreshToken = TokenService.hashToken(tokens.refreshToken);

    const sessionExpiry = new Date(Date.now() + APP_CONSTANTS.AUTH.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

    const session = await SessionRepository.createSession({
      userId: user._id,
      refreshTokenHash: hashedRefreshToken,
      deviceId: cleanData.deviceId,
      deviceName: cleanData.deviceName || `${browser} on ${os}`,
      browser: browser,
      os: os,
      userAgent: rawUserAgent,
      ipAddress: requestMetadata?.clientIp || APP_CONSTANTS.SESSION?.DEFAULT_IP || "127.0.0.1",
      location: requestMetadata?.location || APP_CONSTANTS.SESSION?.DEFAULT_LOCATION || "Unknown Location",
      tokenFamily: decodedRefresh.tokenFamily,
      expiresAt: sessionExpiry,
      isRevoked: false,
    });

    eventBus.emit(EVENT_CONSTANTS.AUTH.LOGGED_IN, { userId: user._id, ipAddress: requestMetadata.clientIp, deviceName: cleanData.deviceName });
    eventBus.emit(EVENT_CONSTANTS.SESSION.CREATED, { userId: user._id, sessionId: session._id, deviceName: session.deviceName });

    return AuthMapper.toLoginResponse(user, tokens, session);
  },

  refreshAccessToken: async (bodyData, csrfContextId = null, requestMetadata = {}) => {
    const cleanData = SessionDTO.refreshTokenDto(bodyData);

    if (!cleanData.refreshToken) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Refresh token missing.", [], ERROR_CODES.AUTH_013);
    }

    // 1. Verify cryptographic signature of the old refresh token
    let decoded;
    try {
      decoded = TokenService.verifyRefreshToken(cleanData.refreshToken);
    } catch {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Invalid or expired refresh token.", [], ERROR_CODES.AUTH_013);
    }
    
    // 2. Hash it to find it securely in MongoDB
    const hashedToken = TokenService.hashToken(cleanData.refreshToken);
    const activeSession = await SessionRepository.findSessionByToken(decoded.userId, hashedToken);

    // 3. ENTERPRISE SECURITY: Token Reuse Detection
    if (!activeSession) {
      logger.warn(`🚨 SECURITY: Refresh token reuse detected for user ${decoded.userId}`);
      if (decoded.tokenFamily) {
        await SessionRepository.revokeTokenFamily(decoded.tokenFamily);
      }
      eventBus.emit(EVENT_CONSTANTS.AUTH.TOKEN_REUSED, { userId: decoded.userId });
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Session expired for security reasons.", [], ERROR_CODES.AUTH_014);
    }

    // 4. Validate CSRF Session Binding during refresh (Strict: Must match active session)
    if (!csrfContextId || csrfContextId !== activeSession._id.toString()) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "CSRF token session context mismatch during token refresh.", [], ERROR_CODES.AUTH_009);
    }

    // 5. Issue new tokens PRESERVING the existing tokenFamily
    const user = await UserRepository.findById(decoded.userId);
    const deviceId = cleanData.deviceId || activeSession.deviceId;
    const newTokens = TokenService.generateAuthTokens(user, deviceId, decoded.tokenFamily);
    const newHashedRefresh = TokenService.hashToken(newTokens.refreshToken);

    await SessionRepository.updateSession(activeSession._id, {
      refreshTokenHash: newHashedRefresh,
      tokenFamily: decoded.tokenFamily,
      lastActiveAt: new Date(),
      ...(requestMetadata.clientIp && { ipAddress: requestMetadata.clientIp }),
      ...(requestMetadata.userAgent && { browser: requestMetadata.userAgent })
    });

    const tokenResponse = AuthMapper.toTokenResponse(newTokens);
    return { ...tokenResponse, sessionId: activeSession._id.toString() };
  },

  logout: async (authHeader, bodyData, userId, fallbackDeviceId = null) => {
    const cleanData = SessionDTO.logoutDeviceDto(bodyData);
    const targetDeviceId = cleanData.deviceId || fallbackDeviceId;

    // 1. Blacklist the Access Token in Redis
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const accessToken = authHeader.split(" ")[1];
      const decoded = TokenService.decodeToken(accessToken);
      if (decoded && decoded.exp) {
        await CacheService.blacklistToken(accessToken, decoded.exp);
      }
    }

    // 2. Revoke the specific device session in MongoDB
    if (targetDeviceId) {
      const session = await SessionRepository.findCurrentSession(userId, targetDeviceId);
      if (session) {
        await SessionService.revokeSession(userId, session._id.toString());
      }
    }

    eventBus.emit(EVENT_CONSTANTS.AUTH.LOGGED_OUT, { userId, deviceId: targetDeviceId });
    return { success: true, message: API_MESSAGES.LOGOUT_SUCCESS };
  },

  logoutAll: async (authHeader, userId) => {
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const accessToken = authHeader.split(" ")[1];
      const decoded = TokenService.decodeToken(accessToken);
      if (decoded && decoded.exp) {
        await CacheService.blacklistToken(accessToken, decoded.exp);
      }
    }

    await SessionService.revokeAllSessions(userId);
    return { success: true, message: API_MESSAGES.LOGOUT_ALL_SUCCESS };
  },

  // ==========================================
  // 3. PASSWORD MANAGEMENT
  // ==========================================

  forgotPassword: async (bodyData, clientIp) => {
    const cleanData = AuthDTO.forgotPasswordDto(bodyData);
    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.PASSWORD_RESET;

    // 1. Verify user exists before doing anything else
    const user = await UserRepository.findByEmail(cleanData.email);
    if (!user) {
      throw new ApiError(
        STATUS_CODES.NOT_FOUND,
        "No account is registered with this email address.",
        [],
        ERROR_CODES.USER_001
      );
    }

    if (user.isActive === false) {
      throw new ApiError(
        STATUS_CODES.FORBIDDEN,
        "This account has been deactivated. Please contact support.",
        [],
        ERROR_CODES.AUTH_003
      );
    }

    // 2. Redis Cooldown Check (Prevents email spamming & brute-force flooding)
    const canSend = await CacheService.checkOtpCooldown(cleanData.email);
    if (!canSend) {
      throw new ApiError(
        STATUS_CODES.TOO_MANY_REQUESTS,
        "Please wait before requesting a new password reset code.",
        [],
        ERROR_CODES.AUTH_012
      );
    }

    // 3. Invalidate all previous active password-reset OTPs for this email
    await AuthRepository.deleteOtpsByEmailAndPurpose(cleanData.email, purpose);

    const otpCode = generateNumericOTP();
    await AuthRepository.createOtp({
      userId: user._id,
      email: user.email,
      otp: otpCode,
      purpose: purpose,
      requestedIp: clientIp
    });

    // 4. Set Redis cooldown
    await CacheService.setOtpCooldown(cleanData.email);

    eventBus.emit(EVENT_CONSTANTS.AUTH.OTP_GENERATED, { email: user.email, otp: otpCode, purpose: "PASSWORD_RESET" });

    return { success: true, message: API_MESSAGES.FORGOT_PASSWORD_OTP_SENT };
  },

  verifyResetOtp: async (bodyData) => {
    const cleanData = AuthDTO.verifyOtpDto(bodyData);
    const otpRecord = await AuthRepository.findLatestOtp(cleanData.email, APP_CONSTANTS.AUTH.OTP_PURPOSES.PASSWORD_RESET);
    
    if (!otpRecord) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, "No verification code was found. Please request a new code.", [], ERROR_CODES.AUTH_009);
    }

    if (otpRecord.isUsed) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "This verification code has already been used. Please request a new code.", [], ERROR_CODES.AUTH_009);
    }

    if (otpRecord.expiresAt && Date.now() > new Date(otpRecord.expiresAt).getTime()) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "The verification code has expired. Please request a new code.", [], ERROR_CODES.AUTH_010);
    }

    const maxOtpAttempts = APP_CONSTANTS.AUTH?.OTP_MAX_ATTEMPTS || 3;
    const isResetOtpMaxExceeded = typeof otpRecord.isMaxAttemptsExceeded === "function"
      ? otpRecord.isMaxAttemptsExceeded()
      : (otpRecord.attempts !== undefined && otpRecord.attempts >= maxOtpAttempts);

    if (isResetOtpMaxExceeded) {
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. This code is no longer valid. Please request a new one.", [], ERROR_CODES.AUTH_012);
    }

    const isMatch = await otpRecord.isOtpCorrect(cleanData.otp);
    if (!isMatch) {
      await AuthRepository.incrementOtpAttempts(otpRecord._id);
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid verification code. Please check your email and try again.", [], ERROR_CODES.AUTH_009);
    }

    // Note: Do NOT mark as used here. It must only be consumed in resetPassword.
    return { success: true, message: "OTP verified successfully. You may now reset your password." };
  },

  resetPassword: async (bodyData) => {
    const cleanData = AuthDTO.resetPasswordDto(bodyData);
    
    // 1. Find and verify the OTP with granular checks
    const otpRecord = await AuthRepository.findLatestOtp(cleanData.email, APP_CONSTANTS.AUTH.OTP_PURPOSES.PASSWORD_RESET);
    if (!otpRecord) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, "No verification code was found. Please request a new code.", [], ERROR_CODES.AUTH_009);
    }

    if (otpRecord.isUsed) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "This verification code has already been used. Please request a new code.", [], ERROR_CODES.AUTH_009);
    }

    if (otpRecord.expiresAt && Date.now() > new Date(otpRecord.expiresAt).getTime()) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "The verification code has expired. Please request a new code.", [], ERROR_CODES.AUTH_010);
    }

    const maxOtpAttempts = APP_CONSTANTS.AUTH?.OTP_MAX_ATTEMPTS || 3;
    const isResetMaxExceeded = typeof otpRecord.isMaxAttemptsExceeded === "function"
      ? otpRecord.isMaxAttemptsExceeded()
      : (otpRecord.attempts !== undefined && otpRecord.attempts >= maxOtpAttempts);

    if (isResetMaxExceeded) {
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. This code is no longer valid. Please request a new one.", [], ERROR_CODES.AUTH_012);
    }

    const isMatch = await otpRecord.isOtpCorrect(cleanData.otp);
    if (!isMatch) {
      await AuthRepository.incrementOtpAttempts(otpRecord._id);
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid verification code. Please check your email and try again.", [], ERROR_CODES.AUTH_009);
    }

    // 2. Consume OTP
    await AuthRepository.markOtpAsUsed(otpRecord._id); 

    // 3. Find User with existing password hash
    const user = (await UserRepository.findByEmail(cleanData.email)) || (await AuthRepository.findUserWithPasswordByEmail(cleanData.email));
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    // 4. Prevent old password reuse!
    if (typeof user.isPasswordCorrect === "function") {
      const isSamePassword = await user.isPasswordCorrect(cleanData.newPassword);
      if (isSamePassword) {
        throw new ApiError(
          STATUS_CODES.BAD_REQUEST,
          "Your new password cannot be the same as your previous password. Please choose a new, unique password.",
          [],
          ERROR_CODES.AUTH_023
        );
      }
    }
    
    // 5. Hash and update password explicitly
    const hashedPassword = await hashPassword(cleanData.newPassword);
    await AuthRepository.updatePassword(user._id, hashedPassword);
    
    // 6. Nuke all active sessions and disconnect open sockets across all devices
    await SessionService.revokeAllSessions(user._id);
    eventBus.emit(EVENT_CONSTANTS.SESSION.ALL_REVOKED, { userId: user._id.toString() });

    eventBus.emit(EVENT_CONSTANTS.AUTH.PASSWORD_CHANGED, { userId: user._id, email: user.email });
    return { success: true, message: API_MESSAGES.PASSWORD_RESET_SUCCESS };
  },

  changePassword: async (userId, bodyData, requestMetadata = {}, authHeader = null) => {
    const cleanData = AuthDTO.changePasswordDto(bodyData);

    // 1. Blacklist caller's active JWT in Redis
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const accessToken = authHeader.split(" ")[1];
      const decoded = TokenService.decodeToken(accessToken);
      if (decoded && decoded.exp) {
        await CacheService.blacklistToken(accessToken, decoded.exp);
      }
    }
    
    // 🔥 Single query: gets user + password directly by ID
    const dbUser = await AuthRepository.findUserWithPasswordById(userId);
    if (!dbUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    if (!(await dbUser.isPasswordCorrect(cleanData.currentPassword))) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Incorrect current password", [], ERROR_CODES.AUTH_022);
    }

    if (cleanData.currentPassword === cleanData.newPassword) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "New password cannot be the same as current", [], ERROR_CODES.AUTH_023);
    }

    // 1. Hash and update password explicitly
    const hashedPassword = await hashPassword(cleanData.newPassword);
    await AuthRepository.updatePassword(userId, hashedPassword);
    
    // 2. Secure the account by terminating old sessions and evicting all open sockets
    await SessionService.revokeAllSessions(userId);
    eventBus.emit(EVENT_CONSTANTS.SESSION.ALL_REVOKED, { userId: userId.toString() });
    
    eventBus.emit(EVENT_CONSTANTS.AUTH.PASSWORD_CHANGED, {
      userId: dbUser._id,
      email: dbUser.email,
      deviceName: requestMetadata.deviceName || "Unknown Device",
      ipAddress: requestMetadata.clientIp || "Unknown IP",
      location: requestMetadata.location || "Unknown Location"
    });
    return { success: true, message: API_MESSAGES.PASSWORD_CHANGED };
  },

  // 🔥 ADDED: Scheduled Account Deletion (Delegating to UserService after Auth validation)
  deleteAccount: async (userId, bodyData, authHeader = null) => {
    const cleanData = AuthDTO.deleteAccountDto(bodyData);

    // 1. Blacklist caller's active JWT in Redis
    if (authHeader && authHeader.startsWith("Bearer ")) {
      const accessToken = authHeader.split(" ")[1];
      const decoded = TokenService.decodeToken(accessToken);
      if (decoded && decoded.exp) {
        await CacheService.blacklistToken(accessToken, decoded.exp);
      }
    }

    // 🔥 Single query: gets user + password directly by ID
    const dbUser = await AuthRepository.findUserWithPasswordById(userId);
    if (!dbUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    // 1. Password Verification (Auth Domain Responsibility)
    if (!(await dbUser.isPasswordCorrect(cleanData.password))) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Incorrect password", [], ERROR_CODES.AUTH_022);
    }

    // 2. Delegate the actual scheduling to the User Domain
    const result = await UserService.scheduleAccountDeletion(userId);

    // 3. Log out the user immediately across all devices and sever all active websockets
    await SessionService.revokeAllSessions(userId);
    eventBus.emit(EVENT_CONSTANTS.SESSION.ALL_REVOKED, { userId: userId.toString() });

    // Wipe any active OTPs to prevent lingering access codes
    await AuthRepository.deleteUserOtps(dbUser.email);

    return result;
  },

  // ==========================================
  // 3B. STEP-UP IDENTITY VERIFICATION (FOR SENSITIVE ACTIONS LIKE GDPR EXPORT)
  // ==========================================

  sendStepUpOtp: async (userId, clientIp) => {
    const user = await UserRepository.findById(userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    const canSend = await CacheService.checkOtpCooldown(user.email);
    if (!canSend) {
      throw new ApiError(
        STATUS_CODES.TOO_MANY_REQUESTS,
        "Please wait before requesting a new verification code.",
        [],
        ERROR_CODES.AUTH_012
      );
    }

    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.TWO_FACTOR;
    await AuthRepository.deleteOtpsByEmailAndPurpose(user.email, purpose);

    const otpCode = generateNumericOTP();
    await AuthRepository.createOtp({
      userId: user._id,
      email: user.email,
      otp: otpCode,
      purpose,
      requestedIp: clientIp,
    });

    await CacheService.setOtpCooldown(user.email);
    eventBus.emit(EVENT_CONSTANTS.AUTH.OTP_GENERATED, {
      email: user.email,
      otp: otpCode,
      purpose,
    });

    return { success: true, message: API_MESSAGES.OTP_SENT };
  },

  verifyStepUpIdentity: async (userId, bodyData) => {
    const cleanData = AuthDTO.verifyIdentityDto(bodyData);
    const dbUser = await AuthRepository.findUserWithPasswordById(userId);
    if (!dbUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    if (cleanData.method === "otp") {
      const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.TWO_FACTOR;
      const otpRecord = await AuthRepository.findLatestOtp(dbUser.email, purpose);
      if (!otpRecord || otpRecord.isUsed) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid or already used verification code.", [], ERROR_CODES.AUTH_009);
      }
      if (otpRecord.expiresAt && Date.now() > new Date(otpRecord.expiresAt).getTime()) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "The verification code has expired.", [], ERROR_CODES.AUTH_010);
      }
      const isOtpValid = await otpRecord.isOtpCorrect(cleanData.otp);
      if (!isOtpValid) {
        await AuthRepository.incrementOtpAttempts(otpRecord._id);
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid verification code.", [], ERROR_CODES.AUTH_009);
      }
      await AuthRepository.markOtpAsUsed(otpRecord._id);
    } else {
      if (!cleanData.password || !(await dbUser.isPasswordCorrect(cleanData.password))) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "Incorrect password.", [], ERROR_CODES.AUTH_006);
      }
    }

    const verificationToken = crypto.randomBytes(24).toString("hex");
    await CacheService.setStepUpVerificationToken(
      userId,
      verificationToken,
      APP_CONSTANTS.TTL.FIVE_MINUTES
    );

    return {
      verified: true,
      verificationToken,
      expiresInSeconds: APP_CONSTANTS.TTL.FIVE_MINUTES,
      message: "Identity verified. You can now export your data.",
    };
  },

  consumeStepUpToken: async (userId, verificationToken) => {
    return await CacheService.consumeStepUpVerificationToken(userId, verificationToken);
  },

  // ==========================================
  // 4. FUTURE PROOFING (PHASE 2 & 3)
  // ==========================================
  
  enableTwoFactor: async (userId) => {
    throw new ApiError(STATUS_CODES.NOT_IMPLEMENTED, "2FA functionality arriving in Phase 2.", [], ERROR_CODES.SYS_001);
  },

  disableTwoFactor: async (userId, bodyData) => {
    throw new ApiError(STATUS_CODES.NOT_IMPLEMENTED, "2FA functionality arriving in Phase 2.", [], ERROR_CODES.SYS_001);
  },

  verifyTwoFactor: async (bodyData) => {
    throw new ApiError(STATUS_CODES.NOT_IMPLEMENTED, "2FA functionality arriving in Phase 2.", [], ERROR_CODES.SYS_001);
  },

  loginWithGoogle: async (oauthData) => {
    throw new ApiError(STATUS_CODES.NOT_IMPLEMENTED, "OAuth functionality arriving in Phase 3.", [], ERROR_CODES.SYS_001);
  },

  loginWithGithub: async (oauthData) => {
    throw new ApiError(STATUS_CODES.NOT_IMPLEMENTED, "OAuth functionality arriving in Phase 3.", [], ERROR_CODES.SYS_001);
  }
};

module.exports = AuthService;