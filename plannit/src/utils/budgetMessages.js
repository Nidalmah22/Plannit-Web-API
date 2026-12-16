
// src/utils/money.js
// Money helpers for the Budget tab.
// Amounts travel as strings ("4350.50"), exactly as the backend sends and expects them.
// The frontend never adds up money itself: all totals come from the backend summary.

const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const EASTERN_ARABIC_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

// Same rule as the backend (validators/budget.validators.js): max 9999999999.99
const MONEY_RE = /^\d{1,10}(\.\d{1,2})?$/;
const ZERO_RE = /^0+(\.0+)?$/;

/**
 * Turns what the user typed into a plain decimal string:
 * - Arabic-Indic (٠-٩) and Eastern Arabic (۰-۹) digits -> 0-9
 * - Arabic decimal separator "٫" -> "."
 * - Arabic thousands separator "٬", spaces -> removed
 * - a single comma followed by 1-2 digits is treated as a decimal point ("12,5" -> "12.5");
 *   other commas are treated as thousands separators ("1,500" -> "1500")
 */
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

/**
 * Validates an amount with the backend rules.
 * @returns {{ value: string|null, errorKey: string|null }}
 *   value is the normalized string to send; errorKey is a key in budgetMessages.
 */
export function validateAmount(rawValue, { allowZero }) {
  const text = normalizeAmountInput(rawValue);
  if (text === "") return { value: null, errorKey: "errAmountRequired" };
  if (!MONEY_RE.test(text)) return { value: null, errorKey: "errAmountFormat" };
  if (!allowZero && ZERO_RE.test(text)) return { value: null, errorKey: "errAmountZero" };
  return { value: text, errorKey: null };
}

/**
 * Formats a backend amount string for display, e.g. "JOD 4,350.50".
 * Display only: never used for calculations.
 */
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

// Short local date for "Added on ..." (createdAt is a real timestamp, so local time is correct)
export function formatShortDate(isoDate, language) {
  if (!isoDate) return "";
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", { dateStyle: "medium" }).format(date);
}
