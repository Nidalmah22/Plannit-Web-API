// The chat cannot book, so a reply that says it did (or will) is never shown.
const CLAIMS = [
  /(^|[\s،.!])(و)?(تم(ت)?\s+(ال)?(حجز|تأكيد)|حجزتلك|حجزنالك|حجزنا|بحجزلك|رح\s+[أا]حجز|حجزك\s+(مؤكد|تأكد))/,
  /^\s*(تمام|أكيد|ماشي|تم)[،,!]?\s+حجز\s/,
  /\b(i('ve| have)? booked|i('ll| will) book|(booking|reservation) (is |has been )?confirmed)\b/i,
];
const NEGATION = /(^|\s)(ما|مش|مو|لا|لسا|لما|إذا|اذا)\s*$/;

function claimsBooking(reply) {
  return CLAIMS.some((pattern) => {
    const match = pattern.exec(reply);
    return Boolean(match) && !NEGATION.test(reply.slice(0, match.index + (match[1] || "").length));
  });
}

module.exports = { claimsBooking };
