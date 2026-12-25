const { test } = require("node:test");
const assert = require("node:assert/strict");
const { tidyReply, dropPointer } = require("../services/ai/tidy");
const { inventsPrice } = require("../services/ai/priceGuard");

test("the currency is always written as dinar, so the price guard sees it", () => {
  assert.equal(tidyReply("ميزانيتك 1000 نيرة تمام."), "ميزانيتك 1000 دينار تمام.");
  assert.equal(tidyReply("قديش بالنيرات؟"), "قديش بالدينار؟");
  assert.equal(tidyReply("Around 500 naira."), "Around 500 dinar.");
  assert.ok(inventsPrice(tidyReply("القاعة بـ 250 نيرة"), [{ role: "user", content: "بدي قاعة" }]));
});

test("a pointer to the cards does not describe cards that are not there", () => {
  const garbled = "تمام، نضيف مصور. شوف تحت عناوين القاعات، وبجانبها حجز المصور.";
  assert.equal(tidyReply(garbled, ["photography"]), "تمام، نضيف مصور. شوف تحت.");
  // Halls are on the cards, or nothing new was asked: left as written
  for (const services of [["venues", "photography"], []]) assert.equal(tidyReply(garbled, services), garbled);
  const fine = "شوف تحت واكبس «احجز» على اللي بعجبك.";
  assert.equal(tidyReply(fine, ["photography"]), fine);
});

test("the Gulf wording one model keeps using is put into Jordanian", () => {
  assert.equal(tidyReply("هل تبي نضيف ديكور؟ في إشي تبيه؟"), "هل بدك نضيف ديكور؟ في إشي بدك ياه؟");
  assert.equal(tidyReply("مكتبي وترتيبي"), "مكتبي وترتيبي");
});

test("a Levantine-only word is put into Jordanian", () => {
  assert.equal(tidyReply("فيني ساعدك، وما فيني احجز عنك."), "بقدر ساعدك، وما بقدر احجز عنك.");
});

test("one phrase does not mix the masculine and the feminine", () => {
  assert.equal(tidyReply("تقدر تشوفي البطاقات."), "تقدر تشوف البطاقات.");
  assert.equal(tidyReply("بتقدري تختار وحدة."), "بتقدر تختار وحدة.");
  // Feminine throughout is right for a woman; verbs that end in ي anyway are left alone
  for (const text of ["تقدري تشوفي.", "تقدر تحكي وتلاقي.", "تقدر تلغي الطلب."]) assert.equal(tidyReply(text), text);
});

test("an Arabic reply does not carry the English category name in brackets", () => {
  assert.equal(tidyReply("خيارات الضيافة (Catering) والنقل (transportation)."), "خيارات الضيافة والنقل.");
  assert.equal(tidyReply("Venues (venues) below."), "Venues (venues) below.");
});

test("when every card group is empty the reply does not point below", () => {
  assert.equal(dropPointer("أكيد. شوف الخيارات اللي تحت."), "أكيد.");
  assert.equal(dropPointer("شوف تحت خيارات الضيافة المتوفرة!"), "ما في إشي أقدر أعرضه لهالطلب حالياً.");
  assert.equal(dropPointer("Sure! See the options below. When is it?"), "Sure! When is it?");
});

test("the fallback still says where the prices are when nothing is below", () => {
  const { NO_PRICES } = require("../services/chat.service");
  assert.match(dropPointer(NO_PRICES.ar), /استكشف/);
  assert.match(dropPointer(NO_PRICES.en), /Explore/);
  for (const text of Object.values(NO_PRICES)) assert.doesNotMatch(dropPointer(text), /تحت|below/);
});

test("nor to a Book button that is not there", () => {
  const nothing = "ما في إشي أقدر أعرضه لهالطلب حالياً.";
  assert.equal(dropPointer("اضغط «احجز» عشان تبعت طلب الحجز."), nothing);
  assert.equal(dropPointer("أكيد. اكبس احجز على البطاقة."), "أكيد.");
  assert.equal(dropPointer('Sure. Press "Book" to send a request.'), "Sure.");
  assert.equal(dropPointer("ما بحجز لحالي."), "ما بحجز لحالي.");
  // A bare "okay" over an empty list says nothing
  assert.equal(dropPointer("تمام. شوف تحت."), nothing);
});

test("with nothing to show, the reply does not say there is something", () => {
  const nothing = "ما في إشي أقدر أعرضه لهالطلب حالياً.";
  for (const reply of ["فيه خدمات مكياج للعروس.", "أكيد، عنا صالونات كتير.", "في خيارات متوفرة!"]) assert.equal(dropPointer(reply), nothing, reply);
  assert.equal(dropPointer("Yes, we have makeup artists."), "I have nothing to show for this request right now.");
  assert.equal(dropPointer("مبروك! فيه خدمات مكياج. في تاريخ محدد؟"), "مبروك! في تاريخ محدد؟");
  for (const reply of ["ما في صالونات هلأ.", "قديش في معازيم؟"]) assert.equal(dropPointer(reply), reply);
});
