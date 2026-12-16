import { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { eventsApi } from "../../services/eventsApi";
import { EVENT_TYPES, eventText, getEventErrorMessage } from "../../i18n/eventMessages";
import { toDateInputValue } from "../../utils/eventDates";
import { XIcon } from "../Icons";

const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd]";

const labelClass = "text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1";

function formFromEvent(event) {
  return {
    title: event?.title || "",
    eventType: event?.eventType || "",
    date: toDateInputValue(event?.date),
    location: event?.location || "",
  };
}

// Same rules as the backend (validators/events.validators.js)
function validate(form) {
  const title = form.title.trim();
  if (title.length < 1 || title.length > 120) return "errTitle";
  if (!EVENT_TYPES.includes(form.eventType)) return "errType";
  if (form.date && !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) return "errDate";
  if (form.location.trim().length > 200) return "errLocation";
  return null;
}

/**
 * Create / edit event modal.
 * Props:
 * - open: boolean
 * - event: existing event to edit, or null to create a new one
 * - onClose(): close without saving
 * - onSaved(event): called with the event returned by the backend
 */
export default function EventFormModal({ open, event = null, onClose, onSaved }) {
  const { language } = useLanguage();
  const text = eventText(language);
  const isEdit = Boolean(event);

  const [form, setForm] = useState(() => formFromEvent(event));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Reset the form every time the modal opens
  useEffect(() => {
    if (open) {
      setForm(formFromEvent(event));
      setError("");
      setIsSaving(false);
    }
  }, [open, event]);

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

    const payload = {
      title: form.title.trim(),
      eventType: form.eventType,
      date: form.date || null,
      location: form.location.trim() || null,
    };

    setError("");
    setIsSaving(true);
    try {
      const data = isEdit
        ? await eventsApi.update(event.id, payload)
        : await eventsApi.create(payload);
      onSaved(data.event);
    } catch (err) {
      setError(getEventErrorMessage(err, language));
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
        aria-labelledby="event-form-title"
        className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="event-form-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
            {isEdit ? text.formEditTitle : text.formCreateTitle}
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
            <label htmlFor="event-title" className={labelClass}>
              {text.titleLabel}
            </label>
            <input
              id="event-title"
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
            <label htmlFor="event-type" className={labelClass}>
              {text.typeLabel}
            </label>
            <select
              id="event-type"
              value={form.eventType}
              onChange={update("eventType")}
              className={inputClass}
            >
              <option value="" disabled>
                {text.typePlace}
              </option>
              {EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {text.types[type]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="event-date" className={labelClass}>
              {text.dateLabel}{" "}
              <span className="text-[11px] text-gray-400 dark:text-purple-300/60 font-normal">
                {text.optional}
              </span>
            </label>
            <input
              id="event-date"
              type="date"
              value={form.date}
              onChange={update("date")}
              min="1900-01-01"
              max="2100-12-31"
              className={inputClass}
            />
            <p className="text-[11px] text-gray-400 dark:text-purple-300/60 mt-1">{text.dateHint}</p>
          </div>

          <div>
            <label htmlFor="event-location" className={labelClass}>
              {text.locationLabel}{" "}
              <span className="text-[11px] text-gray-400 dark:text-purple-300/60 font-normal">
                {text.optional}
              </span>
            </label>
            <input
              id="event-location"
              type="text"
              maxLength={200}
              value={form.location}
              onChange={update("location")}
              placeholder={text.locationPlace}
              className={inputClass}
            />
          </div>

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
              {isSaving ? text.saving : isEdit ? text.save : text.create}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
