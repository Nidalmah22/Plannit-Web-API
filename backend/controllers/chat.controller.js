const chatService = require("../services/chat.service");
const { sendSuccess } = require("../utils/response");

async function send(req, res) {
  return sendSuccess(res, await chatService.reply(req.validated.body));
}

module.exports = { send };
