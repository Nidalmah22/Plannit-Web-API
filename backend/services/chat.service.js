const config = require("../config/env");
const { buildTargets } = require("./ai/providers");
const { createRouter } = require("./ai/router");
const { trimHistory, systemPrompt } = require("./ai/prompt");

const targets = buildTargets(config.ai);
const router = createRouter(targets);

if (!targets.length && !config.isTest) {
  console.warn("[ai] no AI provider key is set: chat will answer 'unavailable'");
}

async function reply({ messages, language }) {
  const result = await router.complete([
    { role: "system", content: systemPrompt({ language }) },
    ...trimHistory(messages),
  ]);
  return result ? { reply: result.reply, mode: "live" } : { reply: null, mode: "unavailable" };
}

module.exports = { reply };
