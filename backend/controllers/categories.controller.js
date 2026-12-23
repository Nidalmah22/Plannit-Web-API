// controllers/categories.controller.js
// GET /api/categories: active marketplace categories from the database.

const marketplaceService = require("../services/marketplace.service");
const { sendSuccess } = require("../utils/response");

async function list(req, res) {
  const result = await marketplaceService.listActiveCategories();
  return sendSuccess(res, result);
}

module.exports = { list };
