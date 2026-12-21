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
const envConfig = require("../config/envConfig");
const encrypt = require("../security/encrypt");
const decrypt = require("../security/decrypt");

const { STATUS_CODES, API_MESSAGES, ERROR_CODES, EVENT_CONSTANTS, APP_CONSTANTS } = require("../constants");

const AuthService = {
  _generateUniqueUsername: async (name, email) => {
    const emailLocal = String(email || "").split("@")[0] || "";
    const rawBase = String(name || emailLocal || "samvox")
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "");
    const base = (rawBase.length >= 3 ? rawBase : `user_${rawBase || "sam"}`).slice(0, 22);

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const suffix = Math.floor(1000 + Math.random() * 9000);
      const candidate = `${base}_${suffix}`.slice(0, 30);
      const existing = await UserRepository.findByUsername(candidate);
      if (!existing) return candidate;
    }

    return `user_${Date.now().toString(36).slice(-8)}`.slice(0, 30);
  },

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
      throw new ApiError(STATUS_CODES.CONFLICT, "Username is already taken", [], ERROR_CODES.PROFILE_002);
    }

    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.EMAIL_VERIFICATION;

    // 2A. Resumable Verification: If unverified account already exists, refresh info & reissue OTP
    if (existingEmail && !existingEmail.isEmailVerified) {
      existingEmail.name = cleanData.name;
      existingEmail.password = cleanData.password;
      if (cleanData.username) {
        existingEmail.username = cleanData.username;
      } else if (!existingEmail.username) {
        existingEmail.username = await AuthService._generateUniqueUsername(cleanData.name, cleanData.email);
      }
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
    if (!cleanData.username) {
      cleanData.username = await AuthService._generateUniqueUsername(cleanData.name, cleanData.email);
    }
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

  verifyEmail: async (bodyData, requestMetadata = {}) => {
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

    // 4. Auto-issue login session so user enters the app immediately without re-typing password
    const deviceId = cleanData.deviceId || `web-${user._id.toString()}`;
    const sessionData = await AuthService._issueLoginSession(
      user,
      deviceId,
      cleanData.deviceName,
      { ...requestMetadata, skipLoginAlert: true }
    );

    return {
      ...sessionData,
      message: API_MESSAGES.EMAIL_VERIFIED,
    };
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

    // 6. Check if 2FA is enabled on User or Settings
    const twoFactorResponse = await AuthService._createTwoFactorChallengeIfEnabled(user, requestMetadata);
    if (twoFactorResponse) {
      return twoFactorResponse;
    }

    return await AuthService._issueLoginSession(user, cleanData.deviceId, cleanData.deviceName, requestMetadata);
  },

  _createTwoFactorChallengeIfEnabled: async (user, requestMetadata = {}) => {
    const userSettings = await SettingsRepository.findByUserId(user._id);
    const is2FAEnabled = Boolean(user.twoFactorEnabled || userSettings?.security?.twoFactorEnabled);
    if (!is2FAEnabled) return null;

    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.TWO_FACTOR;
    await AuthRepository.deleteOtpsByEmailAndPurpose(user.email, purpose);

    const otpCode = generateNumericOTP();
    await AuthRepository.createOtp({
      userId: user._id,
      email: user.email,
      otp: otpCode,
      purpose,
      requestedIp: requestMetadata?.clientIp,
    });

    const mfaToken = crypto.randomBytes(24).toString("hex");
    await CacheService.setMfaChallenge(
      mfaToken,
      { userId: user._id.toString(), email: user.email },
      APP_CONSTANTS.TTL.FIVE_MINUTES
    );

    eventBus.emit(EVENT_CONSTANTS.AUTH.OTP_GENERATED, {
      email: user.email,
      otp: otpCode,
      purpose,
    });

    return {
      requiresTwoFactor: true,
      mfaToken,
      email: user.email,
      message: "Two-factor verification code sent to your email.",
    };
  },

  _issueLoginSession: async (user, deviceId, deviceName, requestMetadata = {}) => {
    await AuthRepository.recordSuccessfulLogin(user._id, requestMetadata.clientIp);

    const maxSessions = APP_CONSTANTS.SESSION?.MAX_ACTIVE_SESSIONS_PER_USER || APP_CONSTANTS.AUTH?.MAX_ACTIVE_SESSIONS_PER_USER || 5;
    const existingDeviceSession = await SessionRepository.findCurrentSession(user._id, deviceId);

    if (!existingDeviceSession) {
      const activeCount = await SessionRepository.countActiveSessions(user._id);
      if (activeCount >= maxSessions) {
        const oldestSession = await SessionRepository.findOldestSession(user._id, deviceId);
        if (oldestSession) {
          await SessionService.revokeSession(user._id, oldestSession._id.toString());
          logger.info(`♻️ Evicted oldest session (${oldestSession._id}) for user ${user._id} to enforce MAX_ACTIVE_SESSIONS (${maxSessions})`);
        }
      }
    }

    const rawUserAgent = requestMetadata?.userAgent || "";
    const { browser, os } = parseUserAgent(rawUserAgent);

    const tokens = TokenService.generateAuthTokens(user, deviceId);
    const decodedRefresh = TokenService.decodeToken(tokens.refreshToken);
    const hashedRefreshToken = TokenService.hashToken(tokens.refreshToken);
    const sessionExpiry = new Date(Date.now() + APP_CONSTANTS.AUTH.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

    const session = await SessionRepository.createSession({
      userId: user._id,
      refreshTokenHash: hashedRefreshToken,
      deviceId,
      deviceName: deviceName || `${browser.split(" ")[0]} on ${os}`,
      browser,
      os,
      userAgent: rawUserAgent,
      ipAddress: requestMetadata?.clientIp || APP_CONSTANTS.SESSION?.DEFAULT_IP || "127.0.0.1",
      location: requestMetadata?.location || APP_CONSTANTS.SESSION?.DEFAULT_LOCATION || "Unknown Location",
      tokenFamily: decodedRefresh.tokenFamily,
      expiresAt: sessionExpiry,
      isRevoked: false,
    });

    eventBus.emit(EVENT_CONSTANTS.AUTH.LOGGED_IN, {
      userId: user._id,
      email: user.email,
      name: user.name,
      ipAddress: session.ipAddress,
      location: session.location,
      deviceName: session.deviceName,
      isNewDevice: !existingDeviceSession,
      skipLoginAlert: Boolean(requestMetadata?.skipLoginAlert),
    });
    eventBus.emit(EVENT_CONSTANTS.SESSION.CREATED, {
      userId: user._id,
      sessionId: session._id,
      deviceName: session.deviceName,
    });

    return AuthMapper.toLoginResponse(user, tokens, session);
  },

  _findOrCreateOAuthUser: async ({ provider, providerId, email, name, avatar }) => {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Verified email address is required from OAuth provider.", [], ERROR_CODES.AUTH_008);
    }

    let user = await UserRepository.findByEmail(normalizedEmail);
    const providerField = provider === "github" ? "githubId" : "googleId";

    if (user) {
      if (user.isActive === false) {
        throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.ACCOUNT_SUSPENDED, [], ERROR_CODES.AUTH_003);
      }
      if (user[providerField] && providerId && user[providerField] !== String(providerId)) {
        throw new ApiError(
          STATUS_CODES.CONFLICT,
          `This email is already linked to a different ${provider} account.`,
          [],
          ERROR_CODES.AUTH_007
        );
      }
      if (user.isDeleted && user.deletionScheduledAt) {
        if (new Date() < new Date(user.deletionScheduledAt)) {
          await UserRepository.restoreAccount(user._id);
          user.isDeleted = false;
          user.deletionScheduledAt = null;
          eventBus.emit(EVENT_CONSTANTS.AUTH.ACCOUNT_RESTORED, { userId: user._id, email: user.email });
        } else {
          throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Account deletion grace period has expired.", [], ERROR_CODES.AUTH_007);
        }
      }
      if (!user.isEmailVerified) {
        user.isEmailVerified = true;
      }
      if (!user[providerField] && providerId) {
        user[providerField] = String(providerId);
      }
      if (!user.avatar && avatar) {
        user.avatar = avatar;
      }
      if (!user.username) {
        user.username = await AuthService._generateUniqueUsername(user.name || name, normalizedEmail);
      }
      await user.save();
      return user;
    }

    const baseName = (name || normalizedEmail.split("@")[0] || "SAMVOX User").trim().slice(0, 50);
    const autoUsername = await AuthService._generateUniqueUsername(baseName, normalizedEmail);
    user = await UserRepository.createUser({
      name: baseName,
      username: autoUsername,
      email: normalizedEmail,
      authProvider: provider,
      [providerField]: String(providerId),
      avatar: avatar || "",
      isEmailVerified: true,
    });

    try {
      await SettingsRepository.createDefaultSettings(user._id);
    } catch (err) {
      await user.deleteOne().catch(() => {});
      throw err;
    }

    eventBus.emit(EVENT_CONSTANTS.AUTH.EMAIL_VERIFIED, {
      userId: user._id,
      email: user.email,
      name: user.name,
      authProvider: user.authProvider || provider,
      isOAuth: true,
    });

    return user;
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

    // 5. Verify user still exists and is active before rotating tokens
    const user = await UserRepository.findById(decoded.userId);
    if (!user || user.isDeleted || user.isActive === false) {
      await SessionRepository.revokeTokenFamily(decoded.tokenFamily);
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.ACCOUNT_SUSPENDED, [], ERROR_CODES.AUTH_003);
    }
    const deviceId = activeSession.deviceId;
    const newTokens = TokenService.generateAuthTokens(user, deviceId, decoded.tokenFamily);
    const newHashedRefresh = TokenService.hashToken(newTokens.refreshToken);

    const parsedDevice = requestMetadata.userAgent
      ? parseUserAgent(requestMetadata.userAgent)
      : null;

    await SessionRepository.updateSession(activeSession._id, {
      refreshTokenHash: newHashedRefresh,
      tokenFamily: decoded.tokenFamily,
      lastActiveAt: new Date(),
      ...(requestMetadata.clientIp && { ipAddress: requestMetadata.clientIp }),
      ...(parsedDevice && {
        browser: parsedDevice.browser,
        os: parsedDevice.os,
        userAgent: requestMetadata.userAgent,
      }),
    });

    const tokenResponse = AuthMapper.toTokenResponse(newTokens);
    return {
      ...tokenResponse,
      deviceId: activeSession.deviceId,
      user: AuthMapper.toUserResponse
        ? AuthMapper.toUserResponse(user)
        : {
            id: user._id.toString(),
            name: user.name,
            username: user.username,
            email: user.email,
            avatar: user.avatar,
            role: user.role,
            authProvider: user.authProvider,
            twoFactorEnabled: Boolean(user.twoFactorEnabled),
            isEmailVerified: Boolean(user.isEmailVerified),
          },
      sessionId: activeSession._id.toString(),
    };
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
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. This code is no longer valid. Please request a new one.", [], ERROR_CODES.AUTH_011);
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
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. This code is no longer valid. Please request a new one.", [], ERROR_CODES.AUTH_011);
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
      const maxOtpAttempts = APP_CONSTANTS.AUTH?.OTP_MAX_ATTEMPTS || 3;
      const isStepUpMaxExceeded = typeof otpRecord.isMaxAttemptsExceeded === "function"
        ? otpRecord.isMaxAttemptsExceeded()
        : (otpRecord.attempts !== undefined && otpRecord.attempts >= maxOtpAttempts);
      if (isStepUpMaxExceeded) {
        throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. Please request a new code.", [], ERROR_CODES.AUTH_011);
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
  // 4. TWO-FACTOR AUTHENTICATION (2FA) & SOCIAL OAUTH
  // ==========================================

  enableTwoFactor: async (userId, clientIp) => {
    const user = await UserRepository.findById(userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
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

  confirmEnableTwoFactor: async (userId, bodyData) => {
    const user = await AuthRepository.findUserWithPasswordById(userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.TWO_FACTOR;
    const otpRecord = await AuthRepository.findLatestOtp(user.email, purpose);
    if (!otpRecord || otpRecord.isUsed || (otpRecord.expiresAt && Date.now() > new Date(otpRecord.expiresAt).getTime())) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid or expired 2FA setup code.", [], ERROR_CODES.AUTH_009);
    }

    const maxOtpAttempts = APP_CONSTANTS.AUTH?.OTP_MAX_ATTEMPTS || 3;
    const isSetupMaxExceeded = typeof otpRecord.isMaxAttemptsExceeded === "function"
      ? otpRecord.isMaxAttemptsExceeded()
      : (otpRecord.attempts !== undefined && otpRecord.attempts >= maxOtpAttempts);
    if (isSetupMaxExceeded) {
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. Please request a new code.", [], ERROR_CODES.AUTH_011);
    }

    if (!(await otpRecord.isOtpCorrect(String(bodyData?.otp || "").trim()))) {
      await AuthRepository.incrementOtpAttempts(otpRecord._id);
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid 2FA setup code.", [], ERROR_CODES.AUTH_018);
    }

    await AuthRepository.markOtpAsUsed(otpRecord._id);
    user.twoFactorEnabled = true;
    await user.save();
    await SettingsRepository.updateSecurity(user._id, { twoFactorEnabled: true });
    await CacheService.invalidateUserSettingsCache(user._id);

    eventBus.emit(EVENT_CONSTANTS.SETTINGS.TWO_FACTOR_TOGGLED, {
      userId: user._id,
      isEnabled: true,
      timestamp: new Date().toISOString(),
    });

    return { twoFactorEnabled: true, message: API_MESSAGES.TWO_FACTOR_ENABLED_SUCCESS };
  },

  disableTwoFactor: async (userId, bodyData = {}) => {
    const dbUser = await AuthRepository.findUserWithPasswordById(userId);
    if (!dbUser) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }

    if (bodyData.password) {
      if (!(await dbUser.isPasswordCorrect(bodyData.password))) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "Incorrect password.", [], ERROR_CODES.AUTH_006);
      }
    } else if (bodyData.otp) {
      const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.TWO_FACTOR;
      const otpRecord = await AuthRepository.findLatestOtp(dbUser.email, purpose);
      if (!otpRecord || otpRecord.isUsed || (otpRecord.expiresAt && Date.now() > new Date(otpRecord.expiresAt).getTime())) {
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid or expired 2FA verification code.", [], ERROR_CODES.AUTH_018);
      }
      const maxOtpAttempts = APP_CONSTANTS.AUTH?.OTP_MAX_ATTEMPTS || 3;
      const isDisableMaxExceeded = typeof otpRecord.isMaxAttemptsExceeded === "function"
        ? otpRecord.isMaxAttemptsExceeded()
        : (otpRecord.attempts !== undefined && otpRecord.attempts >= maxOtpAttempts);
      if (isDisableMaxExceeded) {
        throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. Please request a new code.", [], ERROR_CODES.AUTH_011);
      }
      if (!(await otpRecord.isOtpCorrect(String(bodyData.otp).trim()))) {
        await AuthRepository.incrementOtpAttempts(otpRecord._id);
        throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid 2FA verification code.", [], ERROR_CODES.AUTH_018);
      }
      await AuthRepository.markOtpAsUsed(otpRecord._id);
    } else {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Password or OTP is required to disable 2FA.", [], ERROR_CODES.AUTH_006);
    }

    dbUser.twoFactorEnabled = false;
    await dbUser.save();
    await SettingsRepository.updateSecurity(dbUser._id, { twoFactorEnabled: false });
    await CacheService.invalidateUserSettingsCache(dbUser._id);

    eventBus.emit(EVENT_CONSTANTS.SETTINGS.TWO_FACTOR_TOGGLED, {
      userId: dbUser._id,
      isEnabled: false,
      timestamp: new Date().toISOString(),
    });

    return { twoFactorEnabled: false, message: API_MESSAGES.TWO_FACTOR_DISABLED_SUCCESS };
  },

  verifyTwoFactor: async (bodyData, requestMetadata = {}) => {
    const cleanData = AuthDTO.verify2FaDto(bodyData);
    const challenge = await CacheService.getMfaChallenge(cleanData.mfaToken);
    if (!challenge?.userId) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, "2FA session expired. Please sign in again.", [], ERROR_CODES.AUTH_010);
    }

    const user = await UserRepository.findById(challenge.userId);
    if (!user) {
      throw new ApiError(STATUS_CODES.NOT_FOUND, API_MESSAGES.USER_NOT_FOUND, [], ERROR_CODES.USER_001);
    }
    if (user.isDeleted || user.isActive === false) {
      await CacheService.deleteMfaChallenge(cleanData.mfaToken);
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.ACCOUNT_SUSPENDED, [], ERROR_CODES.AUTH_003);
    }
    if (typeof user.isLocked === "function" && user.isLocked()) {
      await CacheService.deleteMfaChallenge(cleanData.mfaToken);
      throw new ApiError(STATUS_CODES.FORBIDDEN, API_MESSAGES.ACCOUNT_LOCKED_MSG, [], ERROR_CODES.AUTH_004);
    }

    const purpose = APP_CONSTANTS.AUTH.OTP_PURPOSES.TWO_FACTOR;
    const otpRecord = await AuthRepository.findLatestOtp(user.email, purpose);
    if (!otpRecord || otpRecord.isUsed || (otpRecord.expiresAt && Date.now() > new Date(otpRecord.expiresAt).getTime())) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid or expired 2FA code.", [], ERROR_CODES.AUTH_018);
    }

    const maxOtpAttempts = APP_CONSTANTS.AUTH?.OTP_MAX_ATTEMPTS || 3;
    const isVerifyMaxExceeded = typeof otpRecord.isMaxAttemptsExceeded === "function"
      ? otpRecord.isMaxAttemptsExceeded()
      : (otpRecord.attempts !== undefined && otpRecord.attempts >= maxOtpAttempts);
    if (isVerifyMaxExceeded) {
      await CacheService.deleteMfaChallenge(cleanData.mfaToken);
      throw new ApiError(STATUS_CODES.TOO_MANY_REQUESTS, "Too many failed attempts. Please sign in again.", [], ERROR_CODES.AUTH_011);
    }

    if (!(await otpRecord.isOtpCorrect(cleanData.otp))) {
      await AuthRepository.incrementOtpAttempts(otpRecord._id);
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Invalid 2FA verification code.", [], ERROR_CODES.AUTH_018);
    }

    await AuthRepository.markOtpAsUsed(otpRecord._id);
    await CacheService.deleteMfaChallenge(cleanData.mfaToken);

    return await AuthService._issueLoginSession(user, cleanData.deviceId, cleanData.deviceName, requestMetadata);
  },

  loginWithGoogle: async (oauthData, requestMetadata = {}) => {
    const cleanData = AuthDTO.oauthLoginDto(oauthData);
    let profile;

    if (cleanData.idToken) {
      const tokenInfoRes = await fetch(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(cleanData.idToken)}`
      );
      if (!tokenInfoRes.ok) {
        throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Google token verification failed.", [], ERROR_CODES.AUTH_019);
      }
      profile = await tokenInfoRes.json();
      if (!envConfig.oauth?.googleClientId || profile.aud !== envConfig.oauth.googleClientId) {
        throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Google token audience mismatch.", [], ERROR_CODES.AUTH_019);
      }
    } else if (cleanData.code) {
      const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          code: cleanData.code,
          client_id: envConfig.oauth.googleClientId,
          client_secret: envConfig.oauth.googleClientSecret,
          redirect_uri: oauthData.redirectUri || envConfig.oauth.redirectUri,
          grant_type: "authorization_code",
        }),
      });
      if (!tokenRes.ok) {
        throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Google authorization code exchange failed.", [], ERROR_CODES.AUTH_019);
      }
      const tokenJson = await tokenRes.json();
      const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
        headers: { Authorization: `Bearer ${tokenJson.access_token}` },
      });
      if (!userInfoRes.ok) {
        throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Failed to fetch Google user profile.", [], ERROR_CODES.AUTH_019);
      }
      profile = await userInfoRes.json();
    } else {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "Google authorization code or ID token is required.", [], ERROR_CODES.AUTH_019);
    }

    if (profile.email_verified !== true && profile.email_verified !== "true") {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "Your Google email address is not verified.", [], ERROR_CODES.AUTH_008);
    }

    const user = await AuthService._findOrCreateOAuthUser({
      provider: "google",
      providerId: profile.sub,
      email: profile.email,
      name: profile.name,
      avatar: profile.picture,
    });

    const twoFactorResponse = await AuthService._createTwoFactorChallengeIfEnabled(user, requestMetadata);
    if (twoFactorResponse) {
      return twoFactorResponse;
    }

    return await AuthService._issueLoginSession(user, cleanData.deviceId, cleanData.deviceName, requestMetadata);
  },

  loginWithGithub: async (oauthData, requestMetadata = {}) => {
    const cleanData = AuthDTO.oauthLoginDto(oauthData);
    if (!cleanData.code) {
      throw new ApiError(STATUS_CODES.BAD_REQUEST, "GitHub authorization code is required.", [], ERROR_CODES.AUTH_019);
    }

    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: envConfig.oauth.githubClientId,
        client_secret: envConfig.oauth.githubClientSecret,
        code: cleanData.code,
      }),
    });

    if (!tokenRes.ok) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, "GitHub token exchange failed.", [], ERROR_CODES.AUTH_019);
    }
    const tokenJson = await tokenRes.json();
    if (!tokenJson.access_token) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Invalid GitHub authorization code.", [], ERROR_CODES.AUTH_019);
    }

    const ghHeaders = {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "SAMVOX-Auth",
    };

    const [profileRes, emailsRes] = await Promise.all([
      fetch("https://api.github.com/user", { headers: ghHeaders }),
      fetch("https://api.github.com/user/emails", { headers: ghHeaders }),
    ]);

    if (!profileRes.ok || !emailsRes.ok) {
      throw new ApiError(STATUS_CODES.UNAUTHORIZED, "Failed to retrieve GitHub profile or verified emails.", [], ERROR_CODES.AUTH_019);
    }

    const ghProfile = await profileRes.json();
    const ghEmails = await emailsRes.json();
    const verifiedEntry = Array.isArray(ghEmails)
      ? ghEmails.find((e) => e.primary && e.verified) || ghEmails.find((e) => e.verified)
      : null;

    if (!verifiedEntry?.email) {
      throw new ApiError(STATUS_CODES.FORBIDDEN, "No verified email found on your GitHub account.", [], ERROR_CODES.AUTH_008);
    }

    const user = await AuthService._findOrCreateOAuthUser({
      provider: "github",
      providerId: ghProfile.id,
      email: verifiedEntry.email,
      name: ghProfile.name || ghProfile.login,
      avatar: ghProfile.avatar_url,
    });

    const twoFactorResponse = await AuthService._createTwoFactorChallengeIfEnabled(user, requestMetadata);
    if (twoFactorResponse) {
      return twoFactorResponse;
    }

    return await AuthService._issueLoginSession(user, cleanData.deviceId, cleanData.deviceName, requestMetadata);
  }
};

module.exports = AuthService;