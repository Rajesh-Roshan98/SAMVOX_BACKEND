const cloudinary = require("../../src/config/cloudinaryConfig");

// Mock cloudinary configuration
jest.mock("../../src/config/cloudinaryConfig", () => ({
  uploader: {
    destroy: jest.fn(),
    upload_stream: jest.fn(),
  },
}));

describe("INT-01: Storage Module Path Resolution & Factory Tests", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should cleanly require and resolve cloudinaryStorage without MODULE_NOT_FOUND", () => {
    const cloudinaryStorage = require("../../src/storage/cloudinaryStorage");
    expect(cloudinaryStorage).toBeDefined();
    expect(typeof cloudinaryStorage.save).toBe("function");
    expect(typeof cloudinaryStorage.delete).toBe("function");
  });

  it("should cleanly require and resolve localStorage without MODULE_NOT_FOUND", () => {
    const localStorage = require("../../src/storage/localStorage");
    expect(localStorage).toBeDefined();
    expect(typeof localStorage.save).toBe("function");
    expect(typeof localStorage.delete).toBe("function");
  });

  it("should cleanly require and resolve storageFactory without MODULE_NOT_FOUND", () => {
    const storageFactory = require("../../src/storage/storageFactory");
    expect(storageFactory).toBeDefined();
    expect(typeof storageFactory.save).toBe("function");
    expect(typeof storageFactory.delete).toBe("function");
  });

  it("should handle delete in cloudinaryStorage using the correct destroy signature", async () => {
    cloudinary.uploader.destroy.mockResolvedValueOnce({ result: "ok" });
    const cloudinaryStorage = require("../../src/storage/cloudinaryStorage");

    const result = await cloudinaryStorage.delete("test_public_id", "image");
    expect(result).toBe(true);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith("test_public_id", {
      resource_type: "image",
    });
  });

  it("should return false when delete in cloudinaryStorage is called with an empty publicId", async () => {
    const cloudinaryStorage = require("../../src/storage/cloudinaryStorage");
    const result = await cloudinaryStorage.delete("");
    expect(result).toBe(false);
    expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
  });
});
