const mongoose = require("mongoose");
const Message = require("../../src/models/Message");
const Otp = require("../../src/models/Otp");
const Chat = require("../../src/models/Chat");
const Group = require("../../src/models/Group");
const Session = require("../../src/models/Session");
const envConfig = require("../../src/config/envConfig");

describe("DB-01: Index Deduplication Audit", () => {
  describe("Mongoose Model Schema Index Deduplication", () => {
    it("should ensure Message schema does not define duplicate { targetId: 1, createdAt: -1 } index (managed in messageIndexes.js)", () => {
      const indexes = Message.schema.indexes();
      // { targetId: 1, createdAt: -1 } should be managed authoritatively in messageIndexes.js, not duplicated in schema
      const targetIdIndexes = indexes.filter(
        ([fields]) => fields.targetId !== undefined && fields.createdAt !== undefined
      );

      expect(targetIdIndexes).toHaveLength(0);

      // Verify { isDisappearing: 1, expiresAt: 1 } exists exactly once on Message schema
      const disappearingIndexes = indexes.filter(
        ([fields]) => fields.isDisappearing !== undefined && fields.expiresAt !== undefined
      );
      expect(disappearingIndexes).toHaveLength(1);
    });

    it("should ensure Otp schema does not duplicate compound query index (managed in authIndexes.js)", () => {
      const indexes = Otp.schema.indexes();
      // Should not contain { email: 1, purpose: 1, isUsed: 1 }
      const compoundOtpIndexes = indexes.filter(
        ([fields]) =>
          fields.email !== undefined &&
          fields.purpose !== undefined &&
          fields.isUsed !== undefined
      );

      expect(compoundOtpIndexes).toHaveLength(0);
      // Verify TTL index on expiresAt is preserved
      const expiresAtIndexes = indexes.filter(
        ([fields]) => fields.expiresAt !== undefined
      );
      expect(expiresAtIndexes.length).toBeGreaterThanOrEqual(1);
    });

    it("should ensure Chat schema does not duplicate participants.userId index (managed in chatIndexes.js)", () => {
      const indexes = Chat.schema.indexes();
      const participantIndexes = indexes.filter(
        ([fields]) => fields["participants.userId"] !== undefined
      );

      expect(participantIndexes).toHaveLength(0);
    });

    it("should ensure Group schema does not duplicate members.user index (managed in groupIndexes.js)", () => {
      const indexes = Group.schema.indexes();
      const memberIndexes = indexes.filter(
        ([fields]) => fields["members.user"] !== undefined
      );

      expect(memberIndexes).toHaveLength(0);
    });

    it("should ensure Session schema paths tokenFamily and deviceId do not have redundant index: true", () => {
      const tokenFamilyPath = Session.schema.path("tokenFamily");
      const deviceIdPath = Session.schema.path("deviceId");

      expect(tokenFamilyPath._index).toBeFalsy();
      expect(deviceIdPath._index).toBeFalsy();
    });
  });

  describe("Database Connection AutoIndex Configuration", () => {
    let originalConnect;

    beforeEach(() => {
      originalConnect = mongoose.connect;
    });

    afterEach(() => {
      mongoose.connect = originalConnect;
    });

    it("should pass autoIndex: !envConfig.isProduction to mongoose.connect", async () => {
      let passedOptions = null;
      mongoose.connect = jest.fn().mockImplementation((url, options) => {
        passedOptions = options;
        return Promise.resolve();
      });

      // Require connectDB fresh
      const { connectDB } = require("../../src/config/dbConnect");

      // Set readyState to 0 to trigger connect attempt
      const originalReadyState = mongoose.connection.readyState;
      Object.defineProperty(mongoose.connection, "readyState", {
        value: 0,
        configurable: true,
      });

      try {
        await connectDB(1, 100);
        expect(passedOptions).toBeDefined();
        expect(passedOptions.autoIndex).toBe(!envConfig.isProduction);
      } finally {
        Object.defineProperty(mongoose.connection, "readyState", {
          value: originalReadyState,
          configurable: true,
        });
      }
    });
  });
});
