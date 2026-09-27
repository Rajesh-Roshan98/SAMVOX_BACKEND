// Global test setup
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test_jwt_secret_key_123456789";
process.env.PORT = "5001";

// Mock ESM-only uuid module for Jest CommonJS test runner
jest.mock("uuid", () => ({
  v4: () => "00000000-0000-0000-0000-000000000000"
}));
