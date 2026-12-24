// Pure helpers of the measurement: reading the sentences, scoring, and the blind sheet.
const { resolveDate, SERVICES } = require("../services/ai/details");

const FIELDS = ["eventType", "city", "guests", "budget", "date", "services"];

/** One sentence per line, plain text or {"text": ..., "expect": {...}}; # starts a comment. */
function parseSentences(text) {
  return String(text)
    .split(/\r?\n/)
    .map((line, i) => ({ line: line.trim(), n: i + 1 }))
    .filter(({ line }) => line && !line.startsWith("#"))
    .map(({ line, n }) => {
      if (!line.startsWith("{")) return { text: line };
      try {
        return JSON.parse(line);
      } catch {
        throw new Error(`line ${n} is not valid JSON`);
      }
    });
}

/** `expect.date` is a meaning ({weekday}, {inDays}, {day, month}), so it stays right on any day. */
function scoreOne(expect, details, now = new Date()) {
  const wanted = { ...expect, date: expect.date ? resolveDate(expect.date, now) : undefined };
  const same = (a, b) => (Array.isArray(a) && Array.isArray(b) ? [...a].sort().join() === [...b].sort().join() : a === b);
  const wrong = FIELDS.filter((field) => !same(wanted[field], details[field]));
  return { ok: wrong.length === 0, wrong };
}

/**
 * What the chat already knows when the sentence is said. `removes` names what a cancellation
 * drops (services, event types or "all"): without it in memory, ignoring the message would pass.
 */
function knownBefore({ had, removes, expect = {} }) {
  if (had) return had;
  if (removes === "all") return { eventType: "wedding", city: "amman", guests: 200, services: ["venues"] };
  if (!removes) return {};
  const services = removes.filter((name) => SERVICES.includes(name));
  const event = removes.find((name) => !SERVICES.includes(name));
  return {
    ...(event && { eventType: event }),
    ...(services.length && { services: [...(expect.services || []).filter((s) => !services.includes(s)), ...services] }),
  };
}

// Quoted for CSV; a leading = + - @ would otherwise run as a formula in a spreadsheet
const cell = (value) => {
  const text = String(value ?? "");
  return `"${(/^[=+\-@]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
};

/** @returns {{csv: string, key: object[]}} the sheet for the evaluators, and which answer was which */
function blindSheet(rows, random = Math.random) {
  const key = [];
  const lines = rows.map((row, i) => {
    const [A, B] = random() < 0.5 ? ["after", "before"] : ["before", "after"];
    key.push({ n: i + 1, A, B });
    return [i + 1, cell(row.text), cell(row[A]), cell(row[B]), "", "", ""].join(",");
  });
  const header = "n,الجملة,الرد A,الرد B,علامة A من 5,علامة B من 5,ملاحظة";
  return { csv: `\uFEFF${[header, ...lines].join("\r\n")}\r\n`, key };
}

function summarize(rows) {
  const scored = rows.filter((row) => row.score);
  const wrongFields = {};
  for (const field of scored.flatMap((row) => row.score.wrong)) wrongFields[field] = (wrongFields[field] || 0) + 1;
  return {
    sentences: rows.length,
    scored: scored.length,
    understood: scored.filter((row) => row.score.ok).length,
    failed: rows.filter((row) => row.failed).length,
    wrongFields,
  };
}

module.exports = { parseSentences, scoreOne, blindSheet, summarize, knownBefore };
