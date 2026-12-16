import { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { dashboardApi } from "../../services/dashboardApi";
import { dashboardText, dueLabel, getDashboardErrorMessage } from "../../i18n/dashboardMessages";
import { formatMoney, formatShortDate } from "../../utils/money";

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl shadow-sm";

const sectionTitleClass = "text-sm font-extrabold text-gray-900 dark:text-white";

const priorityDotClass = {
  HIGH: "bg-red-500",
  MEDIUM: "bg-amber-500",
  LOW: "bg-gray-300 dark:bg-purple-400/50",
};

const clampPercent = (value) => Math.min(100, Math.max(0, Number(value) || 0));

/**
 * Extra sections of the Event Details "Overview" tab, loaded from
 * GET /api/events/:eventId/overview every time the tab is opened.
 * Props:
 * - eventId
 * - onOpenTab(tab): switch to "budget" | "tasks" | "guests"
 */
export default function OverviewDetails({ eventId, onOpenTab }) {
  const { language } = useLanguage();
  const text = dashboardText(language);

  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError("");

    dashboardApi
      .getEventOverview(eventId)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getDashboardErrorMessage(err, language));
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
    // language is left out on purpose: switching language should not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, reloadKey]);

  if (status === "loading") {
    return (
      <div role="status" aria-label={text.loading} className="space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className={`h-24 ${cardClass} animate-pulse`} />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className={`h-32 ${cardClass} animate-pulse`} />
          <div className={`h-32 ${cardClass} animate-pulse`} />
        </div>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="bg-white dark:bg-[#150c2e]/90 border border-red-100 dark:border-rose-500/30 rounded-2xl p-5 text-center">
        <p role="alert" className="text-xs font-semibold text-red-500 dark:text-rose-400 mb-3">
          {error}
        </p>
        <button
          type="button"
          onClick={() => setReloadKey((k) => k + 1)}
          className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
        >
          {text.retry}
        </button>
      </div>
    );
  }

  const { budget, tasks, guests, upcomingTasks = [], recentExpenses = [], daysUntil } = data;
  const money = (amount) => formatMoney(amount, budget.currency, language);
  const taskPercent = tasks.total > 0 ? Math.round((tasks.completed / tasks.total) * 100) : 0;
  const hasBudget = budget.totalBudget !== null;

  // Countdown tile
  let countdownValue = "—";
  let countdownSub = text.overviewNoDate;
  if (daysUntil !== null && daysUntil !== undefined) {
    if (daysUntil > 0) {
      countdownValue = daysUntil;
      countdownSub = daysUntil === 1 ? text.countdownTomorrow : text.daysUnit(daysUntil);
    } else if (daysUntil === 0) {
      countdownValue = "0";
      countdownSub = text.countdownToday;
    } else {
      countdownValue = Math.abs(daysUntil);
      countdownSub = text.overviewPast(Math.abs(daysUntil));
    }
  }

  return (
    <div className="space-y-4">
      {/* Progress tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className={`${cardClass} p-4`}>
          <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{text.overviewCountdown}</p>
          <p className="text-2xl font-extrabold tabular-nums text-[#8c3ddd] dark:text-fuchsia-300 mt-0.5">
            {countdownValue}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-purple-200/70">{countdownSub}</p>
        </div>

        <button
          type="button"
          onClick={() => onOpenTab?.("tasks")}
          className={`${cardClass} p-4 text-start hover:shadow-md transition`}
        >
          <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{text.statTasksDone}</p>
          <p className="text-2xl font-extrabold tabular-nums text-gray-900 dark:text-white mt-0.5">
            <span dir="ltr">
              {tasks.completed}/{tasks.total}
            </span>
          </p>
          <div className="h-1.5 w-full rounded-full bg-gray-100 dark:bg-purple-500/15 overflow-hidden mt-1.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#6036de] to-[#c026d3]"
              style={{ width: `${taskPercent}%` }}
            />
          </div>
          {tasks.overdue > 0 && (
            <p className="text-[10px] font-bold text-red-500 dark:text-rose-400 mt-1">
              {text.statOverdue}: {tasks.overdue}
            </p>
          )}
        </button>

        <button
          type="button"
          onClick={() => onOpenTab?.("guests")}
          className={`${cardClass} p-4 text-start hover:shadow-md transition`}
        >
          <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{text.statExpected}</p>
          <p className="text-2xl font-extrabold tabular-nums text-gray-900 dark:text-white mt-0.5">
            {guests.expectedAttendees}
          </p>
          <p className="text-[11px] text-gray-500 dark:text-purple-200/70">
            {guests.total > 0 ? text.responseRate(guests.responseRate) : text.noGuests}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onOpenTab?.("budget")}
          className={`${cardClass} p-4 text-start hover:shadow-md transition`}
        >
          <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{text.budgetSpent}</p>
          <p className="text-base font-extrabold text-gray-900 dark:text-white mt-1 break-words">
            {money(budget.totalExpenses)}
          </p>
          {hasBudget ? (
            <>
              <div className="h-1.5 w-full rounded-full bg-gray-100 dark:bg-purple-500/15 overflow-hidden mt-1.5">
                <div
                  className={`h-full rounded-full ${
                    budget.isOverBudget ? "bg-red-500" : "bg-gradient-to-r from-[#6036de] to-[#c026d3]"
                  }`}
                  style={{ width: `${budget.isOverBudget ? 100 : clampPercent(budget.percentUsed)}%` }}
                />
              </div>
              <p
                className={`text-[10px] font-bold mt-1 ${
                  budget.isOverBudget ? "text-red-500 dark:text-rose-400" : "text-gray-500 dark:text-purple-200/70"
                }`}
              >
                {budget.isOverBudget
                  ? `${text.budgetOver}: ${money(String(budget.remaining).replace(/^-/, ""))}`
                  : `${text.budgetRemaining}: ${money(budget.remaining)}`}
              </p>
            </>
          ) : (
            <p className="text-[11px] text-gray-400 dark:text-purple-300/60 italic mt-0.5">{text.budgetNotSet}</p>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Next tasks */}
        <div className={`${cardClass} p-4 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h4 className={sectionTitleClass}>{text.nextTasksTitle}</h4>
            <button
              type="button"
              onClick={() => onOpenTab?.("tasks")}
              className="text-[11px] font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline"
            >
              {text.viewAll}
            </button>
          </div>
          {upcomingTasks.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-purple-200/75">{text.noNextTasks}</p>
          ) : (
            <ul className="space-y-2.5">
              {upcomingTasks.map((task) => (
                <li key={task.id} className="flex items-start gap-2.5">
                  <span
                    className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${priorityDotClass[task.priority] || priorityDotClass.LOW}`}
                    title={text.priorities[task.priority]}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span dir="auto" className="block text-xs font-bold text-gray-900 dark:text-white truncate">
                      {task.title}
                    </span>
                    <span
                      className={`block text-[11px] ${
                        task.isOverdue
                          ? "font-bold text-red-500 dark:text-rose-400"
                          : "text-gray-500 dark:text-purple-200/70"
                      }`}
                    >
                      {dueLabel(task.daysUntil, text)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent expenses */}
        <div className={`${cardClass} p-4 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h4 className={sectionTitleClass}>{text.recentExpensesTitle}</h4>
            <button
              type="button"
              onClick={() => onOpenTab?.("budget")}
              className="text-[11px] font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline"
            >
              {text.viewAll}
            </button>
          </div>
          {recentExpenses.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-purple-200/75">{text.noRecentExpenses}</p>
          ) : (
            <ul className="space-y-2.5">
              {recentExpenses.map((expense) => (
                <li key={expense.id} className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span dir="auto" className="block text-xs font-bold text-gray-900 dark:text-white truncate">
                      {expense.title}
                    </span>
                    <span className="block text-[11px] text-gray-500 dark:text-purple-200/70">
                      {formatShortDate(expense.date || expense.createdAt, language)}
                      {" · "}
                      <span
                        className={
                          expense.isPaid ? "text-emerald-600 dark:text-emerald-300 font-semibold" : "font-semibold"
                        }
                      >
                        {expense.isPaid ? text.paid : text.unpaid}
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-extrabold text-gray-900 dark:text-white shrink-0">
                    {money(expense.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
