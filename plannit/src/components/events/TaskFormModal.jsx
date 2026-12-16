import { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { tasksApi } from "../../services/tasksApi";
import {
  DEFAULT_PRIORITY,
  TASK_PRIORITIES,
  getTaskErrorMessage,
  taskText,
} from "../../i18n/taskMessages";
import { toDateInputValue } from "../../utils/eventDates";
import { XIcon } from "../Icons";

const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd]";

const labelClass = "text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1";

// Same limits as the backend (validators/tasks.validators.js)
const TITLE_MAX = 200;
const DESCRIPTION_MAX = 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function formFromTask(task) {
  return {
    title: task?.title || "",
    description: task?.description || "",
    priority: task?.priority || DEFAULT_PRIORITY,
    dueDate: toDateInputValue(task?.dueDate),
  };
}

// Returns a key in taskMessages, or null when the form is valid
function validate(form) {
  const title = form.title.trim();
  if (title.length < 1 || title.length > TITLE_MAX) return "errTitle";
  if (form.description.trim().length > DESCRIPTION_MAX) return "errDescription";
  if (!TASK_PRIORITIES.includes(form.priority)) return "errPriority";
  if (form.dueDate) {
    if (!DATE_RE.test(form.dueDate)) return "errDueDate";
    // Reject impossible dates such as 2027-02-30 (the backend does the same)
    const date = new Date(`${form.dueDate}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== form.dueDate) {
      return "errDueDate";
    }
  }
  return null;
}

/**
 * Add / edit a task.
 * Props:
 * - open, eventId
 * - task: existing task to edit, or null to add a new one
 * - onClose()
 * - onSaved(data, mode): data = { task, summary }, mode = "create" | "update"
 */
export default function TaskFormModal({ open, eventId, task = null, onClose, onSaved }) {
  const { language } = useLanguage();
  const text = taskText(language);
  const isEdit = Boolean(task);

  const [form, setForm] = useState(() => formFromTask(task));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Reset every time the modal opens
  useEffect(() => {
    if (open) {
      setForm(formFromTask(task));
      setError("");
      setIsSaving(false);
    }
  }, [open, task]);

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

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    const errorKey = validate(form);
    if (errorKey) {
      setError(text[errorKey]);
      return;
    }

    const values = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      priority: form.priority,
      dueDate: form.dueDate || null,
    };

    // When editing, send only the fields that changed
    let payload = values;
    if (isEdit) {
      payload = {};
      if (values.title !== task.title) payload.title = values.title;
      if (values.description !== (task.description || null)) payload.description = values.description;
      if (values.priority !== task.priority) payload.priority = values.priority;
      if (values.dueDate !== (toDateInputValue(task.dueDate) || null)) payload.dueDate = values.dueDate;

      if (Object.keys(payload).length === 0) {
        onClose(); // nothing changed
        return;
      }
    }

    setError("");
    setIsSaving(true);
    try {
      const data = isEdit
        ? await tasksApi.updateTask(eventId, task.id, payload)
        : await tasksApi.createTask(eventId, payload);
      onSaved(data, isEdit ? "update" : "create");
    } catch (err) {
      setError(getTaskErrorMessage(err, language));
      setIsSaving(false);
    }
  };

  const descriptionLength = form.description.trim().length;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={() => !isSaving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-form-title"
        className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="task-form-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
            {isEdit ? text.formEditTitle : text.formAddTitle}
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
            <label htmlFor="task-title" className={labelClass}>
              {text.titleLabel}
            </label>
            <input
              id="task-title"
              type="text"
              maxLength={TITLE_MAX}
              value={form.title}
              onChange={update("title")}
              placeholder={text.titlePlace}
              className={inputClass}
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="task-description" className={labelClass}>
              {text.descriptionLabel}{" "}
              <span className="text-[11px] text-gray-400 dark:text-purple-300/60 font-normal">
                {text.optional}
              </span>
            </label>
            <textarea
              id="task-description"
              rows={3}
              maxLength={DESCRIPTION_MAX}
              value={form.description}
              onChange={update("description")}
              placeholder={text.descriptionPlace}
              className={`${inputClass} resize-y min-h-[84px]`}
            />
            <p
              className={`text-[11px] mt-1 text-end tabular-nums ${
                descriptionLength > DESCRIPTION_MAX
                  ? "text-red-500 dark:text-rose-400"
                  : "text-gray-400 dark:text-purple-300/60"
              }`}
            >
              <span dir="ltr">
                {descriptionLength}/{DESCRIPTION_MAX}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="task-priority" className={labelClass}>
                {text.priorityLabel}
              </label>
              <select
                id="task-priority"
                value={form.priority}
                onChange={update("priority")}
                className={inputClass}
              >
                {TASK_PRIORITIES.map((code) => (
                  <option key={code} value={code}>
                    {text.priorities[code]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-due-date" className={labelClass}>
                {text.dueDateLabel}{" "}
                <span className="text-[11px] text-gray-400 dark:text-purple-300/60 font-normal">
                  {text.optional}
                </span>
              </label>
              {/* Kept LTR so the date reads correctly in Arabic too */}
              <input
                id="task-due-date"
                type="date"
                dir="ltr"
                value={form.dueDate}
                onChange={update("dueDate")}
                min="1900-01-01"
                max="2100-12-31"
                className={`${inputClass} text-left`}
              />
            </div>
          </div>
          <p className="text-[11px] text-gray-400 dark:text-purple-300/60 -mt-2">{text.dueDateHint}</p>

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
