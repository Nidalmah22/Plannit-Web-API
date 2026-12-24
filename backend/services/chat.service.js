const config = require("../config/env");
const { prisma } = require("../lib/prisma");
const { buildTargets } = require("./ai/providers");
const { createRouter } = require("./ai/router");
const { trimHistory, systemPrompt, MAX_MESSAGES } = require("./ai/prompt");
const { inventsPrice } = require("./ai/priceGuard");

const HISTORY_LIMIT = 50;

const NO_PRICES = {
  ar: "ما عندي أسعار حقيقية هون. افتح صفحة «استكشف» بتلاقي الأسعار على كل إعلان. قديش ميزانيتك تقريباً؟",
  en: "I don't have real prices here. The Explore page shows the price on each listing. What is your budget?",
};

const targets = buildTargets(config.ai);
const router = createRouter(targets);

if (!targets.length && !config.isTest) {
  console.warn("[ai] no AI provider key is set: chat will answer 'unavailable'");
}

// The newest `limit` messages of one account, oldest first
async function recentMessages(userId, limit) {
  const rows = await prisma.chatMessage.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
  });
  return rows.reverse().map((row) => ({
    id: row.id,
    role: row.role.toLowerCase(),
    content: row.content,
    createdAt: row.createdAt,
  }));
}

async function history(userId) {
  return { messages: await recentMessages(userId, HISTORY_LIMIT) };
}

async function clear(userId) {
  await prisma.chatMessage.deleteMany({ where: { userId } });
}

async function answer(messages, language) {
  const result = await router.complete(
    [{ role: "system", content: systemPrompt({ language }) }, ...trimHistory(messages)],
    { accept: (text) => !inventsPrice(text, messages) }
  );
  if (!result) return null;
  if (result.reply) return result.reply;
  const wroteArabic = /[\u0600-\u06FF]/.test(messages.at(-1).content);
  return NO_PRICES[wroteArabic ? "ar" : language];
}

async function reply(userId, { message, language }) {
  const earlier = await recentMessages(userId, MAX_MESSAGES - 1);
  const text = await answer([...earlier, { role: "user", content: message }], language);
  // Saved only with its answer: a failed message can be sent again without repeating it
  if (text === null) return { reply: null, mode: "unavailable" };
  const now = Date.now();
  await prisma.chatMessage.createMany({
    data: [
      { userId, role: "USER", content: message, createdAt: new Date(now) },
      { userId, role: "ASSISTANT", content: text, createdAt: new Date(now + 1) },
    ],
  });
  return { reply: text, mode: "live" };
}

module.exports = { history, clear, reply };
