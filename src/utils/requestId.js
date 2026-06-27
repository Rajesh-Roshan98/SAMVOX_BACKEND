// Re-exporting uuid generator for manual ID creation if needed outside middleware
const { v4: uuidv4 } = require("uuid");
module.exports = uuidv4;