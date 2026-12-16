import { useCallback, useEffect, useRef, useState } from "react";
import { useAppData } from "../../context/AppDataContext";
import { useLanguage } from "../../context/LanguageContext";
import { tasksApi } from "../../services/tasksApi";
import { TASK_PRIORITIES, getTaskErrorMessage, taskText } from "../../i18n/taskMessages";
import { formatEventDate } from "../../utils/eventDates";
import TaskFormModal from "./TaskFormModal";
import ConfirmDialog from "./ConfirmDialog";
import { CheckIcon, PlusIcon, TrashIcon, XIcon } from "../Icons";

const DAY_MS = 24 * 60 * 60 * 1000;

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl shadow-sm";

const pillClass = (active) =>
  `px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
    active
      ? "bg-[#8c3ddd] text-white shadow-cosmic"
      : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
  }`;

const priorityBadgeClass = {
  HIGH: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300",
  MEDIUM: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  LOW: "bg-gray-100 text-gray-600 dark:bg-purple-500/10 dark:text-purple-200/80",
};

const EMPTY_SUMMARY = { total: 0, completed: 0, pending: 0, overdue: 0 };

/**
 * Whole days from today to the due date, both in UTC
 * (due dates are stored as UTC midnight, and the backend counts "overdue" in UTC,
 * so the red highlight always agrees with the Overdue count).
 * 0 = today, positive = future, negative = past, null = no due date.
 */
function daysUntilDueUtc(isoDate) {
  if (!isoDate) return null;
  const due = new Date(isoDate);
  if (Number.isNaN(due.getTime())) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dueUtc = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  return Math.round((dueUtc - todayUtc) / DAY_MS);
}

