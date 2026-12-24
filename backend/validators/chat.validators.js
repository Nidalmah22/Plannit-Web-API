const { z } = require("zod");

// Only the new message is sent: the server keeps the conversation
const chatSchema = {
  body: z.object({
    message: z.string().trim().min(1, "Message cannot be empty").max(4000, "Message is too long"),
    language: z.enum(["ar", "en"]).default("ar"),
  }),
};

module.exports = { chatSchema };
