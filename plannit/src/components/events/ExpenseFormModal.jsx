import { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { budgetApi } from "../../services/budgetApi";
import {
  EXPENSE_CATEGORIES,
  budgetText,
  getBudgetErrorMessage,
} from "../../i18n/budgetMessages";
import { normalizeAmountInput, validateAmount } from "../../utils/money";
import { XIcon } from "../Icons";
import AmountInput from "./AmountInput";

const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd]";

const labelClass = "text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1";

// Canonical form of a validated amount string, so "250", "250.0" and "250.00"
// (and "0250") compare as equal. String-based: no floating-point conversion.
function canonicalAmount(value) {
  const text = normalizeAmountInput(value);
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return text;
  const integerPart = match[1].replace(/^0+(?=\d)/, "");
  const fractionPart = (match[2] || "").padEnd(2, "0");
  return `${integerPart}.${fractionPart}`;
}

function formFromExpense(expense) {
  return {
    title: expense?.title || "",
    amount: expense?.amount || "",
    category: expense?.category || "OTHER",
    isPaid: Boolean(expense?.isPaid),
  };
}

/**
 * Add / edit an expense.
 * Props:
 * - open, eventId
 * - expense: existing expense to edit, or null to add a new one
 * - currency: the event's budget currency (shown next to the amount)
 * - onClose()
 * - onSaved(data, mode): data = { expense, summary }, mode = "create" | "update"
 */
export default function ExpenseFormModal({ open, eventId, expense = null, currency, onClose, onSaved }) {
  const { language } = useLanguage();
  const text = budgetText(language);
  const isEdit = Boolean(expense);

  const [form, setForm] = useState(() => formFromExpense(expense));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Reset every time the modal opens
  useEffect(() => {
    if (open) {
      setForm(formFromExpense(expense));
      setError("");
      setIsSaving(false);
    }
  }, [open, expense]);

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

  const update = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: field === "isPaid" ? e.target.checked : e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    // Same rules as the backend (validators/expenses.validators.js)
    const title = form.title.trim();
    if (title.length < 1 || title.length > 120) {
      setError(text.errTitle);
      return;
    }
    const { value: amount, errorKey } = validateAmount(form.amount, { allowZero: false });
    if (errorKey) {
      setError(text[errorKey]);
      return;
    }
    if (!EXPENSE_CATEGORIES.includes(form.category)) {
      setError(text.errCategory);
      return;
    }

    const full = { title, amount, category: form.category, isPaid: form.isPaid };

    // When editing, send only the fields that changed
    let payload = full;
    if (isEdit) {
      payload = {};
      if (title !== expense.title) payload.title = title;
      if (canonicalAmount(amount) !== canonicalAmount(expense.amount)) payload.amount = amount;
      if (form.category !== expense.category) payload.category = form.category;
      if (form.isPaid !== Boolean(expense.isPaid)) payload.isPaid = form.isPaid;

      if (Object.keys(payload).length === 0) {
        onClose(); // nothing changed
        return;
      }
    }

    setError("");
    setIsSaving(true);
    try {
      const data = isEdit
        ? await budgetApi.updateExpense(eventId, expense.id, payload)
        : await budgetApi.createExpense(eventId, payload);
      onSaved(data, isEdit ? "update" : "create");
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
        aria-labelledby="expense-form-title"
        className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="expense-form-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
            {isEdit ? text.expenseFormEditTitle : text.expenseFormAddTitle}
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
            <label htmlFor="expense-title" className={labelClass}>
              {text.titleLabel}
            </label>
            <input
              id="expense-title"
              type="text"
              maxLength={120}
              value={form.title}
              onChange={update("title")}
              placeholder={text.titlePlace}
              className={inputClass}
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="expense-amount" className={labelClass}>
              {text.expenseAmountLabel}
            </label>
            <AmountInput
              id="expense-amount"
              value={form.amount}
              onChange={update("amount")}
              currency={currency}
            />
          </div>

          <div>
            <label htmlFor="expense-category" className={labelClass}>
              {text.categoryLabel}
            </label>
            <select
              id="expense-category"
              value={form.category}
              onChange={update("category")}
              className={inputClass}
            >
              {EXPENSE_CATEGORIES.map((code) => (
                <option key={code} value={code}>
                  {text.categories[code]}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.isPaid}
              onChange={update("isPaid")}
              className="w-4 h-4 accent-[#8c3ddd]"
            />
            <span className="text-xs font-bold text-gray-700 dark:text-purple-200">{text.paidLabel}</span>
          </label>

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
              disabled={isSaving}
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