// Same order as the backend: pending first, then due date (no date last), then newest first
function compareTasks(a, b) {
  if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
  const aDue = a.dueDate ? new Date(a.dueDate).getTime() : null;
  const bDue = b.dueDate ? new Date(b.dueDate).getTime() : null;
  if (aDue !== bDue) {
    if (aDue === null) return 1;
    if (bDue === null) return -1;
    return aDue - bDue;
  }
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

/**
 * Tasks tab of the Event Details page.
 * All counts come from the backend `summary`; the frontend never counts tasks itself.
 * Props:
 * - eventId
 * - onSummaryChange(summary): optional, lets EventDetails keep its Overview tab in sync
 */
export default function TasksTab({ eventId, onSummaryChange }) {
  const { language } = useLanguage();
  const { pushToast } = useAppData();
  const text = taskText(language);

  const [tasks, setTasks] = useState([]);
  const [summary, setSummary] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "pending" | "completed"
  const [priorityFilter, setPriorityFilter] = useState("all");

  const [formModal, setFormModal] = useState({ open: false, task: null });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [busyIds, setBusyIds] = useState(() => new Set());

  // Keep the latest callback without making it a dependency of the load effect
  const onSummaryChangeRef = useRef(onSummaryChange);
  useEffect(() => {
    onSummaryChangeRef.current = onSummaryChange;
  }, [onSummaryChange]);

  const applySummary = useCallback((nextSummary) => {
    if (!nextSummary) return;
    setSummary(nextSummary);
    if (onSummaryChangeRef.current) onSummaryChangeRef.current(nextSummary);
  }, []);

  // Does a task belong in the list with the current filters?
  const matchesFilters = (task) => {
    if (statusFilter === "pending" && task.isCompleted) return false;
    if (statusFilter === "completed" && !task.isCompleted) return false;
    if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
    return true;
  };

  // Load tasks + summary (one request) whenever the filters change
  useEffect(() => {
    let cancelled = false;
    setStatus((prev) => (prev === "ready" ? "ready" : "loading"));
    setLoadError("");

    tasksApi
      .listTasks(eventId, {
        status: statusFilter === "all" ? undefined : statusFilter,
        priority: priorityFilter === "all" ? undefined : priorityFilter,
      })
      .then((data) => {
        if (cancelled) return;
        setTasks(data.tasks || []);
        applySummary(data.summary);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(getTaskErrorMessage(err, language));
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
    // language is left out on purpose: switching language should not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, statusFilter, priorityFilter, reloadKey, applySummary]);

  const setBusy = (id, busy) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  // Replace a task in the list (or remove it if it no longer matches the filters), keeping server order
  const replaceTask = (updated) =>
    setTasks((prev) => {
      const others = prev.filter((item) => item.id !== updated.id);
      return matchesFilters(updated) ? [...others, updated].sort(compareTasks) : others;
    });

  // ---- Handlers ----

  const handleSaved = (data, mode) => {
    applySummary(data.summary);
    if (mode === "create") {
      if (matchesFilters(data.task)) setTasks((prev) => [...prev, data.task].sort(compareTasks));
      pushToast(text.toastAdded, "success");
    } else {
      replaceTask(data.task);
      pushToast(text.toastUpdated, "success");
    }
    setFormModal({ open: false, task: null });
    setActionError("");
  };

  const handleToggleCompleted = async (task) => {
    if (busyIds.has(task.id)) return;
    setBusy(task.id, true);
    setActionError("");
    try {
      const data = await tasksApi.updateTask(eventId, task.id, { isCompleted: !task.isCompleted });
      applySummary(data.summary);
      replaceTask(data.task);
      pushToast(data.task.isCompleted ? text.toastCompleted : text.toastReopened, "success");
    } catch (err) {
      setActionError(getTaskErrorMessage(err, language));
    } finally {
      setBusy(task.id, false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      const data = await tasksApi.deleteTask(eventId, deleteTarget.id);
      applySummary(data.summary);
      setTasks((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setActionError("");
      pushToast(text.toastDeleted, "success");
    } catch (err) {
      setDeleteError(getTaskErrorMessage(err, language));
    } finally {
      setIsDeleting(false);
    }
  };

  // ---- Loading ----
  if (status === "loading") {
    return (
      <div role="status" aria-label={text.loading} className="space-y-4">
        <div className={`h-36 ${cardClass} animate-pulse`} />
        <div className={`h-20 ${cardClass} animate-pulse`} />
        <div className={`h-20 ${cardClass} animate-pulse`} />
      </div>
    );
  }

  // ---- Load error ----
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

  // ---- Ready ----
  const counts = summary || EMPTY_SUMMARY;
  const percentDone = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
  const isFiltered = statusFilter !== "all" || priorityFilter !== "all";

  const stats = [
    { key: "total", label: text.statTotal, value: counts.total, valueClass: "text-gray-900 dark:text-white" },
    {
      key: "completed",
      label: text.statCompleted,
      value: counts.completed,
      valueClass: "text-emerald-600 dark:text-emerald-300",
    },
    {
      key: "pending",
      label: text.statPending,
      value: counts.pending,
      valueClass: "text-[#8c3ddd] dark:text-fuchsia-300",
    },
    {
      key: "overdue",
      label: text.statOverdue,
      value: counts.overdue,
      valueClass: counts.overdue > 0 ? "text-red-500 dark:text-rose-400" : "text-gray-900 dark:text-white",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Row action error (toggle / delete) */}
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
            aria-label={text.dismiss}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary card */}
      <section className={`${cardClass} p-5 sm:p-6 space-y-4`}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {stats.map((stat) => (
            <div
              key={stat.key}
              className={`rounded-xl p-3 ${
                stat.key === "overdue" && counts.overdue > 0
                  ? "bg-red-50 dark:bg-rose-500/10"
                  : "bg-gray-50 dark:bg-[#1e1240]"
              }`}
            >
              <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{stat.label}</p>
              <p className={`text-xl font-extrabold mt-0.5 tabular-nums ${stat.valueClass}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        <div className="space-y-1.5">
          <div
            className="h-2.5 w-full rounded-full bg-gray-100 dark:bg-purple-500/15 overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percentDone}
            aria-label={text.progress(percentDone)}
          >
            <div
              className="h-full rounded-full transition-all bg-gradient-to-r from-[#6036de] to-[#c026d3]"
              style={{ width: `${percentDone}%` }}
            />
          </div>
          <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{text.progress(percentDone)}</p>
        </div>
      </section>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white">{text.tasksTitle}</h3>
          <p className="text-[11px] text-gray-500 dark:text-purple-200/70">{text.taskCount(counts.total)}</p>
        </div>
        <button
          type="button"
          onClick={() => setFormModal({ open: true, task: null })}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic hover:opacity-95 transition"
        >
          <PlusIcon className="w-4 h-4" />
          {text.addTask}
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: "all", label: text.filterAll },
          { id: "pending", label: text.filterPending },
          { id: "completed", label: text.filterCompleted },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setStatusFilter(item.id)}
            className={pillClass(statusFilter === item.id)}
            aria-pressed={statusFilter === item.id}
          >
            {item.label}
          </button>
        ))}
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          aria-label={text.priorityLabel}
          className="px-3 py-1.5 rounded-full text-xs font-bold bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200 outline-none focus:ring-2 focus:ring-[#8c3ddd]"
        >
          <option value="all">{text.allPriorities}</option>
          {TASK_PRIORITIES.map((code) => (
            <option key={code} value={code}>
              {text.priorities[code]}
            </option>
          ))}
        </select>
      </div>

      {/* Task list / empty state.
          Titles and descriptions use dir="auto" so text typed in either language
          keeps its punctuation in the right place, in both Arabic and English mode. */}
      {tasks.length === 0 ? (
        <div className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center">
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white mb-1.5">
            {isFiltered ? text.emptyFilteredTitle : text.emptyTitle}
          </h3>
          <p className="text-xs text-gray-500 dark:text-purple-200/75 mb-5 leading-relaxed">
            {isFiltered ? text.emptyFilteredDesc : text.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => setFormModal({ open: true, task: null })}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            {text.addTask}
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {tasks.map((task) => {
            const busy = busyIds.has(task.id);
            const days = daysUntilDueUtc(task.dueDate);
            const isOverdue = !task.isCompleted && days !== null && days < 0;

            let dueLabel = text.noDueDate;
            if (days !== null) {
              const dateText = formatEventDate(task.dueDate, language);
              let relative = "";
              if (!task.isCompleted) {
                if (days < 0) relative = text.overdueBy(Math.abs(days));
                else if (days === 0) relative = text.dueToday;
                else if (days === 1) relative = text.dueTomorrow;
                else relative = text.dueIn(days);
              }
              dueLabel = relative ? `${dateText} · ${relative}` : dateText;
            }

            return (
              <li
                key={task.id}
                className={`${cardClass} p-4 flex items-start gap-3 ${
                  isOverdue ? "border-s-4 border-s-red-500 dark:border-s-rose-500" : ""
                }`}
              >
                {/* Completion toggle */}
                <button
                  type="button"
                  onClick={() => handleToggleCompleted(task)}
                  disabled={busy}
                  role="checkbox"
                  aria-checked={task.isCompleted}
                  aria-label={task.isCompleted ? text.markPending : text.markComplete}
                  title={task.isCompleted ? text.markPending : text.markComplete}
                  className={`mt-0.5 w-6 h-6 shrink-0 rounded-full border-2 flex items-center justify-center transition disabled:opacity-50 ${
                    task.isCompleted
                      ? "bg-emerald-500 border-emerald-500 text-white"
                      : "border-gray-300 dark:border-purple-400/50 hover:border-[#8c3ddd] dark:hover:border-fuchsia-300"
                  }`}
                >
                  {task.isCompleted && <CheckIcon className="w-3.5 h-3.5" />}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p
                          dir="auto"
                          className={`text-sm font-extrabold break-words ${
                            task.isCompleted
                              ? "line-through text-gray-400 dark:text-purple-300/50"
                              : "text-gray-900 dark:text-white"
                          }`}
                        >
                          {task.title}
                        </p>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                            priorityBadgeClass[task.priority] || priorityBadgeClass.LOW
                          }`}
                        >
                          {text.priorities[task.priority] || task.priority}
                        </span>
                        {isOverdue && (
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-red-500 text-white">
                            {text.overdueBadge}
                          </span>
                        )}
                        {task.isCompleted && (
                          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                            {text.completedOn}
                          </span>
                        )}
                      </div>

                      {task.description && (
                        <p
                          dir="auto"
                          className={`text-xs mt-1 leading-relaxed whitespace-pre-line break-words line-clamp-3 rtl:text-right ${
                            task.isCompleted
                              ? "text-gray-400 dark:text-purple-300/40"
                              : "text-gray-500 dark:text-purple-200/75"
                          }`}
                        >
                          {task.description}
                        </p>
                      )}

                      <p
                        className={`text-[11px] mt-1.5 font-semibold ${
                          isOverdue
                            ? "text-red-500 dark:text-rose-400"
                            : "text-gray-400 dark:text-purple-300/60"
                        }`}
                      >
                        {dueLabel}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setFormModal({ open: true, task })}
                        disabled={busy}
                        className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-purple-500/30 text-[11px] font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
                      >
                        {text.edit}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError("");
                          setDeleteTarget(task);
                        }}
                        disabled={busy}
                        aria-label={text.delete}
                        title={text.delete}
                        className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 disabled:opacity-50"
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Modals */}
      <TaskFormModal
        open={formModal.open}
        eventId={eventId}
        task={formModal.task}
        onClose={() => setFormModal({ open: false, task: null })}
        onSaved={handleSaved}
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