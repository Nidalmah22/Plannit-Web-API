// The assistant has no price data yet, so a reply must not state a price of its own.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { inventsPrice } = require("../services/ai/priceGuard");

const said = (...contents) => contents.map((content) => ({ role: "user", content }));

test("a price the user never mentioned is caught, in any digits", () => {
  for (const reply of [
    "القاعة لـ150 ضيف بتكلفة بين ١٠٠٠‑١٢٠٠ دينار",
    "تقريباً 500 دينار",
    "about JOD 800",
    "it costs 2,000 JD",
    "بحدود 900 ليرة",
  ]) {
    assert.ok(inventsPrice(reply, said("بدي قاعة لـ 150 واحد")), reply);
  }
});

test("repeating the user's own budget is fine", () => {
  assert.equal(inventsPrice("تمام، سقفنا 1500 دينار.", said("معي ١٬٥٠٠ دينار")), false);
  assert.equal(inventsPrice("سقفك ١٥٠٠ دينار", said("معي 1500")), false);
});

test("a percentage split of the user's budget is fine, a bigger number is not", () => {
  assert.equal(inventsPrice("القاعة 40% يعني 600 دينار", said("ميزانيتي 1500")), false);
  assert.ok(inventsPrice("القاعة 40% يعني 6000 دينار", said("ميزانيتي 1500")));
});

test("guest counts and dates are not prices", () => {
  assert.equal(inventsPrice("200 معزوم يوم 31/12. شو المدينة؟", said("حنة")), false);
});
