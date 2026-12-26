// The chat cannot book, so a reply that says it did (or will) is never shown.
// The assistant saying it books, booked or sent something itself: never true
const BY_IT = [
  /(^|[\s،.!])(و)?(حجزتلك|حجزنالك|حجزنا|بحجزلك|رح\s+[أا]حجز)/,
  /(^|[\s،.!])(و)?(بعتت|بعتنا|أرسلت|ارسلت|أرسلنا|ارسلنا)\s+(طلب|الطلب)/,
  /(^|[\s،.!])(و)?(حجزت\s+(لك|إلك|الك|ليك)|صار(ت)?\s+محجوز(ة)?\s+(لك|إلك|الك))/,
  /^\s*(تمام|أكيد|ماشي|تم)[،,!]?\s+حجز\s/,
  /\b(i('ve| have)? booked|i('ll| will) book|i('ve| have)? sent (your|the|a) (booking )?request|is (now )?booked for you)\b/i,
];
// Putting a named hall "into the plan" for the user: the assistant can do no such thing
BY_IT.push(
  /(^|[\s،.!])(و)?((رح|راح)\s+[أا]?(ضيف|ضفلك|ثبت|سجل)(لك)?|(ضفت|ثبتت|سجلت)(لك)?)\s+(ال)?(قاع[ةه]|صال[ةه])/,
  /\bi('ll| will|'ve| have)? add(ed)? [^.!?]*\bhall\b[^.!?]*\bplan\b/i
);
// Said of a booking: true only when the provider has accepted one
const CONFIRMED = [
  /(^|[\s،.!])(و)?(تم(ت)?\s+(ال)?(حجز|تأكيد)|حجزك\s+(مؤكد|تأكد))/,
  /\b(booking|reservation) (is |has been )?confirmed\b/i,
];
// Said of a request: true only when the user has one on file
const SENT = [
  /(^|[\s،.!])(و)?(انبعت\s+(طلب|الطلب)|تم\s+(إرسال|ارسال)\s+(طلب|الطلب|الحجز))/,
  /\b(booking )?request (was|has been) sent\b/i,
];
// "not", "not yet", "if", "when", "after": the thing has not been claimed
const NEGATION = /(^|\s)(ما|مش|مو|لا|لسا|لما|إذا|اذا|بعد ما|بعدما|once|after|when|if)\s*$/i;

// "You sent a request" is about the user; the Arabic verb alone reads either way
const YOU = /(^|\s)(و)?(إنت|انت|إنتي|انتي|حضرتك|إنك|انك|شكلك)\s*$/;
// Said of what happens later: "once the provider accepts, it is booked"
const LATER = /(لما|بعد ما|بعدما|بمجرد ما|\bonce\b|\bafter\b)[^.!؟?]*$/i;

/** @param {{status: string}[]} bookings the user's own booking requests */
function claimsBooking(reply, bookings = []) {
  const accepted = bookings.some((b) => b.status === "ACCEPTED");
  const patterns = [...BY_IT, ...(accepted ? [] : CONFIRMED), ...(bookings.length ? [] : SENT)];
  return patterns.some((pattern) => {
    const match = pattern.exec(reply);
    if (!match) return false;
    const before = reply.slice(0, match.index + (match[1] || "").length);
    if (bookings.length && YOU.test(before)) return false;
    if (CONFIRMED.includes(pattern) && LATER.test(before)) return false;
    return !NEGATION.test(before);
  });
}

module.exports = { claimsBooking };
