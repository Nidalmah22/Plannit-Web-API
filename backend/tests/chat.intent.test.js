// The server does not rely on a model to notice that a service was asked for.
const test = require("node:test");
const assert = require("node:assert/strict");
const { readRequest } = require("../services/ai/intent");

test("the service is read from the words themselves, however they are written", () => {
  const cases = {
    "بدي قاعة خطوبة باربد ل100 واحد": ["venues"],
    "في قاعه غيرها؟": ["venues"],
    "عندكم مصورين؟": ["photography"],
    "بدنا حدا يصور فيديو": ["videography"],
    "وبالقاعة بدنا ضيافه وكيك": ["venues", "catering", "cakes-sweets"],
    "بدي دي جي للسهرة": ["djs-music"],
    "بدي بدلة عروس": ["dresses"],
    "بدي بدلة للعريس": ["menswear"],
    "I need a photographer": ["photography"],
    "مرحبا كيفك": [],
    "وردة اختي بدها تتخطب": [],
  };
  for (const [message, services] of Object.entries(cases)) assert.deepEqual(readRequest(message).services, services, message);
});

test("a service being dropped or already arranged is not added", () => {
  for (const message of ["بطلت بدي تصوير", "شيل الدي جي", "القاعة مش لازمة", "التصوير عنا", "بدون ورد", "الغي القاعة"]) {
    assert.deepEqual(readRequest(message).services, [], message);
  }
});

test("asking to see, book or compare brings the cards back", () => {
  for (const message of ["فرجيني مرة تانية", "احجزلي الأرخص", "وين ازرار الحجز؟", "في غيرها؟", "قديش المجموع؟", "show me the options"]) {
    assert.equal(readRequest(message).show, true, message);
  }
  for (const message of ["شو صار بحجزي؟", "يسلمو", "مرحبا"]) assert.equal(readRequest(message).show, false, message);
});

test("a dropping word only drops the service next to it", () => {
  const cases = {
    "عنا خطوبة الخميس وبدنا قاعة باربد": ["venues"],
    "عندنا عرس وبدنا تصوير": ["photography"],
    "بدي قاعة بدون اكل": ["venues"],
    "بدنا قاعه وضيافه، التصوير عنا": ["venues", "catering"],
    "بطلت بدي تصوير، بس خلي الضيافة": ["catering"],
    "ما بدنا ورد، بدنا كيك": ["cakes-sweets"],
    "no flowers, just a hall": ["venues"],
    "بدنا قاعة عنا عرس الشهر الجاي": ["venues"],
    "بدنا قاعة، عنا مصور": ["venues"],
  };
  for (const [message, services] of Object.entries(cases)) assert.deepEqual(readRequest(message).services, services, message);
});

test("a hairdresser is found, in Arabic and English", () => {
  for (const message of ["في عندكم حدا بيزين باربد", "بدي صالون", "I need a hairdresser", "بدنا كوافير"]) {
    assert.deepEqual(readRequest(message).services, ["beauty-makeup"], message);
  }
});

test("feminine and lunch wordings are recognised", () => {
  for (const message of ["بدي كوافيرة للعروس", "بدنا حلاقة للعروس", "في صالون قريب؟"]) {
    assert.deepEqual(readRequest(message).services, ["beauty-makeup"], message);
  }
  for (const message of ["بدنا غدا للعرس", "مين بعمل الغداء؟"]) assert.deepEqual(readRequest(message).services, ["catering"], message);
});
