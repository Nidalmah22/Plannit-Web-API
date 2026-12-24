// Cases an independent review reproduced.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { claimsBooking } = require("../services/ai/bookingGuard");
const { inventsPrice } = require("../services/ai/priceGuard");
const { readRequest } = require("../services/ai/intent");
const { tidyReply, askForService } = require("../services/ai/tidy");
const { totalNote } = require("../services/ai/recommend");

test("a total says what it leaves out and never calls a partial sum within budget", () => {
  const note = totalNote([400], 2000, "ar", ["تصوير الفيديو"]);
  assert.match(note, /400/);
  assert.match(note, /بدون.*تصوير الفيديو/);
  assert.doesNotMatch(note, /من ميزانيتك 2000/);
  assert.match(totalNote([900, 300], 1000, "en", ["Catering"]), /200 over.*without Catering|without Catering.*200 over/s);
  assert.equal(totalNote([400], 2000, "ar"), "");
});

test("a claim that a request went out is caught", () => {
  const always = ["تمام، بعتت طلب الحجز لصاحب القاعة", "حجزت لك القاعة", "القاعة صارت محجوزة إلك", "I've sent your booking request", "The hall is booked for you"];
  const unlessSent = ["انبعت طلبك", "تم إرسال طلبك", "Your booking request was sent"];
  for (const reply of [...always, ...unlessSent]) assert.equal(claimsBooking(reply), true, reply);
  // With a real request on file, saying it was sent is the truth
  for (const reply of unlessSent) assert.equal(claimsBooking(reply, true), false, reply);
  for (const reply of always) assert.equal(claimsBooking(reply, true), true, reply);
  assert.equal(claimsBooking("لسا ما انبعت طلبك"), false);
});

test("only the currency word is rewritten", () => {
  for (const text of ["الأجواء منيرة", "المنيرة", "إنارة منيرة"]) assert.equal(tidyReply(text), text);
  assert.equal(tidyReply("بالنيرة و1000 نيرة"), "بالدينار و1000 دينار");
});

test("a budget split is allowed, a price without a currency word is not", () => {
  const ask = [{ role: "user", content: "معي 1500 دينار للخطوبة، كيف أوزعهم؟" }, { role: "user", content: "1500" }];
  assert.equal(inventsPrice("القاعة 600 دينار، التصوير 300 دينار، والضيافة 600 دينار.", ask), false);
  assert.equal(inventsPrice("القاعة سعرها 700.", [{ role: "user", content: "بدي قاعة" }]), true);
});

test("what is missing or already arranged is read correctly", () => {
  const cases = {
    "ما عنا قاعة لسا": ["venues"],
    "لسا ما عندنا مصور": ["photography"],
    "حجزت القاعة، هلأ بدي زينة": ["decor"],
    "بلا تصوير، بس قاعة": ["venues"],
    "بدي تزين للقاعة": ["venues", "decor"],
    "عنا مصور وبدنا قاعة": ["venues"],
  };
  for (const [message, services] of Object.entries(cases)) assert.deepEqual(readRequest(message).services, services, message);
});

test("with no card at all the reply asks which service instead of pointing below", () => {
  const out = askForService("أكيد. اكبس «احجز» على البطاقة تحت.");
  assert.doesNotMatch(out, /تحت/);
  assert.match(out, /^أكيد\. احكيلي/);
  assert.equal(askForService("قديش المعازيم؟"), "قديش المعازيم؟");
});
