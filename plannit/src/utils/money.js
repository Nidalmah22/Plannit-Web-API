
const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const EASTERN_ARABIC_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

const MONEY_RE = /^\d{1,10}(\.\d{1,2})?$/;
const ZERO_RE = /^0+(\.0+)?$/;

export function normalizeAmountInput(value) {
  let text = String(value ?? "")
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(EASTERN_ARABIC_DIGITS.indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/[٬\s]/g, "");

  if (!text.includes(".") && /^\d+,\d{1,2}$/.test(text)) {
    text = text.replace(",", ".");
  } else {
    text = text.replace(/,/g, "");
  }
  return text;
}

export function validateAmount(rawValue, { allowZero }) {
  const text = normalizeAmountInput(rawValue);
  if (text === "") return { value: null, errorKey: "errAmountRequired" };
  if (!MONEY_RE.test(text)) return { value: null, errorKey: "errAmountFormat" };
  if (!allowZero && ZERO_RE.test(text)) return { value: null, errorKey: "errAmountZero" };
  return { value: text, errorKey: null };
}

export function formatMoney(amount, currency, language) {
  if (amount === null || amount === undefined) return "";
  const value = Number(amount);
  if (!Number.isFinite(value)) return `${amount} ${currency}`;
  try {
    return new Intl.NumberFormat(language === "ar" ? "ar" : "en", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export function formatShortDate(isoDate, language) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", {
    dateStyle: "medium",
  }).format(date);
}
