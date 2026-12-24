// Small repairs to a model's wording before the user sees it.

// "نيرة" is street speech for a dinar that users type; the assistant should answer "دينار"
const DINAR = /(?:نيرات|نيرة|نيره|نايرا)(?![\u0621-\u064A])/g;
const DINAR_EN = /\bnairas?\b/gi;
// Gulf "you want", which one model uses although the prompt forbids it
const WANT = /(?<![\u0621-\u064A])تبي(ه)?(?![\u0621-\u064A])/g;
// "شوف تحت" followed by talk of halls, up to the end of the sentence
const POINTER = /(شوف(?:ي|وا)? تحت)[^.!؟?\n]*قاع[^.!؟?\n]*/g;

/** @param {string[]} services the services this message gets cards for */
function tidyReply(reply, services = []) {
  const text = reply
    .replace(DINAR, "دينار")
    .replace(DINAR_EN, "dinar")
    .replace(WANT, (_, it) => (it ? "بدك ياه" : "بدك"));
  return services.length && !services.includes("venues") ? text.replace(POINTER, "$1") : text;
}

module.exports = { tidyReply };
