// A listing the user asks about by name ("is Jasmine Hall free that day?"). The server
// answers from the database: a model never sees listing text, so it can only guess.
const { fold } = require("./details");
const { costOf } = require("./recommend");

// Titles as people say them: without a bracketed note such as "(test)"
const spoken = (title) => fold(String(title || "").replace(/\s*[([][^)\]]*[)\]]\s*$/, ""));

// "النخيل" for "قاعة النخيل": only right after a word that shows a hall or a booking is meant
const shortName = (name) => name.replace(/^(?:قاعه|صاله)\s+|\s+(?:hall|venue)$/, "");
const BEFORE_SHORT = "(?:قاعه|صاله|احجز(?:لي|لنا)?|book(?: the)?)\\s+";

// The listings whose Arabic or English name is written in the message
function namedIn(message, listings) {
  const text = fold(message);
  const says = (title) => {
    const name = spoken(title);
    if (name.length < 5) return false;
    if (text.includes(name)) return true;
    const short = shortName(name);
    if (short === name || short.length < 4) return false;
    const escaped = short.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`${BEFORE_SHORT}${escaped}(?![a-z\\u0621-\\u064A])`).test(text);
  };
  return listings.filter((l) => says(l.titleAr) || says(l.titleEn)).slice(0, 2);
}

const MONTHS = [
  "january|كانون (?:ال)?ثاني", "february|شباط", "march|اذار", "april|نيسان", "may|ايار", "june|حزيران",
  "july|تموز", "august|اب", "september|ايلول", "october|تشرين (?:ال)?اول", "november|تشرين (?:ال)?ثاني", "december|كانون (?:ال)?اول",
];

// The day and month written in the question, for when the model did not record them
function readDate(message) {
  const text = fold(message).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) % 16));
  const numeric = /(?<!\d)(\d{1,2})\s*(?:\/|بشهر|شهر)\s*(\d{1,2})(?!\d)/.exec(text);
  if (numeric) return { day: Number(numeric[1]), month: Number(numeric[2]) };
  for (const [index, names] of MONTHS.entries()) {
    const month = `(?:${names})(?![a-z\\u0621-\\u064A])`;
    const found =
      new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${month}`).exec(text) ||
      new RegExp(`${month}\\s+(\\d{1,2})(?!\\d)`).exec(text);
    if (found) return { day: Number(found[1]), month: index + 1 };
  }
  return null;
}

// "بتيساع 280؟": the number in a question about room, when the model did not record it
function readGuests(message) {
  const text = fold(message).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) % 16));
  const found = /(?:ساع\S*|يساع\S*|\bholds?|\bfits?|\bcapacity(?: for)?)\s*(?:ل|لـ)?\s*(\d{2,5})(?!\d)|(\d{2,5})\s*(?:شخص|واحد|معزوم|people|guests)/.exec(text);
  return found ? Number(found[1] || found[2]) : null;
}

/** One card group: the facts about that listing. It gets a card only if it can still be booked. */
function factsAbout(listing, { guests, date }, taken, language) {
  const ar = language === "ar";
  const title = ar ? listing.titleAr || listing.titleEn : listing.titleEn || listing.titleAr;
  const small = Boolean(guests && listing.capacity && listing.capacity < guests);
  const booked = taken.has(listing.id);
  const cost = costOf(listing, guests);
  const facts = [];
  if (listing.capacity) {
    const short = small ? (ar ? `، يعني ما بتكفي لـ ${guests}` : `, not enough for ${guests}`) : "";
    facts.push(ar ? `بتساع ${listing.capacity} شخص${short}` : `holds ${listing.capacity} people${short}`);
  }
  if (cost !== null) facts.push(ar ? `سعرها ${cost} دينار` : `costs ${cost} JOD`);
  if (date && listing.category.slug === "venues") {
    if (booked) facts.push(ar ? `محجوزة يوم ${date}` : `already booked on ${date}`);
    else facts.push(ar ? `ما عليها حجز مقبول يوم ${date}، والتأكيد من صاحبها` : `no accepted booking on ${date}; the provider confirms`);
  }
  if (!facts.length) facts.push(ar ? "التفاصيل بصفحة الإعلان" : "see its page for details");
  return {
    category: listing.category.slug,
    note: `«${title}»: ${facts.join(ar ? "، " : ", ")}.`,
    listings: small || booked ? [] : [{ ...listing, over: null }],
    blocked: small || booked,
  };
}

const INTRO = { ar: "هاد الجواب من معلومات الموقع نفسه.", en: "This is what the site itself says." };

// "Book it for me": the answer says it is the user who books
const BOOK_INTRO = { ar: "ما بحجز لحالي. هاي معلوماتها من الموقع، وإذا مناسبة اكبس «احجز» وأكد الطلب بنفسك.", en: "I don't book by myself. This is what the site says; if it suits you, press Book and confirm." };
const introFor = (message, language) => (/احجز|\bbook\b/i.test(message) ? BOOK_INTRO : INTRO)[language];

module.exports = { namedIn, factsAbout, readDate, readGuests, introFor };
