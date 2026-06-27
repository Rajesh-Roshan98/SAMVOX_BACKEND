const bcrypt = require("bcryptjs");
const UserRepository = require("../repositories/userRepository");
const SessionRepository = require("../repositories/sessionRepository");
const TokenService = require("./tokenService"); // 🔥 UPDATED: Using the wrapper
const EmailService = require("./emailService"); // 🔥 UPDATED: Using the wrapper
const eventBus = require("../events/eventBus");

const AuthService = {
  registerUser: async (userData) => {
    // 1. Check if user already exists
    const existingUser = await UserRepository.findByEmail(userData.email);
    if (existingUser) {
      throw { statusCode: 409, message: "Email is already registered" };
    }

    // 2. Hash Password securely
    const salt = await bcrypt.genSalt(12);
    const hashedPassword = await bcrypt.hash(userData.password, salt);

    // 3. Save to Database
    const newUser = await UserRepository.createUser({
      ...userData,
      password: hashedPassword,
    });

    // 4. Fire Background Events
    eventBus.emit("user:registered", newUser);
    
    // 🔥 UPDATED: Fire and forget using our clean EmailService wrapper
    await EmailService.sendWelcome(newUser.email, newUser.firstName);

    return newUser;
  },

  loginUser: async (loginData) => {
    // 1. Verify User
    const user = await UserRepository.findByEmail(loginData.email);
    if (!user) {
      throw { statusCode: 401, message: "Invalid email or password" };
    }

    // 2. Verify Password
    const isMatch = await bcrypt.compare(loginData.password, user.password);
    if (!isMatch) {
      throw { statusCode: 401, message: "Invalid email or password" };
    }

    // 3. Generate JWTs (🔥 UPDATED: Using TokenService)
    const tokens = TokenService.generateAuthTokens(user);

    // 4. Register the new Device Session
    await SessionRepository.createSession({
      user: user._id,
      token: tokens.refreshToken,
      deviceInfo: loginData.deviceInfo,
      ipAddress: loginData.ipAddress,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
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