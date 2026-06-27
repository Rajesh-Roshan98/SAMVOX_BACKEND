const cloudinary = require("cloudinary").v2;
const envConfig = require("./envConfig");

cloudinary.config({
  cloud_name: envConfig.cloudinary.cloudName,
  api_key: envConfig.cloudinary.apiKey,
  api_secret: envConfig.cloudinary.apiSecret,
});

module.exports = cloudinary;