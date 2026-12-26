// Removes contact details from text before it leaves our server for an AI provider.
// Only phone numbers and emails can be detected reliably; names typed in chat cannot.
const toAsciiDigits = (text) =>
  text.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) % 16));

const SEP = String.raw`[\s\-.()]{0,2}`;
const digits = (n) => `(?:${SEP}\\d){${n}}`;

const PHONE = new RegExp(
  "(?<!\\d)(?:" +
    // Jordanian mobile: 07X, +962 7X, 00962 7X
    `(?:(?:\\+|00)?962${SEP}|0)7${SEP}[789]${digits(7)}` +
    // Jordanian landline: 02, 03, 05, 06 (also with the country code)
    `|(?:(?:\\+|00)962${SEP}|0)[2356]${digits(7)}` +
    // Any other number written in international form
    `|\\+\\d${digits("7,13")}` +
    ")(?!\\d)",
  "g"
);
const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}/g;

function redact(text) {
  const withoutEmails = text.replace(EMAIL, "[بريد محذوف]");
  // Matching runs on a copy with ASCII digits; it has the same length, so positions line up
  const matches = [...toAsciiDigits(withoutEmails).matchAll(PHONE)];
  let result = withoutEmails;
  for (const match of matches.reverse()) {
    result = `${result.slice(0, match.index)}[رقم محذوف]${result.slice(match.index + match[0].length)}`;
  }
  return result;
}

module.exports = { redact };
