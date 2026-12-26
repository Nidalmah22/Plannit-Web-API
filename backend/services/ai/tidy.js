// Small repairs to a model's wording before the user sees it.
const { isArabic, mostlyArabic } = require("./details");

// The site's Arabic names inside an English reply
const NAMES = { "استكشف": "Explore", "احجز": "Book", "حجوزاتي": "My bookings", "مناسباتي": "My events", "المحفوظات": "Saved" };

// "نيرة" is street speech for a dinar that users type; the assistant should answer "دينار"
const DINAR = /(?<![\u0621-\u064A])([وف]?(?:[بلك]?ال|لل|[بل])?)(?:نيرات|نيرة|نيره|نايرا)(?![\u0621-\u064A])/g;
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

// The category's English id or name in brackets inside an Arabic reply
const SLUG = /(?<=[\u0600-\u06FF]) ?\((?:venues?|photography|videography|dresses|menswear|beauty[- ]makeup|decor|catering|cakes[- ]sweets|flowers|djs[- ]music|studios|planners|invitations|transportation)\)/gi;
// A sentence that really points at cards; "تحت السيطرة" or "below 10%" are not pointers
const POINTS = /[^.!؟?\n]*(?:شوف[^.!؟?\n]*تحت(?![\u0621-\u064A])|اللي تحت|تلاقي[^.!؟?\n]*تحت(?![\u0621-\u064A])|\b(?:them|they)\b[^.!?\n]*\bbelow\b|(?:خيارات|بطاقات|البطاقة|إعلانات|القاعات)[^.!؟?\n]*تحت(?![\u0621-\u064A])|\bsee\b[^.!?\n]*\bbelow\b|\b(?:options?|cards?|listings)\b[^.!?\n]*\bbelow\b)[^.!؟?\n]*[.!؟?]?/gi;

// A sentence that tells the user to press the cards' Book button
const BUTTON = /[^.!؟?\n]*(?:(?<![\u0621-\u064A])احجز(?![\u0621-\u064A])|["“«]Book["”»]|\bpress(?:ing)? book\b|\bbook button\b)[^.!؟?\n]*[.!؟?]?/gi;
const BARE = /^(?:تمام|ok|okay)?[.!]?$/i;

// A statement that something exists ("فيه خدمات مكياج"), which an empty result disproves
const HAVE = /(?<![\u0621-\u064A])(?:و)?(?:فيه|في (?:خدمات|خيارات|صالونات|عنا|عندنا|كتير|أكتر)|عنا|عندنا|متوفر(?:ة|ين)?|موجود(?:ة|ين)?)(?![\u0621-\u064A])|\b(?:we have|there (?:is|are)|available)\b/i;
const NOT = /(?<![\u0621-\u064A])(?:ما|مش|مو|لا)(?![\u0621-\u064A])|\b(?:no|not|nothing)\b|n't\b/i;
const withoutClaims = (text) =>
  text
    .split(/(?<=[.!؟?\n])/)
    .filter((sentence) => /[؟?]\s*$/.test(sentence) || NOT.test(sentence) || !HAVE.test(sentence))
    .join("");

/** For a reply whose card groups all came out empty: the notes under it say why. */
function dropPointer(reply) {
  const text = withoutClaims(reply.replace(POINTS, "").replace(BUTTON, "")).trim();
  if (text && !(text !== reply && BARE.test(text))) return text;
  return isArabic(reply) ? "ما في إشي أقدر أعرضه لهالطلب حالياً." : "I have nothing to show for this request right now.";
}

/** No card was shown at all: there is nothing below to point at, so ask what they want. */
function askForService(reply) {
  const text = reply.replace(POINTS, "").trim();
  if (text === reply.trim()) return reply;
  const ask = isArabic(reply) ? "احكيلي شو الخدمة اللي بدك ياها وبطلعلك الخيارات." : "Tell me which service you want and I will show the options.";
  return text && !BARE.test(text) ? `${text} ${ask}` : ask;
}

/** @param {string[]} services the services this message gets cards for */
function tidyReply(reply, services = []) {
  const text = reply
    .replace(DINAR, "$1دينار")
    .replace(DINAR_EN, "dinar")
    .replace(WANT, (_, it) => (it ? "بدك ياه" : "بدك"))
    .replace(CAN_I, "$1بقدر")
    .replace(CAN_HE_HER, "$1 $2")
    .replace(CAN_HER_HE, "$1 $2")
    .replace(SLUG, "")
    // "recommended!" used as "great!"
    .replace(/^مستحسن(?=\s*[!،.])/, "ممتاز");
  if (!mostlyArabic(text)) return text.replace(new RegExp(Object.keys(NAMES).join("|"), "g"), (name) => NAMES[name]);
  return services.length && !services.includes("venues") ? text.replace(POINTER, "$1") : text;
}

module.exports = { tidyReply, dropPointer, askForService };
