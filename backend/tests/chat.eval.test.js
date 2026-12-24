// The measurement itself must be right, or the numbers mean nothing.
const test = require("node:test");
const assert = require("node:assert/strict");

const { parseSentences, scoreOne, blindSheet, summarize, knownBefore } = require("../evals/score");

const now = new Date("2026-12-24T10:00:00Z");

test("sentences are read one per line, with or without what is expected", () => {
  const text = '# comment\n\nبدي خطوبة\n{"text":"عرس باربد","expect":{"eventType":"wedding","city":"irbid"}}\n';
  assert.deepEqual(parseSentences(text), [
    { text: "بدي خطوبة" },
    { text: "عرس باربد", expect: { eventType: "wedding", city: "irbid" } },
  ]);
  assert.throws(() => parseSentences('{"text":'), /line 1/);
});

test("understanding is scored field by field, and an invented field is an error", () => {
  const expect = { city: "irbid", guests: 200, date: { weekday: "friday" }, services: ["photography", "venues"] };
  const right = { city: "irbid", guests: 200, date: "2026-12-25", services: ["venues", "photography"] };
  assert.deepEqual(scoreOne(expect, right, now), { ok: true, wrong: [] });
  assert.deepEqual(scoreOne(expect, { ...right, guests: 250, budget: 900 }, now), { ok: false, wrong: ["guests", "budget"] });
  assert.deepEqual(scoreOne(expect, {}, now).wrong, ["city", "guests", "date", "services"]);
});

test("evaluators see the two answers in mixed order without knowing which is which", () => {
  const rows = [
    { text: 'قال "مرحبا"', before: "old 1", after: "new 1" },
    { text: "=HYPERLINK(1)", before: "old 2", after: "new 2" },
  ];
  const picks = [0.1, 0.9];
  const { csv, key } = blindSheet(rows, () => picks.shift());
  assert.deepEqual(key, [{ n: 1, A: "after", B: "before" }, { n: 2, A: "before", B: "after" }]);
  assert.ok(csv.startsWith("\uFEFF"), "opens as Arabic in Excel");
  assert.ok(csv.includes('1,"قال ""مرحبا""","new 1","old 1",'));
  // A cell must never run as a formula
  assert.ok(csv.includes(`"'=HYPERLINK(1)"`));
});

test("the summary counts only what has an expected answer and was answered", () => {
  const rows = [
    { score: { ok: true, wrong: [] } },
    { score: { ok: false, wrong: ["city"] } },
    { score: null },
    { failed: true },
  ];
  assert.deepEqual(summarize(rows), { sentences: 4, scored: 2, understood: 1, failed: 1, wrongFields: { city: 1 } });
});

test("a cancellation is judged against what was there to cancel", () => {
  assert.deepEqual(knownBefore({ removes: ["photography"], expect: { services: ["catering"] } }), { services: ["catering", "photography"] });
  assert.deepEqual(knownBefore({ removes: ["henna"], expect: { eventType: "wedding" } }), { eventType: "henna" });
  assert.ok(Object.keys(knownBefore({ removes: "all", expect: {} })).length > 2);
  assert.deepEqual(knownBefore({ had: { city: "irbid" }, removes: ["venues"] }), { city: "irbid" });
  assert.deepEqual(knownBefore({ expect: { city: "amman" } }), {});
});
