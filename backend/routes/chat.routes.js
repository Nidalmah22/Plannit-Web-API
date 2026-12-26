// The AI planner: POST /api/chat, and GET/DELETE /api/chat/history.
// Signed-in users only, and always their own conversation.
const express = require("express");
const { requireAuth } = require("../middlewares/auth");
const validate = require("../middlewares/validate");
const { aiLimiter } = require("../middlewares/rateLimiter");
const { chatSchema, bookedSchema } = require("../validators/chat.validators");
const chatController = require("../controllers/chat.controller");

const router = express.Router();

router.use(requireAuth);
router.get("/history", chatController.history);
router.delete("/history", chatController.clear);
router.post("/", aiLimiter, validate(chatSchema), chatController.send);

router.post("/booked", validate(bookedSchema), chatController.booked);

module.exports = router;
