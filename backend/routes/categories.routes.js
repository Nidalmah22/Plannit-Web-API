// routes/categories.routes.js
// Marketplace categories, mounted at /api/categories (see routes/index.js).
// Public (no login): categories are not private and visitors will browse them.
// Read-only: there is no way to create or change categories through this route.

const express = require("express");
const categoriesController = require("../controllers/categories.controller");

const router = express.Router();

// GET /api/categories
router.get("/", categoriesController.list);

module.exports = router;
