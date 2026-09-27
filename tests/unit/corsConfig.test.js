describe("CORS Configuration & Environment Policy Tests", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("should allow configured origins in production", (done) => {
    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://samvox.app, https://admin.samvox.app";

    const corsOptions = require("../../src/config/corsConfig");

    corsOptions.origin("https://samvox.app", (err, allow) => {
      expect(err).toBeNull();
      expect(allow).toBe(true);

      corsOptions.origin("https://admin.samvox.app", (err2, allow2) => {
        expect(err2).toBeNull();
        expect(allow2).toBe(true);
        done();
      });
    });
  });

  it("should REJECT unlisted origins and localhost in production", (done) => {
    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://samvox.app";

    const corsOptions = require("../../src/config/corsConfig");

    // Localhost should NOT be allowed when CLIENT_URL is a production domain
    corsOptions.origin("http://localhost:3000", (err, allow) => {
      expect(err).toBeInstanceOf(Error);
      expect(err.message).toBe("Not allowed by CORS");
      expect(allow).toBeUndefined();

      // Arbitrary malicious origin should be rejected
      corsOptions.origin("https://evil-site.com", (err2, allow2) => {
        expect(err2).toBeInstanceOf(Error);
        expect(err2.message).toBe("Not allowed by CORS");
        done();
      });
    });
  });

  it("should allow requests with no origin (mobile/curl)", (done) => {
    process.env.NODE_ENV = "production";
    process.env.CLIENT_URL = "https://samvox.app";

    const corsOptions = require("../../src/config/corsConfig");

    corsOptions.origin(undefined, (err, allow) => {
      expect(err).toBeNull();
      expect(allow).toBe(true);
      done();
    });
  });

  it("should allow development origins in development mode", (done) => {
    process.env.NODE_ENV = "development";
    process.env.CLIENT_URL = "http://localhost:5173";

    const corsOptions = require("../../src/config/corsConfig");

    corsOptions.origin("http://localhost:3000", (err, allow) => {
      expect(err).toBeNull();
      expect(allow).toBe(true);
      done();
    });
  });

  it("validateEnv should fail fast if CLIENT_URL is missing", () => {
    const envConfig = require("../../src/config/envConfig");
    const originalClientUrl = envConfig.clientUrl;
    envConfig.clientUrl = null;

    const mockExit = jest.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`process.exit called with ${code}`);
    });
    const mockConsoleError = jest.spyOn(console, "error").mockImplementation(() => {});

    const validateEnv = require("../../src/config/validateEnv");

    expect(() => {
      validateEnv();
    }).toThrow("process.exit called with 1");

    expect(mockConsoleError).toHaveBeenCalledWith(
      expect.stringContaining("Missing required environment variables: [CLIENT_URL]")
    );

    envConfig.clientUrl = originalClientUrl;
    mockExit.mockRestore();
    mockConsoleError.mockRestore();
  });
});
