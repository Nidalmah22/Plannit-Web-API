const { z } = require("zod");

const message = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1, "Message cannot be empty").max(4000, "Message is too long"),
});

const chatSchema = {
  body: z.object({
    messages: z
      .array(message)
      .min(1)
      .max(30)
      .refine((items) => items.at(-1)?.role === "user", "The last message must be from the user"),
    language: z.enum(["ar", "en"]).default("ar"),
  }),
};

module.exports = { chatSchema };
