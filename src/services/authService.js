const UserRepository = require("../repositories/userRepository");
const SessionRepository = require("../repositories/sessionRepository");
const TokenService = require("./tokenService"); // 🔥 UPDATED: Using the wrapper
const EmailService = require("./emailService"); // 🔥 UPDATED: Using the wrapper
const eventBus = require("../events/eventBus");
const dateHelpers = require("../utils/dateHelpers");
const ApiError = require("../utils/ApiError");
const { STATUS_CODES, API_MESSAGES, ERROR_CODES, EVENT_CONSTANTS } = require("../constants");

const AuthService = {
  registerUser: async (userData) => {
    // 1. Check if user already exists
    const existingUser = await UserRepository.findByEmail(userData.email);
    if (existingUser) {
      throw new ApiError(
        STATUS_CODES.CONFLICT, 
        "Email is already registered", 
        [], 
        ERROR_CODES.AUTH_001 || "AUTH_001"
      );
    }

    // 2 & 3. Save to Database (Password hashing is now securely handled by User.js pre-save hook)
    const newUser = await UserRepository.createUser(userData);

    // 4. Fire Background Events
    eventBus.emit(EVENT_CONSTANTS.AUTH?.REGISTERED || "user:registered", newUser);
    
    // 🔥 UPDATED: Fire and forget using our clean EmailService wrapper
    // Falls back to firstName if name isn't populated depending on DTO
    await EmailService.sendWelcome(newUser.email, newUser.name || newUser.firstName);

    return newUser;
  },

  loginUser: async (loginData) => {
    // 1. Verify User 
    // IMPORTANT: Make sure your UserRepository.findByEmail method includes `.select("+password")`!
    const user = await UserRepository.findByEmail(loginData.email);
    if (!user) {
      throw new ApiError(
        STATUS_CODES.UNAUTHORIZED, 
        API_MESSAGES.INVALID_CREDENTIALS, 
        [], 
        ERROR_CODES.AUTH_002 || "AUTH_002"
      );
    }

    // 2. Verify Password using the User Schema instance method
    const isMatch = await user.isPasswordCorrect(loginData.password);
    if (!isMatch) {
      throw new ApiError(
        STATUS_CODES.UNAUTHORIZED, 
        API_MESSAGES.INVALID_CREDENTIALS, 
        [], 
        ERROR_CODES.AUTH_002 || "AUTH_002"
      );
    }

    // 3. Generate JWTs (🔥 UPDATED: Using TokenService)
    const tokens = TokenService.generateAuthTokens(user);

    // 🔥 UPDATED: Using dateHelpers for the 30-day expiration, preserving your exact fallback logic
    const sessionExpiry = dateHelpers.addDays 
      ? dateHelpers.addDays(new Date(), 30) 
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    // 4. Register the new Device Session
    await SessionRepository.createSession({
      user: user._id,
      token: tokens.refreshToken,
      deviceInfo: loginData.deviceInfo,
      ipAddress: loginData.ipAddress,
      expiresAt: sessionExpiry, // 30 days
    });

    return { user, tokens };
  },

  logoutUser: async (token) => {
    // Revokes the specific device token
    await SessionRepository.revokeSession(token);
    return true;
  }
};

module.exports = AuthService;