// routes/dashboard.routes.js
// Dashboard routes, mounted at /api/dashboard (see routes/index.js).
// Every route requires a valid Bearer token.

const express = require("express");
const dashboardController = require("../controllers/dashboard.controller");
const { requireAuth } = require("../middlewares/auth");

const router = express.Router();

router.use(requireAuth);

// GET /api/dashboard
router.get("/", dashboardController.getDashboard);

module.exports = router;
