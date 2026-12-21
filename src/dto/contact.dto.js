const stripLineBreaks = (value = "") =>
  String(value).replace(/[\r\n]+/g, " ").trim();

const ContactDTO = {
  submitInquiryDto: (body = {}) => ({
    name: stripLineBreaks(body.name),
    email: stripLineBreaks(body.email).toLowerCase(),
    subject: stripLineBreaks(body.subject),
    message: String(body.message || "").trim(),
    website: String(body.website || "").trim(), // Honeypot field
  }),
};

module.exports = ContactDTO;