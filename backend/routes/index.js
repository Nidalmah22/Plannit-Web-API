// routes/index.js
// Central API router, mounted at /api in app.js.
// Each feature adds one line here.

const express = require("express");
const healthRoutes = require("./health.routes");
const authRoutes = require("./auth.routes");

const router = express.Router();

router.use("/health", healthRoutes);
router.use("/auth", authRoutes);

module.exports = router;