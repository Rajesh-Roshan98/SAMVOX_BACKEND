const mongoose = require("mongoose");

const contactInquirySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ["open", "in_progress", "resolved", "spam"],
      default: "open",
      index: true,
    },
    ipAddress: {
      type: String,
      default: "",
      index: true,
    },
    userAgent: {
      type: String,
      default: "",
      maxlength: 500,
    },
    payloadHash: {
      type: String,
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

contactInquirySchema.index({ createdAt: -1 });
contactInquirySchema.index({ email: 1, createdAt: -1 });

module.exports = mongoose.model("ContactInquiry", contactInquirySchema);