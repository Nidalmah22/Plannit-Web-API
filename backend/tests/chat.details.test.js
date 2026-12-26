// What the assistant remembers about the event: the model says what the user meant,
// this code checks it, spells cities one way and works out real dates in Amman time.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { cityKey, resolveDate, applyUpdates, parseModelOutput, describeDetails } = require("../services/ai/details");

const NOW = new Date("2026-12-24T09:00:00Z"); // Thursday in Amman

test("every spelling of a city gives the same key", () => {
  for (const name of ["إربد", "اربد", "بإربد", "باربد", "irbid", "Irbed", "محافظة إربد"]) assert.equal(cityKey(name), "irbid", name);
  for (const name of ["عمّان", "عمان", "بعمان", "Amman", "3amman"]) assert.equal(cityKey(name), "amman", name);
  assert.equal(cityKey("الزرقا"), "zarqa");
  assert.equal(cityKey("السلط"), "balqa");
  assert.equal(cityKey("العقبه"), "aqaba");
  assert.equal(cityKey("دبي"), null);
});

test("dates are computed from the meaning, not by the model", () => {
  assert.equal(resolveDate({ weekday: "thursday" }, NOW), "2026-12-31"); // said on a Thursday
  assert.equal(resolveDate({ weekday: "saturday" }, NOW), "2026-12-26");
  assert.equal(resolveDate({ inDays: 1 }, NOW), "2026-12-25");
  assert.equal(resolveDate({ inDays: 14 }, NOW), "2027-01-07");
  assert.equal(resolveDate({ day: 15, month: 2 }, NOW), "2027-02-15"); // already past this year
  assert.equal(resolveDate({ day: 30, month: 12 }, NOW), "2026-12-30");
  assert.equal(resolveDate({ inDays: 1 }, new Date("2026-12-24T22:30:00Z")), "2026-12-26"); // already the 25th in Amman
});

test("impossible or past dates are refused", () => {
  for (const meaning of [{ day: 31, month: 2 }, { day: 1, month: 13 }, { day: 1, month: 1, year: 2020 }, { inDays: -3 }, { inDays: 5000 }, { weekday: "someday" }, {}, "tomorrow"]) {
    assert.equal(resolveDate(meaning, NOW), null, JSON.stringify(meaning));
  }
});

test("updates add, correct and cancel, and keep what was not mentioned", () => {
  let d = applyUpdates({}, { eventType: "engagement", city: "باربد", guests: 200, budget: 1500, date: { weekday: "friday" } }, NOW);
  assert.deepEqual(d, { eventType: "engagement", city: "irbid", guests: 200, budget: 1500, date: "2026-12-25" });
  d = applyUpdates(d, { date: { weekday: "saturday" } }, NOW);
  assert.equal(d.date, "2026-12-26");
  assert.equal(d.guests, 200);
  d = applyUpdates(d, { guests: 80, budget: null }, NOW);
  assert.equal(d.guests, 80);
  assert.ok(!("budget" in d));
  assert.deepEqual(applyUpdates(d, { reset: true }, NOW), {});
});

test("services can be wanted and dropped", () => {
  let d = applyUpdates({}, { addServices: ["venues", "photography", "spaceship"] }, NOW);
  assert.deepEqual(d.services, ["venues", "photography"]);
  d = applyUpdates(d, { removeServices: ["photography"] }, NOW);
  assert.deepEqual(d.services, ["venues"]);
});

test("nonsense values are ignored", () => {
  const d = applyUpdates({ guests: 50 }, { guests: -4, budget: "lots", city: "Mars", eventType: "x".repeat(200), date: { day: 40, month: 1 }, extra: 1 }, NOW);
  assert.deepEqual(d, { guests: 50 });
  assert.deepEqual(applyUpdates({ guests: 50 }, "junk", NOW), { guests: 50 });
});

