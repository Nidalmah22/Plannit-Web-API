// Small repairs to a model's wording before the user sees it.

// "نيرة" is street speech for a dinar that users type; the assistant should answer "دينار"
const DINAR = /(?:نيرات|نيرة|نيره|نايرا)(?![\u0621-\u064A])/g;
const DINAR_EN = /\bnairas?\b/gi;
// Gulf "you want", which one model uses although the prompt forbids it
const WANT = /(?<![\u0621-\u064A])تبي(ه)?(?![\u0621-\u064A])/g;
// Lebanese and Syrian "I can"
const CAN_I = /(?<![\u0621-\u064A])(و?)فيني(?![\u0621-\u064A])/g;
// "تقدر تشوفي": one of the two is in the wrong gender. Listed verbs only, since many
// masculine verbs also end in ي (تحكي، تلاقي، تلغي)
const VERB = "(تشوف|تختار|تكبس|تضغط|تبعت|تحدد|تحجز|تدخل|تفتح|تكتب|تضيف|تحفظ|تتابع|تقرر)";
const CAN_HE_HER = new RegExp(`(?<![\\u0621-\\u064A])(و?ب?تقدر) ${VERB}ي(?![\\u0621-\\u064A])`, "g");
const CAN_HER_HE = new RegExp(`(?<![\\u0621-\\u064A])(و?ب?تقدر)ي ${VERB}(?![\\u0621-\\u064A])`, "g");
// "شوف تحت" followed by talk of halls, up to the end of the sentence
const POINTER = /(شوف(?:ي|وا)? تحت)[^.!؟?\n]*قاع[^.!؟?\n]*/g;

/** @param {string[]} services the services this message gets cards for */
function tidyReply(reply, services = []) {
  const text = reply
    .replace(DINAR, "دينار")
    .replace(DINAR_EN, "dinar")
    .replace(WANT, (_, it) => (it ? "بدك ياه" : "بدك"))
    .replace(CAN_I, "$1بقدر")
    .replace(CAN_HE_HER, "$1 $2")
    .replace(CAN_HER_HE, "$1 $2");
  return services.length && !services.includes("venues") ? text.replace(POINTER, "$1") : text;
}

module.exports = { tidyReply };
