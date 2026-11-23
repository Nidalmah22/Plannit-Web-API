// routes/auth.routes.js
// Authentication routes, mounted at /api/auth (see routes/index.js).

const express = require("express");
const authController = require("../controllers/auth.controller");
const validate = require("../middlewares/validate");
const { authLimiter } = require("../middlewares/rateLimiter");
const { requireAuth } = require("../middlewares/auth");
const { registerSchema, loginSchema } = require("../validators/auth.validators");

const router = express.Router();

// POST /api/auth/register
router.post(
  "/register",
  authLimiter,
  validate({ body: registerSchema }),
  authController.register
);

// POST /api/auth/login
router.post(
  "/login",
  authLimiter,
  validate({ body: loginSchema }),
  authController.login
);

// GET /api/auth/me  (protected)
router.get("/me", requireAuth, authController.me);

module.exports = router;