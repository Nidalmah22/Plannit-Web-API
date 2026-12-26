import { useEffect, useRef, useState } from "react";
import { CalendarIcon, PhoneIcon, UsersIcon, XIcon } from "../Icons";
import { bookingsApi } from "../../services/bookingsApi";
import {
  BOOKING_LIMITS,
  EMPTY_BOOKING_FORM,
  bookingText,
  fieldMessage,
  getBookingError,
  maxBookingDate,
  todayUtc,
  validateBookingForm,
} from "../../i18n/bookingMessages";

const inputClass = (hasError) =>
  `w-full bg-gray-50 dark:bg-[#1e1240] border rounded-xl py-3 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd] ${
    hasError ? "border-red-400 dark:border-rose-500/70" : "border-gray-200 dark:border-purple-500/30"
  }`;
const labelClass = "text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1.5";
const errorClass = "mt-1 text-[11px] font-semibold text-red-500 dark:text-rose-400";

/**
 * Booking request form for one listing (customers only; the backend checks the role too).
 * Calls onSent(booking) only after the backend confirmed the request (201).
 */
export default function BookingRequestModal({ open, listing, listingTitleText, language, onClose, onSent, initial }) {
  const text = bookingText(language);
  const [form, setForm] = useState(EMPTY_BOOKING_FORM);
  const [fieldErrors, setFieldErrors] = useState({}); // client-side: field -> key
  const [submitError, setSubmitError] = useState(null); // raw backend error, translated when rendering
  const [submitting, setSubmitting] = useState(false);
  const firstField = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setForm({ ...EMPTY_BOOKING_FORM, ...initial });
    setFieldErrors({});
    setSubmitError(null);
    setSubmitting(false);
    const timer = setTimeout(() => firstField.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [open, listing?.id]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, submitting, onClose]);

  if (!open || !listing) return null;

  const capacity = listing.capacity ?? null;
  const backend = submitError ? getBookingError(submitError, language, { capacity, context: "create" }) : null;
  const errorFor = (field) => (fieldErrors[field] ? fieldMessage(fieldErrors[field], language) : backend?.fields?.[field] || "");

  const update = (field) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [field]: value }));
    if (fieldErrors[field]) setFieldErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const { payload, errors } = validateBookingForm(form, { listingId: listing.id, capacity });
    setFieldErrors(errors);
    setSubmitError(null);
    if (!payload) return;

    setSubmitting(true);
    try {
      const data = await bookingsApi.create(payload);
      onSent(data.booking);
    } catch (err) {
      setSubmitError(err);
      setSubmitting(false);
    }
  };

  const generalError = backend && (backend.kind !== "validation" || Object.keys(backend.fields).length === 0) ? backend.message : "";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={() => !submitting && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        noValidate
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-request-title"
        className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8c3ddd] dark:text-fuchsia-300">
              {text.requestTitle}
            </p>
            <h3 id="booking-request-title" className="text-lg font-extrabold text-gray-900 dark:text-white mt-0.5 break-words">
              {listingTitleText}
            </h3>
            <p className="text-xs text-gray-500 dark:text-purple-200/75 mt-1">{text.requestIntro}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 shrink-0"
            aria-label={text.close}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label htmlFor="booking-date" className={labelClass}>
              {text.eventDateLabel}
            </label>
            <div className="relative">
              <CalendarIcon className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                ref={firstField}
                id="booking-date"
                type="date"
                required
                min={todayUtc()}
                max={maxBookingDate()}
                value={form.eventDate}
                onChange={update("eventDate")}
                aria-invalid={Boolean(errorFor("eventDate"))}
                className={`${inputClass(errorFor("eventDate"))} ps-10 pe-4`}
              />
            </div>
            {errorFor("eventDate") && <p className={errorClass}>{errorFor("eventDate")}</p>}
          </div>

          <div>
            <label htmlFor="booking-guests" className={labelClass}>
              {text.guestCountLabel}
            </label>
            <div className="relative">
              <UsersIcon className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                id="booking-guests"
                type="text"
                inputMode="numeric"
                required
                value={form.guestCount}
                onChange={update("guestCount")}
                aria-invalid={Boolean(errorFor("guestCount"))}
                className={`${inputClass(errorFor("guestCount"))} ps-10 pe-4`}
              />
            </div>
            {errorFor("guestCount") ? (
              <p className={errorClass}>{errorFor("guestCount")}</p>
            ) : (
              capacity != null && (
                <p className="mt-1 text-[11px] text-gray-400 dark:text-purple-300/60">{text.guestCountHint(capacity)}</p>
              )
            )}
          </div>

          <div>
            <label htmlFor="booking-phone" className={labelClass}>
              {text.phoneLabel}{" "}
              <span className="font-normal text-gray-400 dark:text-purple-300/60">{text.optional}</span>
            </label>
            <div className="relative">
              <PhoneIcon className="w-4 h-4 text-gray-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                id="booking-phone"
                type="tel"
                dir="ltr"
                autoComplete="tel"
                maxLength={BOOKING_LIMITS.PHONE_MAX + 10}
                placeholder={text.phonePlace}
                value={form.contactPhone}
                onChange={update("contactPhone")}
                aria-invalid={Boolean(errorFor("contactPhone"))}
                aria-describedby="booking-phone-hint"
                className={`${inputClass(errorFor("contactPhone"))} ps-10 pe-4 rtl:text-right`}
              />
            </div>
            {errorFor("contactPhone") ? (
              <p className={errorClass}>{errorFor("contactPhone")}</p>
            ) : (
              <p id="booking-phone-hint" className="mt-1 text-[11px] text-gray-400 dark:text-purple-300/60">
                {text.phoneHint}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="booking-message" className={labelClass}>
              {text.messageLabel}
            </label>
            <textarea
              id="booking-message"
              rows="4"
              required
              maxLength={BOOKING_LIMITS.MESSAGE_MAX}
              value={form.message}
              onChange={update("message")}
              placeholder={text.messagePlace}
              aria-invalid={Boolean(errorFor("message"))}
              className={`${inputClass(errorFor("message"))} px-3 resize-none`}
            />
            <div className="flex justify-between gap-2">
              <p className={errorClass}>{errorFor("message")}</p>
              <span className="mt-1 text-[10px] text-gray-400 dark:text-purple-300/60 shrink-0">
                {form.message.trim().length}/{BOOKING_LIMITS.MESSAGE_MAX}
              </span>
            </div>
          </div>

          {generalError && (
            <p role="alert" className="text-xs font-semibold rounded-xl px-3 py-2.5 bg-red-50 text-red-600 dark:bg-rose-500/15 dark:text-rose-300">
              {generalError}
            </p>
          )}
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-600 dark:text-purple-200 hover:bg-gray-50 dark:hover:bg-purple-500/15 transition disabled:opacity-60"
          >
            {text.cancel}
          </button>
          <button
            type="submit"
            disabled={submitting}
            aria-busy={submitting}
            className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white font-bold text-xs shadow-cosmic hover:opacity-95 transition disabled:opacity-60"
          >
            {submitting ? text.sending : text.sendRequest}
          </button>
        </div>
      </form>
    </div>
  );
}
