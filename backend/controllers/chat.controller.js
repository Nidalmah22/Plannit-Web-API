const chatService = require("../services/chat.service");
const { sendSuccess } = require("../utils/response");

async function send(req, res) {
  return sendSuccess(res, await chatService.reply(req.user.id, req.validated.body));
}

async function booked(req, res) {
  await chatService.noteBooking(req.user.id, req.validated.body);
  return sendSuccess(res, null, { message: "Saved" });
}

async function history(req, res) {
  return sendSuccess(res, await chatService.history(req.user.id));
}

async function clear(req, res) {
  await chatService.clear(req.user.id);
  return sendSuccess(res, null, { message: "Conversation cleared" });
}

module.exports = { send, booked, history, clear };
