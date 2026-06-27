module.exports = {
  testEnvironment: "node",
  coverageDirectory: "coverage",
  collectCoverageFrom: [
    "src/services/**/*.js",
    "src/controllers/**/*.js",
    "src/utils/**/*.js",
    "src/repositories/**/*.js",
    "!**/node_modules/**"
  ],
  setupFilesAfterEnv: ["<rootDir>/tests/setup.js"],
  testMatch: ["**/?(*.)+(spec|test).js"],
  verbose: true,
  clearMocks: true
};