// Cases an independent review reproduced.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { claimsBooking } = require("../services/ai/bookingGuard");
const { inventsPrice } = require("../services/ai/priceGuard");
const { readRequest } = require("../services/ai/intent");
const { tidyReply, askForService } = require("../services/ai/tidy");
const { totalNote, rank, noteFor } = require("../services/ai/recommend");
const { resolveDate, cityKey } = require("../services/ai/details");
const { readDate, readGuests, namedIn } = require("../services/ai/named");
const { mostlyArabic } = require("../services/ai/details");
const { createRouter } = require("../services/ai/router");
const { ProviderError } = require("../services/ai/providers");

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
  for (const reply of unlessSent) assert.equal(claimsBooking(reply, [{ status: "PENDING" }]), false, reply);
  for (const reply of always) assert.equal(claimsBooking(reply, [{ status: "PENDING" }]), true, reply);
  assert.equal(claimsBooking("لسا ما انبعت طلبك"), false);
});

test("a real accepted booking may be called confirmed", () => {
  for (const reply of ["تم تأكيد حجزك من صاحب القاعة.", "حجزك مؤكد.", "Your booking is confirmed."]) {
    assert.equal(claimsBooking(reply, [{ status: "PENDING" }]), true, reply);
    assert.equal(claimsBooking(reply, [{ status: "ACCEPTED" }]), false, reply);
  }
  assert.equal(claimsBooking("بعد ما تم تأكيد الطلب بتوصلك رسالة."), false);
  assert.equal(claimsBooking("حجزتلك القاعة", [{ status: "ACCEPTED" }]), true);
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

test("a day, a first Friday and a city said with a preposition are all saved", () => {
  const now = new Date("2026-12-24T09:00:00Z");
  assert.equal(resolveDate({ day: 15 }, now, "2027-03-02"), "2027-03-15");
  assert.equal(resolveDate({ day: 15 }, now), "2027-01-15");
  assert.equal(resolveDate({ day: 28 }, now), "2026-12-28");
  assert.equal(resolveDate({ weekday: "friday", month: 3 }, now), "2027-03-05");
  assert.equal(resolveDate({ weekday: "friday", month: 3, nth: 2 }, now), "2027-03-12");
  const cities = { "عالعقبة": "aqaba", "بالرمثا": "irbid", "للزرقا": "zarqa", "في عمان": "amman", "العاصمة": "amman", "عمان": "amman", "عجلون": "ajloun" };
  for (const [said, key] of Object.entries(cities)) assert.equal(cityKey(said), key, said);
});

test("saying no to a service in other words adds nothing, and decorating the hall adds decor", () => {
  for (const message of ["ما في داعي للدي جي", "مش محتاجين تصوير", "ما لزوم للورد"]) assert.deepEqual(readRequest(message).services, [], message);
  assert.deepEqual(readRequest("بدي حدا يزين القاعة بإربد").services, ["venues", "decor"]);
  assert.equal(readRequest("قديش بيطلع كله؟").show, true);
});

test("a provider that hangs hands over to the next provider", async () => {
  const calls = [];
  const router = createRouter([[{ model: "a" }, { model: "b" }], [{ model: "c" }]], {
    log: () => {},
    call: async (t) => {
      calls.push(t.model);
      if (t.model === "c") return "ok";
      throw new ProviderError("timeout");
    },
  });
  assert.deepEqual(await router.complete([]), { reply: "ok" });
  assert.deepEqual(calls, ["a", "c"]);
});

test("only a pointer to the cards is removed, not every use of 'under'", () => {
  for (const reply of ["لا تقلق، كل إشي تحت السيطرة.", "خلي الورد تحت العشرة بالمية من الميزانية.", "Keep flowers below 10% of your budget.", "بدك القاعة مفتوحة ولا تحت سقف؟"]) {
    assert.equal(askForService(reply), reply);
  }
});

test("the word for a section is not a request to split, and the user's own request can be mentioned", () => {
  assert.equal(inventsPrice("القاعة بتكلف 700 دينار", [{ role: "user", content: "معي 3000، شو في بقسم القاعات؟" }]), true);
  assert.equal(claimsBooking("إنت بعتت طلب بتاريخ 2027-03-10 وبعده بالانتظار.", [{ status: "PENDING" }]), false);
  assert.equal(claimsBooking("بعد ما يقبل صاحب القاعة بيكون تم الحجز."), false);
});

test("more ways of saying no, and more words for the same services", () => {
  const nothing = [
    "I don't need a photographer", "we don't want a DJ", "ما عاد بدي قاعة", "ما بلزمنا ورد", "الورد مش ضروري",
    "شيلي الورد", "ألغيلي الكيك", "بدون لا ورد ولا دي جي",
  ];
  for (const message of nothing) assert.deepEqual(readRequest(message).services, [], message);
  assert.deepEqual(readRequest("ما حجزت قاعة لسا").services, ["venues"]);
  assert.deepEqual(readRequest("لسا ما حجزنا مصور").services, ["photography"]);
  assert.deepEqual(readRequest("بدنا ديجيه للقاعة").services, ["venues", "djs-music"]);
  assert.deepEqual(readRequest("بدنا مناسف وكنافة بالقاعة").services, ["venues", "catering", "cakes-sweets"]);
  assert.equal(cityKey("جبل عمان"), "amman");
});

test("the usual ways of asking to split the budget", () => {
  for (const said of ["وزع الميزانية 3000", "وزعلي ال3000", "وزعلنا ال3000", "قسملي الميزانية 3000", "قسم الميزانية 3000", "ممكن توزعلي 3000؟"]) {
    assert.equal(inventsPrice("القاعة 1500 دينار والتصوير 500 دينار", [{ role: "user", content: said }]), false, said);
  }
});

test("'not necessary' about a detail keeps the service, and other pointers and waits are understood", () => {
  assert.deepEqual(readRequest("بدي قاعة مش ضروري فخمة").services, ["venues"]);
  assert.deepEqual(readRequest("بدنا مصور مش ضروري يكون غالي").services, ["photography"]);
  assert.deepEqual(readRequest("الورد مش ضروري هلأ").services, []);
  for (const reply of ["بتلاقيهم تحت.", "Check them out below.", "Here they are below."]) assert.doesNotMatch(askForService(reply), /تحت|below/);
  assert.equal(cityKey("على السلط"), "balqa");
  assert.equal(cityKey("على اربد"), "irbid");
  assert.equal(claimsBooking("لما يوافق المزود بيصير تم الحجز."), false);
});

test("a hall too small and too dear says both", () => {
  const found = rank([{ city: "Amman", capacity: 100, pricingType: "FIXED", priceAmount: "1200" }], { city: "amman", guests: 300, budget: 500 });
  const note = noteFor(found, { city: "amman", guests: 300, budget: 500 }, { nameAr: "القاعات", nameEn: "Venues" }, "ar");
  assert.match(note, /300/);
  assert.match(note, /700/);
  assert.equal(tidyReply("مستحسن! ضفنا التصوير."), "ممتاز! ضفنا التصوير.");
});

test("a day and month written in the question are read", () => {
  const cases = { "Is Palm Hall free on 20 February 2027?": [20, 2], "free on February 20th?": [20, 2], "فاضية يوم ٢٠ شباط؟": [20, 2], "يوم 5 كانون الثاني": [5, 1], "بتاريخ 3/4": [3, 4], "يوم 20 بشهر 2": [20, 2] };
  for (const [message, [day, month]] of Object.entries(cases)) {
    const read = readDate(message);
    assert.deepEqual([read?.day, read?.month], [day, month], message);
  }
  assert.equal(readDate("قاعة تساع 200 واحد"), null);
});

test("an English reply uses the site's English names, and Arabic names do not make it Arabic", () => {
  assert.equal(tidyReply("Open “استكشف” and hit «احجز», then check «حجوزاتي»."), "Open “Explore” and hit «Book», then check «My bookings».");
  assert.equal(mostlyArabic("Tap “استكشف” and pick a venue you like."), false);
  assert.equal(mostlyArabic("تمام، افتح Explore."), true);
});

test("a listing is found by name without its bracketed suffix, or by its short name with a booking word", () => {
  const listings = [
    { id: "j", titleAr: "قاعة الياسمين (تجريبي)", titleEn: "Jasmine Hall (test)" },
    { id: "p", titleAr: "قاعة النخيل (تجريبي)", titleEn: "Palm Hall (test)" },
  ];
  const found = (message) => namedIn(message, listings).map((l) => l.id);
  assert.deepEqual(found("طيب قاعة الياسمين بتيساع 280؟"), ["j"]);
  assert.deepEqual(found("Is Palm Hall free on 20 February 2027?"), ["p"]);
  assert.deepEqual(found("احجزلي النخيل انت"), ["p"]);
  assert.deepEqual(found("book the Jasmine for me"), ["j"]);
  assert.deepEqual(found("بدي ورد الياسمين"), []);
});

test("saying it will add a hall to the plan is an action it cannot take", () => {
  for (const reply of ["أكيد، رح أضيف قاعة النخيل للخطّة.", "ثبتتلك القاعة.", "Sure, I'll add Palm Hall to your plan."]) assert.equal(claimsBooking(reply), true, reply);
  for (const reply of ["ضفنا التصوير.", "رح أضيف مصور للخطة.", "بتقدر تضيف القاعة للمحفوظات."]) assert.equal(claimsBooking(reply), false, reply);
});

test("the number asked about is read from a capacity question", () => {
  assert.equal(readGuests("قاعة الياسمين بتيساع ٢٨٠؟"), 280);
  assert.equal(readGuests("does Jasmine Hall hold 250 people?"), 250);
  assert.equal(readGuests("is it free on 20 February 2027?"), null);
});
