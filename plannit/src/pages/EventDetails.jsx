
import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import EventFormModal from "../components/events/EventFormModal";
import BudgetTab from "../components/events/BudgetTab";
import TasksTab from "../components/events/TasksTab";
import GuestsTab from "../components/events/GuestsTab";
import OverviewDetails from "../components/events/OverviewDetails";
import {
  BackIcon,
  CalendarIcon,
  PinIcon,
  SparklesIcon,
  TrashIcon,
} from "../components/Icons";
import { eventsApi } from "../services/eventsApi";
import { eventText, getEventErrorMessage } from "../i18n/eventMessages";
import { formatEventDate, relativeDayLabel } from "../utils/eventDates";

const TABS = ["overview", "budget", "tasks", "guests"];

// Formats a Decimal string from the backend (e.g. "12000.00") for display
function formatMoney(amount, currency, language) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return `${amount} ${currency}`;
  try {
    return new Intl.NumberFormat(language === "ar" ? "ar" : "en", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

export default function EventDetails() {
  const { eventId } = useParams();
  const { language } = useLanguage();
  const { pushToast } = useAppData();
  const navigate = useNavigate();
  const text = eventText(language);

  const [event, setEvent] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [activeTab, setActiveTab] = useState("overview");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Load the event
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError("");

    eventsApi
      .get(eventId)
      .then((data) => {
        if (cancelled) return;
        setEvent(data.event);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(getEventErrorMessage(err, language));
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, reloadKey]);

  // Keeps the Overview tab (total budget, expense count) in sync with the Budget tab
  const handleBudgetSummary = useCallback((summary) => {
    setEvent((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        budget:
          summary.totalBudget !== null
            ? { ...(prev.budget || {}), totalAmount: summary.totalBudget, currency: summary.currency }
            : prev.budget,
        counts: { ...(prev.counts || {}), expenses: summary.expenseCount },
      };
    });
  }, []);

  // Keeps the Overview tab task count in sync with the Tasks tab
  const handleTaskSummary = useCallback((summary) => {
    setEvent((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        counts: { ...(prev.counts || {}), tasks: summary.total },
      };
    });
  }, []);

  // Keeps the Overview tab's guest count in sync with the Guests tab
  const handleGuestSummary = useCallback((summary) => {
    setEvent((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        counts: { ...(prev.counts || {}), guests: summary.total },
      };
    });
  }, []);

  const handleSaved = (updated) => {
    setEvent(updated);
    setEditOpen(false);
    pushToast(text.toastUpdated, "success");
  };

  const handleDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await eventsApi.remove(event.id);
      pushToast(text.toastDeleted, "success");
      navigate("/events", { replace: true });
    } catch (err) {
      setDeleteError(getEventErrorMessage(err, language));
      setIsDeleting(false);
    }
  };

  const handleAskAi = () => {
    const typeLabel = text.types[event.eventType] || event.eventType;
    navigate("/chat", { state: { initialPrompt: text.aiPrompt(event.title, typeLabel) } });
  };

  const backButton = (
    <button
      type="button"
      onClick={() => navigate("/events")}
      className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-purple-200/80 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 mb-4"
    >
      <BackIcon className="w-4 h-4 rtl:rotate-180" />
      {text.backToEvents}
    </button>
  );

  // ---- Loading ----
  if (status === "loading") {
    return (
      <AppShell title={text.eventsTitle}>
        {backButton}
        <div role="status" aria-label={text.loading} className="space-y-4">
          <div className="h-44 rounded-3xl bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 animate-pulse" />
          <div className="h-28 rounded-3xl bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 animate-pulse" />
        </div>
      </AppShell>
    );
  }

  // ---- Error (including "not found") ----
  if (status === "error") {
    return (
      <AppShell title={text.eventsTitle}>
        {backButton}
        <div className="bg-white dark:bg-[#150c2e]/90 border border-red-100 dark:border-rose-500/30 rounded-3xl p-8 text-center max-w-lg mx-auto my-6">
          <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400 mb-4">
            {error}
          </p>
          <div className="flex justify-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/events")}
              className="px-5 py-2.5 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100"
            >
              {text.backToEvents}
            </button>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
            >
              {text.retry}
            </button>
          </div>
        </div>
      </AppShell>
    );
  }

  // ---- Ready ----
  const relative = relativeDayLabel(event.date, text);
  const counts = event.counts || { tasks: 0, guests: 0, expenses: 0 };
  const tabLabels = {
    overview: text.tabOverview,
    budget: text.tabBudget,
    tasks: text.tabTasks,
    guests: text.tabGuests,
  };

  return (
    <AppShell title={event.title} subtitle={text.types[event.eventType] || event.eventType}>
      {backButton}

      {/* Header card */}
      <section className="relative rounded-3xl overflow-hidden mb-6 cosmic-banner-gradient p-6 sm:p-8 shadow-cosmic-lg border border-white/15">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5">
          <div className="min-w-0">
            <span className="inline-block text-[11px] font-bold px-3 py-1 rounded-full bg-white/20 text-white border border-white/25 mb-3">
              {text.types[event.eventType] || event.eventType}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight break-words">
              {event.title}
            </h2>
            <div className="mt-3 space-y-1.5 text-sm text-purple-100/90">
              <p className="flex items-center gap-2">
                <CalendarIcon className="w-4 h-4 shrink-0" />
                {event.date ? (
                  <span>
                    {formatEventDate(event.date, language)}
                    {relative && <span className="ms-1.5 font-bold text-white">· {relative}</span>}
                  </span>
                ) : (
                  <span className="italic">{text.noDate}</span>
                )}
              </p>
              <p className="flex items-center gap-2">
                <PinIcon className="w-4 h-4 shrink-0" />
                {event.location ? (
                  <span className="break-words">{event.location}</span>
                ) : (
                  <span className="italic">{text.noLocation}</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-white text-[#6036de] text-xs font-bold shadow-sm hover:bg-purple-50 transition"
            >
              {text.edit}
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteError("");
                setDeleteOpen(true);
              }}
              className="px-3 py-2.5 rounded-xl bg-white/15 border border-white/25 text-white text-xs font-bold hover:bg-red-500/80 transition inline-flex items-center gap-1.5"
            >
              <TrashIcon className="w-4 h-4" />
              {text.delete}
            </button>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label={event.title}
        className="flex items-center gap-2 overflow-x-auto pb-2 mb-5 scrollbar-hide"
      >
        {TABS.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
              activeTab === tab
                ? "bg-[#8c3ddd] text-white shadow-cosmic"
                : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
            }`}
          >
            {tabLabels[tab]}
          </button>
        ))}
      </div>

      {/* Overview tab */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 gap-3 sm:gap-5">
            {[
              { label: text.statTasks, value: counts.tasks, tab: "tasks" },
              { label: text.statGuests, value: counts.guests, tab: "guests" },
              { label: text.statExpenses, value: counts.expenses, tab: "budget" },
            ].map((stat) => (
              <button
                key={stat.label}
                type="button"
                onClick={() => setActiveTab(stat.tab)}
                className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl p-4 text-center shadow-sm hover:shadow-md transition"
              >
                <p className="text-2xl font-extrabold text-[#8c3ddd] dark:text-fuchsia-300">
                  {stat.value}
                </p>
                <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75 mt-1">
                  {stat.label}
                </p>
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl p-5 shadow-sm flex items-center justify-between gap-3">
            <p className="text-xs font-bold text-gray-500 dark:text-purple-200/75">{text.budgetLabel}</p>
            <p className="text-base font-extrabold text-gray-900 dark:text-white">
              {event.budget
                ? formatMoney(event.budget.totalAmount, event.budget.currency, language)
                : <span className="text-sm font-semibold italic text-gray-400 dark:text-purple-300/60">{text.budgetNotSet}</span>}
            </p>
          </div>

          {/* Live overview data (GET /api/events/:eventId/overview), reloaded each time this tab opens
              and after the event is edited */}
          <OverviewDetails key={event.updatedAt} eventId={event.id} onOpenTab={setActiveTab} />

          <button
            type="button"
            onClick={handleAskAi}
            className="w-full flex items-center gap-3 p-4 rounded-2xl bg-purple-50 dark:bg-purple-500/15 border border-purple-100 dark:border-purple-500/25 text-start hover:shadow-md transition"
          >
            <span className="w-10 h-10 rounded-full bg-gradient-to-br from-[#6036de] to-[#c026d3] flex items-center justify-center shrink-0">
              <SparklesIcon className="w-5 h-5 text-white" />
            </span>
            <span className="text-sm font-bold text-[#6036de] dark:text-fuchsia-200">{text.askAi}</span>
          </button>
        </div>
      )}

      {/* Budget tab */}
      {activeTab === "budget" && (
        <BudgetTab eventId={event.id} onSummaryChange={handleBudgetSummary} />
      )}

      {/* Tasks tab */}
      {activeTab === "tasks" && (
        <TasksTab eventId={event.id} onSummaryChange={handleTaskSummary} />
      )}

      {/* Guests tab */}
      {activeTab === "guests" && (
        <GuestsTab eventId={event.id} onSummaryChange={handleGuestSummary} />
      )}

      {/* Edit modal */}
      <EventFormModal
        open={editOpen}
        event={event}
        onClose={() => setEditOpen(false)}
        onSaved={handleSaved}
      />

      {/* Delete confirmation */}
      {deleteOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
          onClick={() => !isDeleting && setDeleteOpen(false)}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-event-title"
            className="w-full sm:max-w-sm bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="delete-event-title" className="text-base font-extrabold text-gray-900 dark:text-white">
              {text.deleteTitle}
            </h3>
            <p className="text-xs text-gray-500 dark:text-purple-200/75 leading-relaxed">
              {text.deleteDesc}
            </p>
            {deleteError && (
              <p role="alert" className="text-xs text-red-500 dark:text-rose-400 font-semibold">
                {deleteError}
              </p>
            )}
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                disabled={isDeleting}
                className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
              >
                {text.cancel}
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                aria-busy={isDeleting}
                className="flex-1 py-3 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-bold disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isDeleting ? text.deleting : text.deleteConfirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
