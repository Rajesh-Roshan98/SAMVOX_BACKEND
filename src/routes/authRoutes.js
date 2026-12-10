const express = require("express");
const router = express.Router();

// 1. Controllers
const authController = require("../controllers/authController");

// 2. Middlewares (Security & Validation)
const authMiddleware = require("../middleware/authMiddleware");
const validate = require("../middleware/validateMiddleware");

// 3. Rate Limiters
const { rateLimitMiddleware } = require("../middleware/rateLimitMiddleware");

// 4. Validation Schemas
const authValidation = require("../validations/authValidation");
const sessionValidation = require("../validations/sessionValidation"); // Needed for refresh/logout DTOs

// ==========================================
// 🟢 PUBLIC ROUTES (No Token Required)
// ==========================================

// --- REGISTRATION & ONBOARDING ---
router.post(
  "/register",
  rateLimitMiddleware("auth"),
  validate(authValidation.register, "body"),
  authController.register
);

router.post(
  "/verify-email",
  rateLimitMiddleware("otp"),
  validate(authValidation.verifyOtp, "body"),
  authController.verifyEmail
);

router.post(
  "/resend-otp",
  rateLimitMiddleware("otp"),
  validate(authValidation.sendOtp, "body"),
  authController.resendOtp
);

// --- LOGIN & SESSION INITIATION ---
router.post(
  "/login",
  rateLimitMiddleware("auth"),
  validate(authValidation.login, "body"),
  authController.login
);

// Frontend calls this when the short-lived access token expires
router.post(
  "/refresh-token",
  rateLimitMiddleware("session"), // Dedicated 60-req/15-min bucket so reloads don't lock out /login
  validate(sessionValidation.refreshTokenSchema, "body"),
  authController.refreshToken
);

// --- PASSWORD RECOVERY FLOW ---
router.post(
  "/forgot-password",
  rateLimitMiddleware("passwordReset"),
  validate(authValidation.forgotPassword, "body"),
  authController.forgotPassword
);

router.post(
  "/verify-reset-otp",
  rateLimitMiddleware("passwordReset"),
  validate(authValidation.verifyOtp, "body"), // Uses the same email/otp/purpose schema
  authController.verifyResetOtp
);

router.post(
  "/reset-password",
  rateLimitMiddleware("passwordReset"),
  validate(authValidation.resetPassword, "body"),
  authController.resetPassword
);

// --- TWO-FACTOR LOGIN CHALLENGE & OAUTH (Public Routes) ---
router.post("/2fa/verify", rateLimitMiddleware("otp"), validate(authValidation.verify2FA, "body"), authController.verifyTwoFactor);
router.get("/google/start", rateLimitMiddleware("auth"), authController.startGoogleOAuth);
router.get("/google/callback", rateLimitMiddleware("auth"), authController.googleOAuthCallback);
router.get("/github/start", rateLimitMiddleware("auth"), authController.startGithubOAuth);
router.get("/github/callback", rateLimitMiddleware("auth"), authController.githubOAuthCallback);
router.post("/google", rateLimitMiddleware("auth"), validate(authValidation.oauthLogin, "body"), authController.loginWithGoogle);
router.post("/github", rateLimitMiddleware("auth"), validate(authValidation.oauthLogin, "body"), authController.loginWithGithub);


// ==========================================
// 🛡️ SECURITY BOUNDARY (Authentication Required)
// ==========================================
// Every route below this line MUST have a valid JWT Bearer token
router.use(authMiddleware);

// ==========================================
// 🔴 PROTECTED ROUTES (Logged In Users Only)
// ==========================================

// --- USER CONTEXT ---
router.get("/me", authController.getMe);

// --- LOGOUT FLOWS ---
router.post(
  "/logout",
  validate(sessionValidation.logoutDeviceSchema, "body"),
  authController.logout
);

router.post(
  "/logout-all",
  authController.logoutAll // No body payload required for logging out everywhere
);

// --- ACCOUNT SECURITY ---
router.post(
  "/change-password",
  validate(authValidation.changePassword, "body"),
  authController.changePassword
);

// Step-up identity verification (Password or Email OTP) before sensitive exports
router.post(
  "/send-stepup-otp",
  rateLimitMiddleware("otp"),
  authController.sendStepUpOtp
);

router.post(
  "/verify-identity",
  rateLimitMiddleware("auth"),
  validate(authValidation.verifyIdentity, "body"),
  authController.verifyIdentity
);

// Schedules the account for the 30-day soft-delete grace period
router.delete(
  "/account",
  validate(authValidation.deleteAccount, "body"),
  authController.deleteAccount
);


// ==========================================
// 🚀 TWO-FACTOR AUTHENTICATION MANAGEMENT (Protected Routes)
// ==========================================
router.post("/2fa/enable", rateLimitMiddleware("otp"), authController.enableTwoFactor);
router.post("/2fa/confirm-enable", rateLimitMiddleware("otp"), validate(authValidation.confirm2FA, "body"), authController.confirmEnableTwoFactor);
router.post("/2fa/disable", validate(authValidation.disable2FA, "body"), authController.disableTwoFactor);

module.exports = router;