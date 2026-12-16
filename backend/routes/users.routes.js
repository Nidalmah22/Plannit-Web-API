// routes/users.routes.js
// Current-user routes, mounted at /api/users (see routes/index.js).
// Every route requires a valid Bearer token.

const express = require("express");
const usersController = require("../controllers/users.controller");
const validate = require("../middlewares/validate");
const { requireAuth } = require("../middlewares/auth");
const { authLimiter } = require("../middlewares/rateLimiter");
const { updateProfileSchema, changePasswordSchema } = require("../validators/users.validators");

const router = express.Router();

router.use(requireAuth);

// PATCH /api/users/me  (name, phone, city)
router.patch("/me", validate({ body: updateProfileSchema }), usersController.updateMe);

// PATCH /api/users/me/password  (failed attempts are rate limited like login)
router.patch(
  "/me/password",
  authLimiter,
  validate({ body: changePasswordSchema }),
  usersController.changePassword
);

module.exports = router;
