// The chat cannot book, so a reply that says it did (or will) is never shown.
const CLAIMS = [
  /(^|[\s،.!])(و)?(تم(ت)?\s+(ال)?(حجز|تأكيد)|حجزتلك|حجزنالك|حجزنا|بحجزلك|رح\s+[أا]حجز|حجزك\s+(مؤكد|تأكد))/,
  /^\s*(تمام|أكيد|ماشي|تم)[،,!]?\s+حجز\s/,
  /\b(i('ve| have)? booked|i('ll| will) book|(booking|reservation) (is |has been )?confirmed)\b/i,
];
// The assistant saying it sent or secured something itself
const DONE_BY_IT = [
  /(^|[\s،.!])(و)?(بعتت|بعتنا|أرسلت|ارسلت|أرسلنا|ارسلنا)\s+(طلب|الطلب)/,
  /(^|[\s،.!])(و)?(حجزت\s+(لك|إلك|الك|ليك)|صار(ت)?\s+محجوز(ة)?\s+(لك|إلك|الك))/,
  /\b(i('ve| have)? sent (your|the|a) (booking )?request|is (now )?booked for you)\b/i,
];
// True only if the user really has a request on file
const SENT = [
  /(^|[\s،.!])(و)?(انبعت\s+(طلب|الطلب)|تم\s+(إرسال|ارسال)\s+(طلب|الطلب|الحجز))/,
  /\b(booking )?request (was|has been) sent\b/i,
];
const NEGATION = /(^|\s)(ما|مش|مو|لا|لسا|لما|إذا|اذا)\s*$/;

function claimsBooking(reply, hasRequest = false) {
  return [...CLAIMS, ...DONE_BY_IT, ...(hasRequest ? [] : SENT)].some((pattern) => {
    const match = pattern.exec(reply);
    return Boolean(match) && !NEGATION.test(reply.slice(0, match.index + (match[1] || "").length));
  });
}

module.exports = { claimsBooking };
