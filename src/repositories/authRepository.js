const Otp = require("../models/Otp");

const AuthRepository = {
  saveOtp: async (otpData) => {
    // Delete any existing OTP for this exact purpose to prevent spam
    await Otp.deleteMany({ email: otpData.email, purpose: otpData.purpose });
    return await Otp.create(otpData);
  },

  findValidOtp: async (email, purpose) => {
    return await Otp.findOne({ email, purpose }).lean();
  },

  deleteOtp: async (email, purpose) => {
    return await Otp.deleteMany({ email, purpose });
  }
};

module.exports = AuthRepository;