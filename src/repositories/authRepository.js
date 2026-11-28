const User = require("../models/User");
const Otp = require("../models/Otp");
const { APP_CONSTANTS } = require("../constants");

const AuthRepository = {
  // ==========================================
  // 1. USER AUTHENTICATION & IDENTITY OPERATIONS
  // ==========================================

  /**
   * Finds an active user by ID and explicitly includes the hashed password.
   * Does NOT use .lean() so Mongoose instance methods (like isPasswordCorrect) remain intact.
   * @param {String} userId - MongoDB ObjectId string.
   * @returns {Promise<Object|null>} Full user document or null.
   */
  findUserWithPasswordById: async (userId) => {
    return await User.findOne({ _id: userId, isDeleted: false }).select("+password");
  },

  /**
   * Finds an active user by email and explicitly includes the hashed password.
   * Does NOT use .lean() so Mongoose instance methods (like isPasswordCorrect) remain intact.
   * @param {String} email - User email address.
   * @returns {Promise<Object|null>} Full user document or null.
   */
  findUserWithPasswordByEmail: async (email) => {
    return await User.findOne({ email: email.toLowerCase(), isDeleted: false }).select("+password");
  },

  /**
   * Updates user password and records passwordChangedAt timestamp.
   * @param {String} userId - MongoDB ObjectId string.
   * @param {String} hashedPassword - Bcrypt hashed password.
   * @returns {Promise<Object|null>} Updated user document.
   */
  updatePassword: async (userId, hashedPassword) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      {
        $set: {
          password: hashedPassword,
          passwordChangedAt: new Date(),
          failedLoginAttempts: 0,
          lockUntil: null,
        },
      },
      { new: true, runValidators: true, lean: true }
    );
  },

  /**
   * Atomically increments failed login attempts and applies lockout if threshold is exceeded.
   * @param {String} userId - MongoDB ObjectId string.
   * @param {Number} maxAttempts - Maximum attempts allowed before lockout.
   * @param {Number} lockDurationMinutes - Duration in minutes to lock the account.
   * @returns {Promise<Object|null>} Updated user document.
   */
  incrementFailedLoginAttempts: async (userId, maxAttempts = 5, lockDurationMinutes = 15) => {
    // 1. Atomically increment the failed counter directly in MongoDB
    const updatedUser = await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      { $inc: { failedLoginAttempts: 1 } },
      { new: true, lean: true }
    );

    // 2. If attempts hit or exceed threshold, set lockUntil timestamp
    if (updatedUser && updatedUser.failedLoginAttempts >= maxAttempts) {
      const lockUntil = new Date(Date.now() + lockDurationMinutes * 60 * 1000);
      return await User.findOneAndUpdate(
        { _id: userId, isDeleted: false },
        { $set: { lockUntil } },
        { new: true, lean: true }
      );
    }

    return updatedUser;
  },

  /**
   * Resets failed login attempts and unlocks account upon successful credentials.
   * @param {String} userId - MongoDB ObjectId string.
   * @returns {Promise<Object|null>} Updated user document.
   */
  // 🔥 UPDATED: Now resets attempts AND records login analytics simultaneously
  recordSuccessfulLogin: async (userId, ipAddress) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      {
        $set: {
          failedLoginAttempts: 0,
          lockUntil: null,
          lastLoginAt: new Date(),
          lastLoginIp: ipAddress
        },
      },
      { new: true, lean: true }
    );
  },

  /**
   * Updates email verification status after successful OTP verification.
   * @param {String} email - Verified user email.
   * @returns {Promise<Object|null>} Updated user document.
   */
  updateEmailVerificationStatus: async (email) => {
    return await User.findOneAndUpdate(
      { email: email.toLowerCase(), isDeleted: false },
      { $set: { isEmailVerified: true } },
      { new: true, lean: true }
    );
  },

  /**
   * Updates 2FA status and secret key for a user.
   * @param {String} userId - MongoDB ObjectId string.
   * @param {String|null} secret - Encrypted 2FA secret string.
   * @param {Boolean} isEnabled - 2FA status flag.
   * @returns {Promise<Object|null>} Updated user document.
   */
  updateTwoFactorSecret: async (userId, secret, isEnabled) => {
    return await User.findOneAndUpdate(
      { _id: userId, isDeleted: false },
      {
        $set: {
          twoFactorSecret: secret,
          twoFactorEnabled: isEnabled,
        },
      },
      { new: true, lean: true }
    );
  },

  // ==========================================
  // 2. OTP OPERATIONS
  // ==========================================

  /**
   * Creates and stores a new OTP document in the database.
   * @param {Object} otpData - Object containing email, otp hash, purpose, and requestedIp.
   * @returns {Promise<Object>} Created OTP document.
   */
  createOtp: async (otpData) => {
    const expiresAt =
      otpData.expiresAt ||
      new Date(Date.now() + (APP_CONSTANTS.AUTH.OTP_EXPIRY_MINUTES || 10) * 60 * 1000);

    return await Otp.create({
      ...otpData,
      expiresAt,
    });
  },

  /**
   * Finds the latest active OTP for an email and purpose.
   * Explicitly selects the otp field which is hidden by select: false in schema.
   * @param {String} email - Recipient email address.
   * @param {String} purpose - Enum value ("verify_email", "reset_password").
   * @returns {Promise<Object|null>} Latest active OTP document or null.
   */
  findLatestOtp: async (email, purpose) => {
    return await Otp.findOne({
      email: email.toLowerCase(),
      purpose,
      isUsed: false,
      expiresAt: { $gt: new Date() }, // Index-level filter: ignore expired records immediately
    })
      .select("+otp")
      .sort({ createdAt: -1 }); // Non-lean so instance methods (isOtpCorrect, isValid) remain executable
  },

  /**
   * Increments verification attempt counter for brute-force protection.
   * @param {String} otpId - MongoDB ObjectId of OTP document.
   * @returns {Promise<Object|null>} Updated OTP document.
   */
  incrementOtpAttempts: async (otpId) => {
    return await Otp.findByIdAndUpdate(
      otpId,
      { $inc: { attempts: 1 } },
      { new: true }
    );
  },

  /**
   * Marks an OTP document as used to prevent replay attacks.
   * @param {String} otpId - MongoDB ObjectId of OTP document.
   * @returns {Promise<Object|null>} Updated OTP document.
   */
  markOtpAsUsed: async (otpId) => {
    return await Otp.findByIdAndUpdate(
      otpId,
      { $set: { isUsed: true } },
      { new: true, lean: true }
    );
  },

  /**
   * Deletes or invalidates all prior active OTPs for an email and purpose.
   * @param {String} email - Recipient email address.
   * @param {String} purpose - Enum value ("verify_email", "reset_password").
   * @returns {Promise<Object>} Delete result.
   */
  deleteOtpsByEmailAndPurpose: async (email, purpose) => {
    return await Otp.deleteMany({
      email: email.toLowerCase(),
      purpose,
    });
  },

  /**
   * Counts OTP generation requests within a time window for cooldown/rate-limiting checks.
   * @param {String} email - Recipient email address.
   * @param {String} purpose - Enum value.
   * @param {Number} windowInMinutes - Lookback period in minutes.
   * @returns {Promise<Number>} Total count of requests within time window.
   */
  countRecentOtps: async (email, purpose, windowInMinutes = 10) => {
    const sinceTime = new Date(Date.now() - windowInMinutes * 60 * 1000);
    return await Otp.countDocuments({
      email: email.toLowerCase(),
      purpose,
      createdAt: { $gte: sinceTime },
    });
  },

  /**
   * Deletes all OTPs associated with a specific email (used during account cleanup)
   */
  deleteUserOtps: async (email) => {
    return await Otp.deleteMany({ email: email.toLowerCase() });
  },
};

module.exports = AuthRepository;