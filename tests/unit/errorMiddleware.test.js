const errorHandler = require("../../src/middleware/errorMiddleware");
const envConfig = require("../../src/config/envConfig");
const logger = require("../../src/config/loggerConfig");
const { STATUS_CODES, ERROR_CODES } = require("../../src/constants");

// Mock logger
jest.mock("../../src/config/loggerConfig", () => ({
  error: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
}));

describe("SEC-03: Error Middleware Production Stack Trace Defense Tests", () => {
  let req;
  let res;
  let next;
  const originalIsProduction = envConfig.isProduction;

  beforeEach(() => {
    jest.clearAllMocks();

    req = {
      method: "GET",
      originalUrl: "/api/v1/test-endpoint",
      ip: "127.0.0.1",
      id: "req-trace-12345",
    };

    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn().mockImplementation((data) => data),
    };

    next = jest.fn();
  });

  afterAll(() => {
    envConfig.isProduction = originalIsProduction;
  });

  it("should completely omit stack trace from client response in production mode", () => {
    envConfig.isProduction = true;

    const error = new Error("Database query timeout");
    error.statusCode = STATUS_CODES.INTERNAL_SERVER_ERROR;
    error.errorCode = ERROR_CODES.SYS_001;
    error.stack = "Error: Database query timeout\n    at Object.<anonymous> (/var/app/src/secret/db.js:42:15)";

    errorHandler(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(STATUS_CODES.INTERNAL_SERVER_ERROR);
    expect(res.json).toHaveBeenCalledTimes(1);

    const responsePayload = res.json.mock.calls[0][0];

    // Assert stack property is undefined
    expect(responsePayload.stack).toBeUndefined();

    // Assert JSON stringification completely drops the stack key
    const jsonString = JSON.stringify(responsePayload);
    expect(jsonString).not.toContain("stack");
    expect(jsonString).not.toContain("/var/app/src/secret/db.js");

    // Internal logger must still capture the error details
    expect(logger.error).toHaveBeenCalledTimes(1);
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining("Status: 500"));
  });

  it("should include stack trace in client response in non-production mode", () => {
    envConfig.isProduction = false;

    const error = new Error("Validation check failed");
    error.statusCode = STATUS_CODES.BAD_REQUEST;
    error.errorCode = ERROR_CODES.SYS_002;
    error.stack = "Error: Validation check failed\n    at Object.<anonymous> (/dev/test.js:10:5)";

    errorHandler(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(STATUS_CODES.BAD_REQUEST);
    const responsePayload = res.json.mock.calls[0][0];

    expect(responsePayload.stack).toBe(error.stack);
    expect(JSON.stringify(responsePayload)).toContain("/dev/test.js");
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  it("should format Mongoose CastError with 400 Bad Request and SYS_003", () => {
    envConfig.isProduction = true;

    const castError = {
      name: "CastError",
      path: "_id",
      value: "invalid-object-id",
    };

    errorHandler(castError, req, res, next);

    expect(res.status).toHaveBeenCalledWith(STATUS_CODES.BAD_REQUEST);
    const responsePayload = res.json.mock.calls[0][0];
    expect(responsePayload.errorCode).toBe(ERROR_CODES.SYS_003);
    expect(responsePayload.message).toBe("The requested item could not be found.");
    expect(responsePayload.stack).toBeUndefined();
  });
});
