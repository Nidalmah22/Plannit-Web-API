// Runs every sentence through the old chat (a short prompt, nothing else) and the new one,
// on the same models. Usage: node evals/run.js sentences.txt [--out results] [--wait 13] [--only-new]
// --only-new measures the understanding alone and uses half the requests.
const fs = require("fs");
const path = require("path");

const config = require("../config/env");
const { buildTargets } = require("../services/ai/providers");
const { createRouter } = require("../services/ai/router");
const { systemPrompt, trimHistory } = require("../services/ai/prompt");
const { applyUpdates, parseModelOutput } = require("../services/ai/details");
const { parseSentences, scoreOne, blindSheet, summarize, knownBefore } = require("./score");

// The system prompt of the first version of the chat
const OLD_PROMPT =
  "You are Mohammad, the expert AI Planner for the 'PLANNIT' platform. " +
  "Your mission is to help users plan their events perfectly. " +
  "Always respond in the language the user speaks to you.";

const option = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};

async function main() {
  const file = process.argv[2];
  if (!file || file.startsWith("--")) throw new Error("give a file with one sentence per line");
  const out = option("out", "eval-results");
  const wait = Number(option("wait", 13)) * 1000; // the free plans allow a few requests a minute
  const onlyNew = process.argv.includes("--only-new");
  const router = createRouter(buildTargets(config.ai));
  fs.mkdirSync(out, { recursive: true });

  const rows = [];
  for (const [i, sentence] of parseSentences(fs.readFileSync(file, "utf8")).entries()) {
    const now = new Date();
    const message = trimHistory([{ role: "user", content: sentence.text }]);
    const had = knownBefore(sentence); // for changes and cancellations
    let output;
    const after = await router.complete(
      [{ role: "system", content: systemPrompt({ language: "ar", now, details: had }) }, ...message],
      { accept: (text) => Boolean((output = parseModelOutput(text))) }
    );
    // The old chat answered in plain text; the models here are asked for JSON, so it is unwrapped
    let oldReply;
    const before = onlyNew ? { reply: true } : await router.complete(
      [{ role: "system", content: `${OLD_PROMPT} Answer as JSON: {"reply": "..."}` }, ...message],
      { accept: (text) => Boolean((oldReply = parseModelOutput(text))) }
    );
    const failed = !after?.reply || !before?.reply;
    const details = failed ? {} : applyUpdates(had, output.updates, now, sentence.text);
    rows.push({
      id: sentence.id,
      text: sentence.text,
      before: failed || onlyNew ? "" : oldReply.reply,
      after: failed ? "" : output.reply,
      details,
      failed,
      score: !failed && sentence.expect ? scoreOne(sentence.expect, details, now) : null,
    });
    console.log(`${i + 1} ${failed ? "failed" : "done"}`);
    // Written after every sentence, so a stopped run keeps what it has
    fs.writeFileSync(path.join(out, "results.json"), JSON.stringify(rows, null, 2));
    await new Promise((resolve) => setTimeout(resolve, wait));
  }

  if (!onlyNew) {
    const { csv, key } = blindSheet(rows.filter((row) => !row.failed));
    fs.writeFileSync(path.join(out, "sheet.csv"), csv);
    fs.writeFileSync(path.join(out, "key.json"), JSON.stringify(key, null, 2));
  }
  console.log(summarize(rows));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