test("model output is read whether it is clean JSON, fenced or plain text", () => {
  assert.deepEqual(parseModelOutput('{"reply":"أهلين","details":{"guests":5}}'), { reply: "أهلين", updates: { guests: 5 } });
  assert.deepEqual(parseModelOutput('```json\n{"reply":"أهلين"}\n```'), { reply: "أهلين", updates: {} });
  assert.deepEqual(parseModelOutput("أهلين"), { reply: "أهلين", updates: {} });
  assert.equal(parseModelOutput('{"reply": "cut off'), null);
  assert.equal(parseModelOutput('{"details":{}}'), null);
});

// Seen from Gemma in a live run: the reply as text, then the same thing again as JSON
test("JSON that follows plain text is read, and never shown", () => {
  const out = 'تمام، عدلنا العدد. ```json { "reply": "تمام، عدلنا العدد.", "details": { "guests": 150, "addServices": ["photography"] } }';
  assert.deepEqual(parseModelOutput(out), { reply: "تمام، عدلنا العدد.", updates: { guests: 150, addServices: ["photography"] } });
  assert.equal(parseModelOutput('تمام ```json {"reply": "cut'), null);
  assert.deepEqual(parseModelOutput('تمام {"guests": 3}'), null);
  assert.deepEqual(parseModelOutput('```json {"reply":"فيها } قوس","details":{}} ``` زيادة'), { reply: "فيها } قوس", updates: {} });
});

test("the remembered details are described to the model", () => {
  const text = describeDetails({ city: "irbid", guests: 200, date: "2026-12-31" });
  assert.match(text, /irbid/);
  assert.match(text, /200/);
  assert.match(text, /2026-12-31/);
  assert.equal(describeDetails({}), "nothing yet");
});

test("Jordanian wedding occasions stay distinct, however they are written", () => {
  const read = (eventType) => applyUpdates({}, { eventType }).eventType;
  const cases = {
    talbeh: ["talbeh", "طلبة", "الطلبه"],
    jaha: ["jaha", "جاهة", "الجاهه"],
    katb_kitab: ["katb_kitab", "katb kitab", "كتب كتاب", "كتب الكتاب"],
    henna: ["henna", "حنا", "حنّا", "الحنا"],
    sahra: ["sahra", "سهرة", "السهره"],
    ghada: ["ghada", "غدا", "غداء", "الغدا"],
    wedding: ["wedding", "عرس", "العرس", "زفاف", "فرح"],
    engagement: ["engagement", "خطوبة", "الخطوبه"],
  };
  for (const [key, names] of Object.entries(cases)) {
    for (const name of names) assert.equal(read(name), key, name);
  }
  assert.equal(read("conference"), "conference");
});

// Seen live: a model read "غدا العرس" (the wedding lunch) as "the wedding, tomorrow"
test("lunch is never taken for tomorrow", () => {
  const now = new Date("2026-12-24T10:00:00Z");
  const date = (message) => applyUpdates({}, { date: { inDays: 1 } }, now, message).date;
  assert.equal(date("بدنا نرتب غدا العرس بالزرقا"), undefined);
  assert.equal(date("الغدا على ٤٠٠ زلمه"), undefined);
  assert.equal(date("غدا العرس بكرا"), "2026-12-25");
  assert.equal(date("الحفلة غداً"), "2026-12-25");
  assert.equal(date("بدي اياها بكره"), "2026-12-25");
  // A date already known is not lost
  assert.equal(applyUpdates({ date: "2027-02-15" }, { date: { inDays: 1 } }, now, "بدنا غدا").date, "2027-02-15");
});

test("the services are exactly the categories of the marketplace", () => {
  const seed = require("node:fs").readFileSync(require("node:path").join(__dirname, "../prisma/seed.js"), "utf8");
  const list = seed.slice(seed.indexOf("const CATEGORIES = ["), seed.indexOf("\n];", seed.indexOf("const CATEGORIES = [")));
  const slugs = [...list.matchAll(/slug: "([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual([...require("../services/ai/details").SERVICES].sort(), slugs.sort());
});

test("a city is found inside the name of one of its areas", () => {
  assert.equal(cityKey("الزرقاء الجديدة"), "zarqa");
  assert.equal(cityKey("بالزرقا الجديده"), "zarqa");
  assert.equal(cityKey("عمان الغربية"), "amman");
  assert.equal(cityKey("القاهرة الجديدة"), null);
});
