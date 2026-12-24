// Until the assistant reads real listings it has no prices, so any amount of money in a
// reply must come from the user's own words. Checks amounts written in digits.
const toAscii = (text) =>
  text
    .replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) % 16))
    .replace(/(\d)[,٬](?=\d{3})/g, "$1");

const NUMBER = String.raw`\d+(?:\.\d+)?`;
const CURRENCY = String.raw`(?:دينار|دنانير|ليرة|ليرات|د\.أ|JODs?|JDs?|dinars?|\$|دولار)`;
const PRICE = new RegExp(
  // "500 دينار", "1000-1200 JD"
  `(${NUMBER})(?:\\s*[-‐‑–—]\\s*(${NUMBER}))?\\s*${CURRENCY}` +
    // "JOD 800", "$800"
    `|(?:JODs?|JDs?|\\$)\\s*(${NUMBER})` +
    // "سعرها 700"
    `|سعر(?:ها|ه)?\\s+(${NUMBER})`,
  "gi"
);

// "وزعلي", "أوزعهم", "قسملي", "قسم الميزانية"; a bare "قسم" is also a section ("بقسم القاعات")
const SPLIT = new RegExp(
  "(?<![\\u0621-\\u064A])(?:" +
    "(?:[أاتني]?وزع|[أاتني]قس[ّ]?م)(?:ه|ها|هم|وا|ي)?(?:ل(?:ي|نا))?(?![\\u0621-\\u064A])" +
    "|قس[ّ]?م(?:(?:ه|ها|هم|ل(?:ي|نا))(?![\\u0621-\\u064A])|\\s+(?:ال)?(?:ميزاني|مبلغ|مصاري|فلوس|\\d))" +
    ")|توزيع|تقسيم|\\b(?:split|divide|allocate)\\b",
  "i"
);

function inventsPrice(reply, messages) {
  const mentioned = messages.flatMap((m) =>
    m.role === "user" ? (toAscii(m.content).match(/\d+(?:\.\d+)?/g) || []).map(Number) : []
  );
  const largest = Math.max(0, ...mentioned);
  // Dividing the user's own money: parts of it are estimates, not prices
  const askedToSplit = messages.filter((m) => m.role === "user").slice(-3).some((m) => SPLIT.test(m.content));
  const isSplit = askedToSplit || /[%٪]/.test(reply);
  return [...toAscii(reply).matchAll(PRICE)]
    .flatMap((match) => match.slice(1).filter(Boolean).map(Number))
    .some((amount) => !mentioned.includes(amount) && !(isSplit && amount <= largest));
}

module.exports = { inventsPrice };
