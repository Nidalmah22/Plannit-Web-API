const config = require("../config/env");
const { prisma } = require("../lib/prisma");
const { buildTargets } = require("./ai/providers");
const { createRouter } = require("./ai/router");
const { trimHistory, systemPrompt, MAX_MESSAGES } = require("./ai/prompt");
const { inventsPrice } = require("./ai/priceGuard");
const { claimsBooking } = require("./ai/bookingGuard");
const { applyUpdates, parseModelOutput } = require("./ai/details");

const HISTORY_LIMIT = 50;

const NO_PRICES = {
  ar: "ما عندي أسعار حقيقية هون. افتح صفحة «استكشف» بتلاقي الأسعار على كل إعلان. قديش ميزانيتك تقريباً؟",
  en: "I don't have real prices here. The Explore page shows the price on each listing. What is your budget?",
};

const NO_BOOKING = {
  ar: "ما بقدر أحجز من هون. افتح الإعلان من صفحة «استكشف» وابعت طلب حجز، وبتتابعه من «حجوزاتي».",
  en: "I can't book from here. Open the listing from the Explore page and send a booking request; follow it in My bookings.",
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
    updates: row.updates || undefined,
  }));
}

async function savedDetails(userId) {
  const row = await prisma.chatEventMemory.findUnique({ where: { userId } });
  return row?.details || {};
}

async function history(userId) {
  const [messages, details] = await Promise.all([recentMessages(userId, HISTORY_LIMIT), savedDetails(userId)]);
  return { messages: messages.map(({ updates, ...message }) => message), details };
}

async function clear(userId) {
  await prisma.$transaction([
    prisma.chatMessage.deleteMany({ where: { userId } }),
    prisma.chatEventMemory.deleteMany({ where: { userId } }),
  ]);
}

// -> { reply, details } or null when no model could answer
async function answer(messages, language, known) {
  const now = new Date();
  let accepted;
  let claimed = false;
  const result = await router.complete(
    [{ role: "system", content: systemPrompt({ language, now, details: known }) }, ...trimHistory(messages)],
    {
      accept: (text) => {
        const output = parseModelOutput(text);
        if (!output) return false;
        const details = applyUpdates(known, output.updates, now, messages.at(-1).content);
        // The user's budget may have been said in words ("ألف ونص"), so it counts as theirs
        const theirs = details.budget ? [...messages, { role: "user", content: String(details.budget) }] : messages;
        if (claimsBooking(output.reply)) {
          claimed = true;
          return false;
        }
        if (inventsPrice(output.reply, theirs)) return false;
        accepted = { reply: output.reply, details, updates: output.updates };
        return true;
      },
    }
  );
  if (!result) return null;
  if (accepted) return accepted;
  const wroteArabic = /[\u0600-\u06FF]/.test(messages.at(-1).content);
  return { reply: (claimed ? NO_BOOKING : NO_PRICES)[wroteArabic ? "ar" : language], details: known };
}

async function reply(userId, { message, language }) {
  const [earlier, known] = await Promise.all([recentMessages(userId, MAX_MESSAGES - 1), savedDetails(userId)]);
  const result = await answer([...earlier, { role: "user", content: message }], language, known);
  // Saved only with its answer: a failed message can be sent again without repeating it
  if (!result) return { reply: null, mode: "unavailable", details: known };
  const { reply: text, details, updates } = result;
  const now = Date.now();
  await prisma.$transaction([
    prisma.chatMessage.createMany({
      data: [
        { userId, role: "USER", content: message, createdAt: new Date(now) },
        { userId, role: "ASSISTANT", content: text, updates, createdAt: new Date(now + 1) },
      ],
    }),
    prisma.chatEventMemory.upsert({
      where: { userId },
      create: { userId, details },
      update: { details },
    }),
  ]);
  return { reply: text, mode: "live", details };
}

module.exports = { history, clear, reply };
