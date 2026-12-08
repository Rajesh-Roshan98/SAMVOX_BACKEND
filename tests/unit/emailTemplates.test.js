const otpTemplate = require("../../src/email/templates/otpTemplate");
const resetPasswordTemplate = require("../../src/email/templates/resetPasswordTemplate");
const welcomeTemplate = require("../../src/email/templates/welcomeTemplate");
const securityAlertTemplate = require("../../src/email/templates/securityAlertTemplate");
const accountDeletionTemplate = require("../../src/email/templates/accountDeletionTemplate");
const accountRestoredTemplate = require("../../src/email/templates/accountRestoredTemplate");
const dataExportTemplate = require("../../src/email/templates/dataExportTemplate");
const groupInviteTemplate = require("../../src/email/templates/groupInviteTemplate");
const notificationTemplate = require("../../src/email/templates/notificationTemplate");

const assertCommonTemplateStructure = ({ subject, html }) => {
  expect(typeof subject).toBe("string");
  expect(subject.trim().length).toBeGreaterThan(0);
  expect(typeof html).toBe("string");
  expect(html).toContain("<!DOCTYPE html>");
  expect(html).toContain("SAMVOX");
  expect(html).toContain("Where Conversations Connect");
  expect(html).toContain("#0d9488");
  expect(html).toContain('role="presentation"');
  expect(html).not.toContain("undefined");
  expect(html).not.toContain("[object Object]");
};

describe("SAMVOX Email Templates Redesign Verification", () => {
  test("otpTemplate renders verification and password reset variants with OTP", () => {
    const verifyRes = otpTemplate({ otp: "482910", purpose: "verify your email" });
    assertCommonTemplateStructure(verifyRes);
    expect(verifyRes.subject).toBe("Your Verification Code - SAMVOX");
    expect(verifyRes.html).toContain("482910");
    expect(verifyRes.html).toContain("10 minutes");

    const resetRes = otpTemplate({ otp: "910284", purpose: "PASSWORD_RESET" });
    assertCommonTemplateStructure(resetRes);
    expect(resetRes.subject).toBe("Your Password Reset OTP - SAMVOX");
    expect(resetRes.html).toContain("910284");
    expect(resetRes.html).toContain("reset your password");
  });

  test("resetPasswordTemplate preserves otp and resetLink CTA", () => {
    const resetLink = "https://samvox.vercel.app/reset-password?token=abc123";
    const res = resetPasswordTemplate({ otp: "554433", resetLink });
    assertCommonTemplateStructure(res);
    expect(res.subject).toBe("Reset Your SAMVOX Password");
    expect(res.html).toContain("554433");
    expect(res.html).toContain(`href="${resetLink}"`);
  });

  test("welcomeTemplate escapes name and links to /login", () => {
    const res = welcomeTemplate({ name: 'Asha <script>alert(1)</script>' });
    assertCommonTemplateStructure(res);
    expect(res.subject).toContain("Welcome to SAMVOX");
    expect(res.html).not.toContain("<script>");
    expect(res.html).toContain("/login");
  });

  test("securityAlertTemplate renders device, ip, location, time, and /forgot-password CTA", () => {
    const res = securityAlertTemplate({
      name: "Rajesh",
      action: "NEW_DEVICE_LOGIN",
      deviceName: "Chrome on Windows",
      ipAddress: "203.0.113.10",
      location: "Bengaluru, IN",
      timestamp: "2026-12-08T10:00:00.000Z",
    });
    assertCommonTemplateStructure(res);
    expect(res.subject).toBe("SAMVOX Security Alert: New Device Sign-In Detected");
    expect(res.html).toContain("Chrome on Windows");
    expect(res.html).toContain("203.0.113.10");
    expect(res.html).toContain("Bengaluru, IN");
    expect(res.html).toContain("/forgot-password");
  });

  test("accountDeletionTemplate preserves expiration date, optional reason, and /login CTA", () => {
    const withReason = accountDeletionTemplate({
      deletionExpiresAt: "2027-01-07T00:00:00.000Z",
      reason: "Switching accounts",
    });
    assertCommonTemplateStructure(withReason);
    expect(withReason.html).toContain("January 7, 2027");
    expect(withReason.html).toContain("Switching accounts");
    expect(withReason.html).toContain("/login");

    const withoutReason = accountDeletionTemplate({
      deletionExpiresAt: "2027-01-07T00:00:00.000Z",
    });
    assertCommonTemplateStructure(withoutReason);
    expect(withoutReason.html).not.toContain("Reason Provided:");
  });

  test("accountRestoredTemplate preserves name and /chat CTA", () => {
    const res = accountRestoredTemplate({ name: "Meera" });
    assertCommonTemplateStructure(res);
    expect(res.subject).toBe("SAMVOX Account Fully Restored");
    expect(res.html).toContain("Meera");
    expect(res.html).toContain("/chat");
  });

  test("dataExportTemplate handles downloadUrl and attachment fallback variants", () => {
    const downloadUrl = "https://res.cloudinary.com/demo/raw/upload/export.json";
    const linkRes = dataExportTemplate({
      name: "Kiran",
      format: "json",
      downloadUrl,
      expiresInHours: 24,
    });
    assertCommonTemplateStructure(linkRes);
    expect(linkRes.html).toContain(`href="${downloadUrl}"`);
    expect(linkRes.html).toContain("JSON");
    expect(linkRes.html).toContain("24 hours");

    const attachRes = dataExportTemplate({
      name: "Kiran",
      format: "html",
      fileName: "samvox-export.html",
    });
    assertCommonTemplateStructure(attachRes);
    expect(attachRes.html).toContain("samvox-export.html");
    expect(attachRes.html).toContain("HTML");
  });

  test("groupInviteTemplate preserves inviterName, groupName, and inviteLink", () => {
    const inviteLink = "https://samvox.vercel.app/join/abc123";
    const res = groupInviteTemplate({
      inviterName: "Dev",
      groupName: "Design Team",
      inviteLink,
    });
    assertCommonTemplateStructure(res);
    expect(res.subject).toBe("Dev invited you to join Design Team on SAMVOX");
    expect(res.html).toContain(`href="${inviteLink}"`);
    expect(res.html).toContain("Design Team");
  });

  test("notificationTemplate handles singular/plural counts and /chat CTA", () => {
    const singular = notificationTemplate({ name: "Neha", count: 1 });
    assertCommonTemplateStructure(singular);
    expect(singular.subject).toBe("You have 1 unread notification on SAMVOX");
    expect(singular.html).toContain("/chat");

    const plural = notificationTemplate({ name: "Neha", count: 5 });
    assertCommonTemplateStructure(plural);
    expect(plural.subject).toBe("You have 5 unread notifications on SAMVOX");
  });
});
