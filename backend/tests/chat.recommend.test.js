// What the chat offers comes from the listings only, and the server does the arithmetic.
process.env.GROQ_API_KEY = "test-groq";
process.env.GEMINI_API_KEY = "";
process.env.CLOUDFLARE_ACCOUNT_ID = "";
process.env.CLOUDFLARE_API_TOKEN = "";
require("dotenv").config({ quiet: true });

const test = require("node:test");
const assert = require("node:assert/strict");
const { rank, wantedServices, noteFor } = require("../services/ai/recommend");

const hall = (id, city, price, extra = {}) => ({
  id, city, pricingType: "FIXED", priceAmount: price == null ? null : String(price), capacity: null,
  category: { slug: "venues", nameAr: "القاعات", nameEn: "Venues" }, ...extra,
});
const ids = (result) => result.listings.map((l) => l.id);

test("within the budget: cheapest first, three at most, only the asked city", () => {
  const all = [hall("a", "Irbid", 900), hall("b", "إربد", 500), hall("c", "Amman", 100), hall("d", "irbid", 700), hall("e", "Irbid", 800)];
  const result = rank(all, { city: "irbid", budget: 1000 });
  assert.equal(result.status, "within");
  assert.deepEqual(ids(result), ["b", "d", "e"]);
});

test("nothing within the budget: the nearest prices, with how much more each costs", () => {
  const result = rank([hall("a", "Irbid", 380), hall("b", "Irbid", 340), hall("q", "Irbid", null, { pricingType: "CUSTOM_QUOTE" })], { city: "irbid", budget: 300 });
  assert.equal(result.status, "nearest");
  assert.deepEqual(result.listings.map((l) => [l.id, l.over]), [["b", 40], ["a", 80]]);
});

test("a price per person is multiplied by the guests", () => {
  const result = rank([hall("p", "Amman", 10, { pricingType: "PER_PERSON" })], { budget: 1500, guests: 200 });
  assert.equal(result.status, "nearest");
  assert.equal(result.listings[0].over, 500);
});

test("too small for the guests is left out, and said when nothing is big enough", () => {
  const all = [hall("small", "Amman", 100, { capacity: 50 }), hall("big", "Amman", 900, { capacity: 400 })];
  assert.deepEqual(ids(rank(all, { guests: 200 })), ["big"]);
  const none = rank(all, { guests: 1000 });
  assert.equal(none.status, "too_small");
  assert.deepEqual(ids(none), ["big", "small"]);
});

test("nothing in the city shows other cities and says so; nothing at all says so", () => {
  const other = rank([hall("a", "Amman", 500)], { city: "maan" });
  assert.equal(other.status, "other_city");
  assert.match(noteFor(other, { city: "maan" }, { nameAr: "القاعات" }, "ar"), /معان/);
  assert.equal(rank([], { city: "maan" }).status, "none");
});

test("listings are looked up when this message touched the search", () => {
  const details = { services: ["venues", "flowers"], city: "irbid" };
  assert.deepEqual(wantedServices({ addServices: ["flowers"] }, details), ["flowers"]);
  assert.deepEqual(wantedServices({ budget: 500 }, details), ["venues", "flowers"]);
  assert.deepEqual(wantedServices({}, details), []);
  assert.deepEqual(wantedServices({ city: "irbid" }, {}), []);
});

test("the note states the budget and never a number the data does not hold", () => {
  const result = rank([hall("b", "Irbid", 340)], { city: "irbid", budget: 300 });
  const note = noteFor(result, { city: "irbid", budget: 300 }, { nameAr: "القاعات", nameEn: "Venues" }, "ar");
  assert.match(note, /300/);
  assert.match(note, /40/);
  assert.match(noteFor(result, { budget: 300 }, { nameAr: "القاعات", nameEn: "Venues" }, "en"), /Venues/);
});

test("the budget is for everything together, and the total is said", () => {
  const { totalNote } = require("../services/ai/recommend");
  assert.match(totalNote([800, 300], 1000, "ar"), /1100[\s\S]*100/);
  assert.match(totalNote([500, 300], 1000, "ar"), /800/);
  assert.equal(totalNote([800], 1000, "ar"), "");
  assert.equal(totalNote([800, 300], undefined, "ar"), "");
});
