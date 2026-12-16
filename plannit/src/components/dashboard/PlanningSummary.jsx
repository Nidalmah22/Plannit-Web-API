import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { dashboardApi } from "../../services/dashboardApi";
import { countdownLabel, dashboardText, dueLabel, getDashboardErrorMessage } from "../../i18n/dashboardMessages";
import { eventText } from "../../i18n/eventMessages";
import { formatEventDate, daysUntil } from "../../utils/eventDates";
import { formatMoney } from "../../utils/money";
import { CalendarIcon, ChevronRightIcon, PinIcon, PlusIcon } from "../Icons";

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl shadow-sm";

const sectionTitleClass = "text-sm font-extrabold text-gray-900 dark:text-white";

const priorityDotClass = {
  HIGH: "bg-red-500",
  MEDIUM: "bg-amber-500",
  LOW: "bg-gray-300 dark:bg-purple-400/50",
};

// Percentage for a progress bar, clamped to 0-100
const clampPercent = (value) => Math.min(100, Math.max(0, Number(value) || 0));

/**
 * "Your planning" card on the Dashboard: real statistics across all of the user's events
 * (GET /api/dashboard). Has its own loading, error/retry and empty states.
 */
export default function PlanningSummary() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const text = dashboardText(language);
  const evText = eventText(language);

  const [data, setData] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError("");

    dashboardApi
      .getDashboard()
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
  }, [reloadKey]);

  const goCreate = () => navigate("/events", { state: { openCreate: true } });

  const header = (
    <div className="flex justify-between items-center gap-3">
      <div className="min-w-0">
        <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">{text.planningTitle}</h3>
        <p className="text-[11px] text-gray-500 dark:text-purple-200/70">{text.planningSubtitle}</p>
      </div>
      <button
        type="button"
        onClick={() => navigate("/events")}
        className="text-[#8c3ddd] dark:text-fuchsia-300 text-xs sm:text-sm font-bold hover:underline flex items-center gap-1 shrink-0"
      >
        {text.viewEvents}
        <ChevronRightIcon className="w-4 h-4 rtl:rotate-180" />
      </button>
    </div>
  );

  // ---- Loading ----
  if (status === "loading") {
    return (
      <section className="space-y-4">
        {header}
        <div role="status" aria-label={text.loading} className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`h-20 ${cardClass} animate-pulse`} />
            ))}
          </div>
          <div className={`h-28 ${cardClass} animate-pulse`} />
          <div className={`h-32 ${cardClass} animate-pulse`} />
        </div>
      </section>
    );
  }

  // ---- Error ----
  if (status === "error") {
    return (
      <section className="space-y-4">
        {header}
        <div className="bg-white dark:bg-[#150c2e]/90 border border-red-100 dark:border-rose-500/30 rounded-2xl p-6 text-center">
          <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400 mb-4">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            {text.retry}
          </button>
        </div>
      </section>
    );
  }

  const { events, tasks, guests, budget, upcomingEvents = [], dueTasks = [] } = data || {};

  // ---- Empty (no events at all) ----
  if (!events || events.total === 0) {
    return (
      <section className="space-y-4">
        {header}
        <div className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl p-8 text-center">
          <span className="w-12 h-12 mx-auto mb-3 rounded-full bg-purple-50 dark:bg-purple-500/20 flex items-center justify-center text-[#8c3ddd] dark:text-fuchsia-300">
            <CalendarIcon className="w-6 h-6" />
          </span>
          <h4 className="text-base font-extrabold text-gray-900 dark:text-white mb-1.5">{text.emptyTitle}</h4>
          <p className="text-xs text-gray-500 dark:text-purple-200/75 mb-5 leading-relaxed">{text.emptyDesc}</p>
          <button
            type="button"
            onClick={goCreate}
            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            <PlusIcon className="w-4 h-4" />
            {text.createEvent}
          </button>
        </div>
      </section>
    );
  }

  // ---- Ready ----
  const next = events.next;
  // The backend picks "upcoming" by UTC day; never show a negative countdown near midnight
  const nextDays = next ? Math.max(0, daysUntil(next.date) ?? 0) : null;
  const moreUpcoming = Math.max(0, events.upcoming - 1);
  const rsvpTotal = guests.total || 0;
  const rsvpBars = [
    { key: "accepted", label: text.rsvpAccepted, value: guests.accepted, bar: "bg-emerald-500" },
    { key: "pending", label: text.rsvpPending, value: guests.pending, bar: "bg-amber-500" },
    { key: "declined", label: text.rsvpDeclined, value: guests.declined, bar: "bg-gray-400 dark:bg-purple-400/60" },
  ];

  const stats = [
    { key: "events", label: text.statEvents, value: events.total },
    { key: "upcoming", label: text.statUpcoming, value: events.upcoming },
    {
      key: "tasks",
      label: text.statTasksDone,
      value: (
        <span dir="ltr">
          {tasks.completed}/{tasks.total}
        </span>
      ),
      sub: tasks.overdue > 0 ? `${text.statOverdue}: ${tasks.overdue}` : null,
    },
    { key: "expected", label: text.statExpected, value: guests.expectedAttendees },
  ];

  return (
    <section className="space-y-4">
      {header}

      {/* Stat tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {stats.map((stat) => (
          <div key={stat.key} className={`${cardClass} p-3.5`}>
            <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{stat.label}</p>
            <p className="text-xl font-extrabold mt-0.5 tabular-nums text-[#8c3ddd] dark:text-fuchsia-300">
              {stat.value}
            </p>
            {stat.sub && (
              <p className="text-[10px] font-bold text-red-500 dark:text-rose-400 mt-0.5">{stat.sub}</p>
            )}
          </div>
        ))}
      </div>

      {/* Next event countdown */}
      {next ? (
        <button
          type="button"
          onClick={() => navigate(`/events/${next.id}`)}
          className="w-full text-start cosmic-banner-gradient rounded-2xl p-5 text-white shadow-cosmic relative overflow-hidden border border-white/15 hover:opacity-95 transition"
        >
          <div className="pointer-events-none absolute inset-0 starfield-layer opacity-50" aria-hidden="true" />
          <div className="relative z-10 flex items-center gap-4">
            <div className="shrink-0 w-16 h-16 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold leading-none tabular-nums">{nextDays}</span>
              <span className="text-[10px] font-bold text-purple-100/90 mt-0.5">{text.daysUnit(nextDays)}</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] uppercase font-bold tracking-wider text-purple-100/85">{text.nextEvent}</p>
              <p dir="auto" className="font-extrabold text-base truncate">
                {next.title}
              </p>
              <p className="text-xs text-purple-100/90 flex items-center gap-1.5 mt-0.5 flex-wrap">
                <CalendarIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{formatEventDate(next.date, language)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-bold">{countdownLabel(next.date, text)}</span>
              </p>
              {next.location && (
                <p className="text-xs text-purple-100/80 flex items-center gap-1.5 mt-0.5 truncate">
                  <PinIcon className="w-3.5 h-3.5 shrink-0" />
                  <span dir="auto" className="truncate">
                    {next.location}
                  </span>
                </p>
              )}
              {moreUpcoming > 0 && (
                <p className="text-[11px] text-purple-100/80 mt-1">{text.moreUpcoming(moreUpcoming)}</p>
              )}
            </div>
            <ChevronRightIcon className="w-5 h-5 shrink-0 rtl:rotate-180" />
          </div>
        </button>
      ) : (
        <div className={`${cardClass} p-4`}>
          <p className={sectionTitleClass}>{text.noUpcoming}</p>
          <p className="text-xs text-gray-500 dark:text-purple-200/75 mt-1">{text.noUpcomingDesc}</p>
        </div>
      )}

      {/* Upcoming events list beyond the next one (small) */}
      {upcomingEvents.length > 1 && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {upcomingEvents.slice(1).map((event) => (
            <li key={event.id}>
              <button
                type="button"
                onClick={() => navigate(`/events/${event.id}`)}
                className={`${cardClass} w-full text-start p-3.5 flex items-center gap-3 hover:shadow-md transition`}
              >
                <span className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-500/20 flex items-center justify-center text-[#8c3ddd] dark:text-fuchsia-300 shrink-0">
                  <CalendarIcon className="w-4 h-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span dir="auto" className="block text-sm font-bold text-gray-900 dark:text-white truncate">
                    {event.title}
                  </span>
                  <span className="block text-[11px] text-gray-500 dark:text-purple-200/70">
                    {evText.types[event.eventType] || event.eventType} · {countdownLabel(event.date, text)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Due tasks */}
        <div className={`${cardClass} p-4 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h4 className={sectionTitleClass}>{text.dueTasksTitle}</h4>
            <span className="text-[11px] font-bold text-gray-400 dark:text-purple-300/60 tabular-nums">
              {tasks.pending}
            </span>
          </div>
          {dueTasks.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-purple-200/75">{text.noDueTasks}</p>
          ) : (
            <ul className="space-y-2.5">
              {dueTasks.map((task) => (
                <li key={task.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/events/${task.event.id}`)}
                    className="w-full text-start flex items-start gap-2.5 group"
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${priorityDotClass[task.priority] || priorityDotClass.LOW}`}
                      title={text.priorities[task.priority]}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        dir="auto"
                        className="block text-xs font-bold text-gray-900 dark:text-white truncate group-hover:text-[#8c3ddd] dark:group-hover:text-fuchsia-300"
                      >
                        {task.title}
                      </span>
                      <span className="block text-[11px] text-gray-500 dark:text-purple-200/70 truncate">
                        <span dir="auto">{task.event.title}</span>
                        {" · "}
                        <span
                          className={
                            task.isOverdue ? "font-bold text-red-500 dark:text-rose-400" : "font-semibold"
                          }
                        >
                          {dueLabel(task.daysUntil, text)}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {tasks.total > 0 && (
            <div className="space-y-1 pt-1">
              <div className="h-2 w-full rounded-full bg-gray-100 dark:bg-purple-500/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#6036de] to-[#c026d3]"
                  style={{ width: `${clampPercent(tasks.percentCompleted)}%` }}
                />
              </div>
              <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">
                {text.tasksProgress(tasks.percentCompleted)}
              </p>
            </div>
          )}
        </div>

        {/* RSVP summary */}
        <div className={`${cardClass} p-4 space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <h4 className={sectionTitleClass}>{text.rsvpTitle}</h4>
            <span className="text-[11px] font-bold text-gray-400 dark:text-purple-300/60 tabular-nums">
              {rsvpTotal}
            </span>
          </div>
          {rsvpTotal === 0 ? (
            <p className="text-xs text-gray-500 dark:text-purple-200/75">{text.noGuests}</p>
          ) : (
            <>
              <div
                className="flex h-2.5 w-full rounded-full overflow-hidden bg-gray-100 dark:bg-purple-500/15"
                role="img"
                aria-label={rsvpBars.map((b) => `${b.label}: ${b.value}`).join(", ")}
              >
                {rsvpBars.map((b) =>
                  b.value > 0 ? (
                    <div key={b.key} className={b.bar} style={{ width: `${(b.value / rsvpTotal) * 100}%` }} />
                  ) : null
                )}
              </div>
              <ul className="space-y-1.5">
                {rsvpBars.map((b) => (
                  <li key={b.key} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-gray-600 dark:text-purple-200/85 font-semibold">
                      <span className={`w-2 h-2 rounded-full ${b.bar}`} aria-hidden="true" />
                      {b.label}
                    </span>
                    <span className="font-extrabold tabular-nums text-gray-900 dark:text-white">{b.value}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">
                {text.responseRate(guests.responseRate)} · {text.expectedAttendees(guests.expectedAttendees)}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Budget, one row per currency (amounts are never added across currencies) */}
      <div className={`${cardClass} p-4 space-y-3`}>
        <h4 className={sectionTitleClass}>{text.budgetTitle}</h4>
        {budget.byCurrency.length === 0 ? (
          <p className="text-xs text-gray-500 dark:text-purple-200/75">{text.noBudget}</p>
        ) : (
          <ul className="space-y-4">
            {budget.byCurrency.map((row) => {
              const money = (amount) => formatMoney(amount, row.currency, language);
              const hasBudget = row.eventsWithBudget > 0;
              const percent = clampPercent(row.percentUsed);
              return (
                <li key={row.currency} className="space-y-1.5">
                  {hasBudget && (
                    <>
                      <div className="flex items-baseline justify-between gap-2 flex-wrap">
                        <p className="text-xs text-gray-500 dark:text-purple-200/75">
                          {text.budgetSpent}{" "}
                          <span className="font-extrabold text-gray-900 dark:text-white">
                            {money(row.budgetedExpenses)}
                          </span>{" "}
                          {text.budgetOf}{" "}
                          <span className="font-extrabold text-gray-900 dark:text-white">{money(row.totalBudget)}</span>
                        </p>
                        <p
                          className={`text-xs font-bold ${
                            row.isOverBudget ? "text-red-500 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-300"
                          }`}
                        >
                          {row.isOverBudget ? text.budgetOver : text.budgetRemaining}:{" "}
                          {money(row.isOverBudget ? String(row.remaining).replace(/^-/, "") : row.remaining)}
                        </p>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-gray-100 dark:bg-purple-500/15 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            row.isOverBudget ? "bg-red-500" : "bg-gradient-to-r from-[#6036de] to-[#c026d3]"
                          }`}
                          style={{ width: `${row.isOverBudget ? 100 : percent}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-purple-200/70">
                        {row.percentUsed !== null && `${text.budgetPercentUsed(row.percentUsed)} · `}
                        {text.budgetEvents(row.eventsWithBudget)}
                      </p>
                    </>
                  )}
                  <p className="text-[11px] text-gray-500 dark:text-purple-200/70">
                    {text.budgetPaid}: <span className="font-bold">{money(row.totalPaid)}</span>
                    {" · "}
                    {text.budgetUnpaid}: <span className="font-bold">{money(row.totalUnpaid)}</span>
                  </p>
                  {Number(row.unbudgetedExpenses) > 0 && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      {text.unbudgeted}: <span className="font-bold">{money(row.unbudgetedExpenses)}</span>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
