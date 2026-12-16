
import { useCallback, useEffect, useRef, useState } from "react";
import { useAppData } from "../../context/AppDataContext";
import { useLanguage } from "../../context/LanguageContext";
import { budgetApi } from "../../services/budgetApi";
import {
  DEFAULT_CURRENCY,
  EXPENSE_CATEGORIES,
  budgetText,
  getBudgetErrorMessage,
} from "../../i18n/budgetMessages";
import { formatMoney, formatShortDate } from "../../utils/money";
import BudgetFormModal from "./BudgetFormModal";
import ExpenseFormModal from "./ExpenseFormModal";
import ConfirmDialog from "./ConfirmDialog";
import { CheckIcon, PlusIcon, TrashIcon, XIcon } from "../Icons";

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl shadow-sm";

const pillClass = (active) =>
  `px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
    active
      ? "bg-[#8c3ddd] text-white shadow-cosmic"
      : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
  }`;

export default function BudgetTab({ eventId, onSummaryChange }) {
  const { language } = useLanguage();
  const { pushToast } = useAppData();
  const text = budgetText(language);

  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState(null);
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [paidFilter, setPaidFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const [budgetOpen, setBudgetOpen] = useState(false);
  const [expenseModal, setExpenseModal] = useState({ open: false, expense: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [busyIds, setBusyIds] = useState(() => new Set());

  const onSummaryChangeRef = useRef(onSummaryChange);
  useEffect(() => {
    onSummaryChangeRef.current = onSummaryChange;
  }, [onSummaryChange]);

  const applySummary = useCallback((nextSummary) => {
    if (!nextSummary) return;
    setSummary(nextSummary);
    if (onSummaryChangeRef.current) onSummaryChangeRef.current(nextSummary);
  }, []);

  const matchesFilters = (expense) => {
    if (paidFilter === "paid" && !expense.isPaid) return false;
    if (paidFilter === "unpaid" && expense.isPaid) return false;
    if (categoryFilter !== "all" && expense.category !== categoryFilter) return false;
    return true;
  };

  useEffect(() => {
    let cancelled = false;
    setStatus((prev) => (prev === "ready" ? "ready" : "loading"));
    setLoadError("");

    budgetApi
      .listExpenses(eventId, {
        isPaid: paidFilter === "all" ? undefined : paidFilter === "paid",
        category: categoryFilter === "all" ? undefined : categoryFilter,
      })
      .then((data) => {
        if (cancelled) return;
        setExpenses(data.expenses || []);
        applySummary(data.summary);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(getBudgetErrorMessage(err, language));
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
    // language is left out on purpose: switching language should not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, paidFilter, categoryFilter, reloadKey, applySummary]);

  const setBusy = (id, busy) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  const replaceExpense = (updated) =>
    setExpenses((prev) =>
      matchesFilters(updated)
        ? prev.map((item) => (item.id === updated.id ? updated : item))
        : prev.filter((item) => item.id !== updated.id)
    );

  const handleBudgetSaved = (data) => {
    applySummary(data.summary);
    setBudgetOpen(false);
    setActionError("");
    pushToast(text.toastBudgetSaved, "success");
  };

  const handleExpenseSaved = (data, mode) => {
    applySummary(data.summary);
    if (mode === "create") {
      if (matchesFilters(data.expense)) setExpenses((prev) => [data.expense, ...prev]);
      pushToast(text.toastExpenseAdded, "success");
    } else {
      replaceExpense(data.expense);
      pushToast(text.toastExpenseUpdated, "success");
    }
    setExpenseModal({ open: false, expense: null });
    setActionError("");
  };

  const handleTogglePaid = async (expense) => {
    if (busyIds.has(expense.id)) return;
    setBusy(expense.id, true);
    setActionError("");
    try {
      const data = await budgetApi.updateExpense(eventId, expense.id, { isPaid: !expense.isPaid });
      applySummary(data.summary);
      replaceExpense(data.expense);
      pushToast(data.expense.isPaid ? text.toastMarkedPaid : text.toastMarkedUnpaid, "success");
    } catch (err) {
      setActionError(getBudgetErrorMessage(err, language));
    } finally {
      setBusy(expense.id, false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      const data = await budgetApi.deleteExpense(eventId, deleteTarget.id);
      applySummary(data.summary);
      setExpenses((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setActionError("");
      pushToast(text.toastExpenseDeleted, "success");
    } catch (err) {
      setDeleteError(getBudgetErrorMessage(err, language));
    } finally {
      setIsDeleting(false);
    }
  };

  if (status === "loading") {
    return (
      <div role="status" aria-label={text.loading} className="space-y-4">
        <div className={`h-40 ${cardClass} animate-pulse`} />
        <div className={`h-20 ${cardClass} animate-pulse`} />
        <div className={`h-20 ${cardClass} animate-pulse`} />
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="bg-white dark:bg-[#150c2e]/90 border border-red-100 dark:border-rose-500/30 rounded-3xl p-8 text-center max-w-lg mx-auto my-6">
        <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400 mb-4">
          {loadError}
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
        >
          {text.retry}
        </button>
      </div>
    );
  }

  const currency = summary?.currency || DEFAULT_CURRENCY;
  const money = (amount) => formatMoney(amount, currency, language);
  const hasBudget = summary && summary.totalBudget !== null;
  const isOver = Boolean(summary?.isOverBudget);
  const percent = summary?.percentUsed;
  const barWidth = hasBudget ? (isOver ? 100 : Math.min(100, Math.max(0, percent ?? 0))) : 0;
  const isFiltered = paidFilter !== "all" || categoryFilter !== "all";
  const remainingAbs =
    hasBudget && isOver && summary.remaining ? summary.remaining.replace(/^-/, "") : null;

  return (
    <div className="space-y-5">
      {actionError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 p-3.5 rounded-2xl border border-red-200 bg-red-50 dark:border-rose-500/30 dark:bg-rose-500/10"
        >
          <p className="text-xs font-semibold text-red-600 dark:text-rose-300">{actionError}</p>
          <button
            type="button"
            onClick={() => setActionError("")}
            className="p-0.5 text-red-400 hover:text-red-600"
            aria-label={text.cancel}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      <section className={`${cardClass} p-5 sm:p-6 space-y-4`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-gray-500 dark:text-purple-200/75">{text.totalBudget}</p>
            {hasBudget ? (
              <p className="text-2xl font-extrabold text-gray-900 dark:text-white mt-0.5">
                {money(summary.totalBudget)}
              </p>
            ) : (
              <>
                <p className="text-lg font-bold italic text-gray-400 dark:text-purple-300/60 mt-0.5">
                  {text.notSet}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-purple-200/70 mt-1">{text.noBudgetHint}</p>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => setBudgetOpen(true)}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic hover:opacity-95 transition"
          >
            {hasBudget ? text.editBudget : text.setBudget}
          </button>
        </div>

        {hasBudget && (
          <div className="space-y-1.5">
            <div
              className="h-2.5 w-full rounded-full bg-gray-100 dark:bg-purple-500/15 overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(barWidth)}
            >
              <div
                className={`h-full rounded-full transition-all ${
                  isOver ? "bg-red-500" : "bg-gradient-to-r from-[#6036de] to-[#c026d3]"
                }`}
                style={{ width: `${barWidth}%` }}
              />
            </div>
            {percent !== null && percent !== undefined && (
              <p className={`text-[11px] font-bold ${isOver ? "text-red-500 dark:text-rose-400" : "text-gray-500 dark:text-purple-200/75"}`}>
                {text.budgetUsed(percent)}
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl bg-gray-50 dark:bg-[#1e1240] p-3">
            <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{text.spent}</p>
            <p className="text-sm font-extrabold text-gray-900 dark:text-white mt-0.5 break-words">
              {money(summary?.totalExpenses ?? "0")}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 dark:bg-[#1e1240] p-3">
            <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">
              {isOver ? text.overBy : text.remaining}
            </p>
            <p
              className={`text-sm font-extrabold mt-0.5 break-words ${
                isOver ? "text-red-500 dark:text-rose-400" : "text-gray-900 dark:text-white"
              }`}
            >
              {hasBudget ? money(isOver ? remainingAbs : summary.remaining) : "—"}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 dark:bg-[#1e1240] p-3">
            <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{text.paid}</p>
            <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-300 mt-0.5 break-words">
              {money(summary?.totalPaid ?? "0")}
            </p>
          </div>
          <div className="rounded-xl bg-gray-50 dark:bg-[#1e1240] p-3">
            <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{text.unpaid}</p>
            <p className="text-sm font-extrabold text-amber-600 dark:text-amber-300 mt-0.5 break-words">
              {money(summary?.totalUnpaid ?? "0")}
            </p>
          </div>
        </div>

        {isOver && (
          <p className="text-xs font-semibold text-red-600 dark:text-rose-300 bg-red-50 dark:bg-rose-500/10 rounded-xl p-3">
            {text.overBudgetWarning}
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white">{text.expensesTitle}</h3>
          <p className="text-[11px] text-gray-500 dark:text-purple-200/70">
            {text.expenseCount(summary?.expenseCount ?? 0)}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setExpenseModal({ open: true, expense: null })}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic hover:opacity-95 transition"
        >
          <PlusIcon className="w-4 h-4" />
          {text.addExpense}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", label: text.filterAll },
          { id: "paid", label: text.filterPaid },
          { id: "unpaid", label: text.filterUnpaid },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPaidFilter(item.id)}
            className={pillClass(paidFilter === item.id)}
            aria-pressed={paidFilter === item.id}
          >
            {item.label}
          </button>
        ))}
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label={text.categoryLabel}
          className="px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200 outline-none focus:ring-2 focus:ring-[#8c3ddd]"
        >
          <option value="all">{text.allCategories}</option>
          {EXPENSE_CATEGORIES.map((code) => (
            <option key={code} value={code}>
              {text.categories[code]}
            </option>
          ))}
        </select>
      </div>

      {expenses.length === 0 ? (
        <div className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center">
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white mb-1.5">
            {isFiltered ? text.emptyFilteredTitle : text.emptyTitle}
          </h3>
          <p className="text-xs text-gray-500 dark:text-purple-200/75 mb-5 leading-relaxed">
            {isFiltered ? text.emptyFilteredDesc : text.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => setExpenseModal({ open: true, expense: null })}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            {text.addExpense}
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {expenses.map((expense) => {
            const busy = busyIds.has(expense.id);
            const added = formatShortDate(expense.createdAt, language);
            return (
              <li key={expense.id} className={`${cardClass} p-4 flex flex-col sm:flex-row sm:items-center gap-3`}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-extrabold text-gray-900 dark:text-white break-words">
                      {expense.title}
                    </p>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-[#8c3ddd] dark:bg-purple-500/20 dark:text-fuchsia-200">
                      {text.categories[expense.category] || expense.category}
                    </span>
                  </div>
                  {added && (
                    <p className="text-[11px] text-gray-400 dark:text-purple-300/60 mt-1">{text.addedOn(added)}</p>
                  )}
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5">
                  <p className="text-sm font-extrabold text-gray-900 dark:text-white whitespace-nowrap">
                    {money(expense.amount)}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleTogglePaid(expense)}
                    disabled={busy}
                    aria-pressed={expense.isPaid}
                    title={expense.isPaid ? text.markUnpaid : text.markPaid}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold transition disabled:opacity-50 ${
                      expense.isPaid
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                    }`}
                  >
                    {expense.isPaid && <CheckIcon className="w-3.5 h-3.5" />}
                    {expense.isPaid ? text.paid : text.unpaid}
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpenseModal({ open: true, expense })}
                    disabled={busy}
                    className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-purple-500/30 text-[11px] font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
                  >
                    {text.edit}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError("");
                      setDeleteTarget(expense);
                    }}
                    disabled={busy}
                    aria-label={text.delete}
                    title={text.delete}
                    className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 disabled:opacity-50"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <BudgetFormModal
        open={budgetOpen}
        eventId={eventId}
        summary={summary}
        onClose={() => setBudgetOpen(false)}
        onSaved={handleBudgetSaved}
      />

      <ExpenseFormModal
        open={expenseModal.open}
        eventId={eventId}
        expense={expenseModal.expense}
        currency={currency}
        onClose={() => setExpenseModal({ open: false, expense: null })}
        onSaved={handleExpenseSaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={text.deleteTitle}
        description={deleteTarget ? text.deleteDesc(deleteTarget.title) : ""}
        confirmLabel={text.deleteConfirm}
        cancelLabel={text.cancel}
        busyLabel={text.deleting}
        isBusy={isDeleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
