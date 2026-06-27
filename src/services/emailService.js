const { emailQueue } = require("../queues/emailQueue");
const welcomeTemplate = require("../email/templates/welcomeTemplate");
const otpTemplate = require("../email/templates/otpTemplate");

const EmailService = {
  sendWelcome: async (email, firstName) => {
    await emailQueue.add("sendWelcomeEmail", {
      to: email,
      subject: "Welcome to our Platform!",
      html: welcomeTemplate(firstName),
    });
  },

  sendOtp: async (email, otp, purpose) => {
    await emailQueue.add("sendOtpEmail", {
      to: email,
      subject: "Your Verification Code",
      html: otpTemplate(otp, purpose),
    });
  }
};

module.exports = EmailService;