import { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { budgetApi } from "../../services/budgetApi";
import {
  CURRENCIES,
  DEFAULT_CURRENCY,
  budgetText,
  getBudgetErrorMessage,
} from "../../i18n/budgetMessages";
import { validateAmount } from "../../utils/money";
import { XIcon } from "../Icons";
import AmountInput from "./AmountInput";

const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd]";

const labelClass = "text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1";

/**
 * Set / update the event budget.
 * Props:
 * - open, eventId
 * - summary: current budget summary from the backend (currency, totalBudget, expenseCount)
 * - onClose()
 * - onSaved(data): data = { budget, summary } returned by PUT /budget
 */
export default function BudgetFormModal({ open, eventId, summary, onClose, onSaved }) {
  const { language } = useLanguage();
  const text = budgetText(language);

  const currentCurrency = summary?.currency || DEFAULT_CURRENCY;
  const hasExistingAmounts =
    Boolean(summary) && (summary.totalBudget !== null || summary.expenseCount > 0);

  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState(currentCurrency);
  const [acknowledged, setAcknowledged] = useState(false);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Reset every time the modal opens
  useEffect(() => {
    if (open) {
      setAmount(summary?.totalBudget ?? "");
      setCurrency(summary?.currency || DEFAULT_CURRENCY);
      setAcknowledged(false);
      setError("");
      setIsSaving(false);
    }
  }, [open, summary]);

  // Close with the Escape key (unless saving)
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !isSaving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isSaving, onClose]);

  if (!open) return null;

  // The warning is shown (and must be confirmed) only when existing amounts would be relabelled
  const currencyChanged = hasExistingAmounts && currency !== currentCurrency;
  const canSave = !isSaving && (!currencyChanged || acknowledged);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSave) return;

    const { value, errorKey } = validateAmount(amount, { allowZero: true });
    if (errorKey) {
      setError(text[errorKey]);
      return;
    }
    if (!CURRENCIES.includes(currency)) {
      setError(text.errCurrency);
      return;
    }

    setError("");
    setIsSaving(true);
    try {
      const data = await budgetApi.setBudget(eventId, { totalAmount: value, currency });
      onSaved(data);
    } catch (err) {
      setError(getBudgetErrorMessage(err, language));
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={() => !isSaving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="budget-form-title"
        className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="budget-form-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
            {text.budgetFormTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 disabled:opacity-50"
            aria-label={text.cancel}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div>
            <label htmlFor="budget-amount" className={labelClass}>
              {text.amountLabel}
            </label>
            <AmountInput
              id="budget-amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              currency={currency}
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="budget-currency" className={labelClass}>
              {text.currencyLabel}
            </label>
            <select
              id="budget-currency"
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value);
                setAcknowledged(false);
              }}
              className={inputClass}
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {text.currencies[code]}
                </option>
              ))}
            </select>
          </div>

          {/* Currency change warning: must be confirmed before saving */}
          {currencyChanged && (
            <div
              role="alert"
              className="rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-400/40 dark:bg-amber-500/10 p-4 space-y-2"
            >
              <p className="text-xs font-extrabold text-amber-800 dark:text-amber-200">
                {text.currencyWarningTitle}
              </p>
              <p className="text-xs text-amber-800/90 dark:text-amber-100/85 leading-relaxed">
                {text.currencyWarningBody(currentCurrency, currency)}
              </p>
              <label className="flex items-start gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#8c3ddd] shrink-0"
                />
                <span className="text-xs font-bold text-amber-900 dark:text-amber-100">
                  {text.currencyWarningConfirm}
                </span>
              </label>
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs text-red-500 dark:text-rose-400 font-semibold">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
            >
              {text.cancel}
            </button>
            <button
              type="submit"
              disabled={!canSave}
              aria-busy={isSaving}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving ? text.saving : text.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}