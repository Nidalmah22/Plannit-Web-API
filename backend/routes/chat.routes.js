// POST /api/chat: the AI planner. Signed-in users only, limited per user.
const express = require("express");
const { requireAuth } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const { aiLimiter } = require("../middlewares/rateLimiter");
const { chatSchema } = require("../validators/chat.validators");
const chatController = require("../controllers/chat.controller");

const router = express.Router();

router.post("/", requireAuth, aiLimiter, validate(chatSchema), chatController.send);

module.exports = router;
