import { useEffect, useRef, useState } from "react";
import { REJECTION_REASON_MAX, adminText, validateRejectionReason } from "../../i18n/adminMessages";
import { CheckIcon, XIcon } from "../Icons";

const overlayClass =
  "fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in";
const panelClass =
  "w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-4";

function useEscape(open, busy, onCancel) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);
}

/** Confirmation before approving a pending listing */
export function ApproveDialog({ open, listingTitle, language, busy, error, onConfirm, onCancel }) {
  const text = adminText(language);
  useEscape(open, busy, onCancel);
  if (!open) return null;
  return (
    <div className={overlayClass} onClick={() => !busy && onCancel()}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="approve-title"
        aria-describedby="approve-body"
        className={panelClass}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
          <CheckIcon className="w-5 h-5" />
        </div>
        <h3 id="approve-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
          {text.approveTitle}
        </h3>
        <p id="approve-body" dir="auto" className="text-sm text-gray-600 dark:text-purple-200/80">
          {text.approveBody(listingTitle)}
        </p>
        {error && (
          <p role="alert" className="text-xs font-semibold text-red-500 dark:text-rose-400">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="sm:flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
          >
            {text.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
            autoFocus
            className="sm:flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
          >
            {busy ? text.approving : text.approve}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Rejection with a required reason.
 * - Validates the reason locally (10–1000 characters) before sending.
 * - serverError: { message, field } from the last failed request; a "reason" error is
 *   shown under the text box, anything else above the buttons.
 * - onConfirm(reason) receives the trimmed reason.
 */
export function RejectDialog({ open, language, busy, serverError, onConfirm, onCancel }) {
  const text = adminText(language);
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");
  const textareaRef = useRef(null);
  useEscape(open, busy, onCancel);

  useEffect(() => {
    if (open) {
      setReason("");
      setLocalError("");
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [open]);

  if (!open) return null;

  const reasonError = localError || (serverError?.field === "reason" ? serverError.message : "");
  const generalError = serverError && serverError.field !== "reason" ? serverError.message : "";
  const length = reason.trim().length;

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    const { reason: trimmed, errorKey } = validateRejectionReason(reason);
    if (errorKey) {
      setLocalError(text[errorKey]);
      textareaRef.current?.focus();
      return;
    }
    setLocalError("");
    onConfirm(trimmed);
  };

  return (
    <div className={overlayClass} onClick={() => !busy && onCancel()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-title"
        aria-describedby="reject-body"
        className={panelClass}
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        noValidate
      >
        <div className="flex items-start justify-between gap-3">
          <div className="w-11 h-11 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center">
            <XIcon className="w-5 h-5" />
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label={text.close}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 disabled:opacity-50"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>
        <h3 id="reject-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
          {text.rejectTitle}
        </h3>
        <p id="reject-body" className="text-sm text-gray-600 dark:text-purple-200/80">
          {text.rejectBody}
        </p>

        <div>
          <label htmlFor="reject-reason" className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
            {text.reasonLabel}
            <span className="text-rose-500 ms-0.5" aria-hidden="true">
              *
            </span>
          </label>
          <textarea
            id="reject-reason"
            ref={textareaRef}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (localError) setLocalError("");
            }}
            rows={5}
            dir="auto"
            required
            maxLength={REJECTION_REASON_MAX}
            disabled={busy}
            placeholder={text.reasonPlaceholder}
            aria-invalid={reasonError ? true : undefined}
            aria-describedby={reasonError ? "reject-reason-error" : undefined}
            className={`w-full bg-gray-50 dark:bg-[#1e1240] border rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd] resize-y disabled:opacity-60 ${
              reasonError ? "border-red-400 dark:border-rose-400/70" : "border-gray-200 dark:border-purple-500/25"
            }`}
          />
          <div className="flex justify-between gap-2 mt-1">
            {reasonError ? (
              <p id="reject-reason-error" role="alert" className="text-[11px] text-red-500 dark:text-rose-400 font-semibold">
                {reasonError}
              </p>
            ) : (
              <span />
            )}
            <span className="text-[10px] tabular-nums text-gray-400 dark:text-purple-300/50 shrink-0" dir="ltr">
              {text.reasonCount(length)}
            </span>
          </div>
        </div>

        {generalError && (
          <p role="alert" className="text-xs font-semibold text-red-500 dark:text-rose-400">
            {generalError}
          </p>
        )}

        <div className="flex flex-col-reverse sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="sm:flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
          >
            {text.cancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            className="sm:flex-1 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
          >
            {busy ? text.rejecting : text.reject}
          </button>
        </div>
      </form>
    </div>
  );
}
