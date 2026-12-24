const config = require("../config/env");
const { buildTargets } = require("./ai/providers");
const { createRouter } = require("./ai/router");
const { trimHistory, systemPrompt } = require("./ai/prompt");
const { inventsPrice } = require("./ai/priceGuard");

const NO_PRICES = {
  ar: "ما عندي أسعار حقيقية هون. افتح صفحة «استكشف» بتلاقي الأسعار على كل إعلان. قديش ميزانيتك تقريباً؟",
  en: "I don't have real prices here. The Explore page shows the price on each listing. What is your budget?",
};

const targets = buildTargets(config.ai);
const router = createRouter(targets);

if (!targets.length && !config.isTest) {
  console.warn("[ai] no AI provider key is set: chat will answer 'unavailable'");
}

async function reply({ messages, language }) {
  const history = trimHistory(messages);
  const result = await router.complete(
    [{ role: "system", content: systemPrompt({ language }) }, ...history],
    { accept: (text) => !inventsPrice(text, messages) }
  );
  if (!result) return { reply: null, mode: "unavailable" };
  if (result.reply) return { reply: result.reply, mode: "live" };
  const wroteArabic = /[\u0600-\u06FF]/.test(messages.at(-1).content);
  return { reply: NO_PRICES[wroteArabic ? "ar" : language], mode: "live" };
}

module.exports = { reply };
