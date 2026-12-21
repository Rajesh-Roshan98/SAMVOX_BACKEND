const ContactInquiry = require("../models/ContactInquiry");

const ContactRepository = {
  createInquiry: async (data) => {
    return await ContactInquiry.create(data);
  },

  findRecentByEmail: async (email, sinceDate) => {
    return await ContactInquiry.findOne({
      email,
      createdAt: { $gte: sinceDate },
    })
      .sort({ createdAt: -1 })
      .lean();
  },

  findDuplicateByHash: async (payloadHash, sinceDate) => {
    return await ContactInquiry.findOne({
      payloadHash,
      createdAt: { $gte: sinceDate },
    }).lean();
  },
};

module.exports = ContactRepository;