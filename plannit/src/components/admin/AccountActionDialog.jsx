// src/components/admin/AccountActionDialog.jsx
// Confirmation dialog for account actions (Phase P6): block, unblock, or change role.
// A reason is always required (it goes to the audit log). Changing to provider also offers
// an optional business name when the account has no business profile yet.

import { useEffect, useRef, useState } from "react";
import {
  ACCOUNT_REASON_MAX,
  BUSINESS_NAME_MAX,
  getManageError,
  manageText,
  validateAccountReason,
} from "../../i18n/adminManageMessages";
import { XIcon } from "../Icons";

const overlayClass =
  "fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in";
const panelClass =
  "w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-4";
const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd] disabled:opacity-60";

/**
 * action: { kind: "block" | "unblock" | "role", role? } or null (closed)
 * user: the account (name, providerProfile)
 * onConfirm({ reason, businessName? }) -> Promise; serverError: ApiError of the last attempt
 */
export default function AccountActionDialog({ action, user, language, busy, serverError, onConfirm, onCancel }) {
  const text = manageText(language);
  const [reason, setReason] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [localError, setLocalError] = useState("");
  const reasonRef = useRef(null);
  const open = Boolean(action);

  useEffect(() => {
    if (!open) return undefined;
    setReason("");
    setBusinessName("");
    setLocalError("");
    requestAnimationFrame(() => reasonRef.current?.focus());
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const toProvider = action.kind === "role" && action.role === "PROVIDER";
  const existingProfile = user?.provider || user?.providerProfile || null;
  const title =
    action.kind === "block" ? text.blockTitle : action.kind === "unblock" ? text.unblockTitle : text.roleTitle(action.role);
  const body =
    action.kind === "block"
      ? text.blockBody
      : action.kind === "unblock"
      ? text.unblockBody
      : toProvider
      ? text.roleBodyProvider
      : text.roleBodyCustomer;
  const confirmLabel =
    action.kind === "block"
      ? busy
        ? text.blocking
        : text.block
      : action.kind === "unblock"
      ? busy
        ? text.unblocking
        : text.unblock
      : busy
      ? text.changingRole
      : toProvider
      ? text.makeProvider
      : text.makeCustomer;
  const danger = action.kind === "block";

  const server = serverError ? getManageError(serverError, language) : null;
  const reasonError = localError || (server?.field === "reason" ? server.message : "");
  const generalError = server && server.field !== "reason" ? server.message : "";

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    const { reason: trimmed, errorKey } = validateAccountReason(reason);
    if (errorKey) {
      setLocalError(text[errorKey]);
      reasonRef.current?.focus();
      return;
    }
    setLocalError("");
    onConfirm({ reason: trimmed, ...(toProvider && businessName.trim() ? { businessName: businessName.trim() } : {}) });
  };

  return (
    <div className={overlayClass} onClick={() => !busy && onCancel()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-action-title"
        aria-describedby="account-action-body"
        data-testid="account-action-dialog"
        className={panelClass}
        onClick={(e) => e.stopPropagation()}
        onSubmit={submit}
        noValidate
      >
        <div className="flex items-start justify-between gap-3">
          <h3 id="account-action-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label={text.cancel}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 disabled:opacity-50"
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>
        <p id="account-action-body" className="text-sm text-gray-600 dark:text-purple-200/80">
          {body}
        </p>
        <p dir="auto" className="text-xs font-bold text-gray-800 dark:text-purple-100">
          {user?.name} · {user?.email}
        </p>

        {toProvider &&
          (existingProfile ? (
            <p dir="auto" className="text-xs text-gray-600 dark:text-purple-200/80">
              {text.keepBusinessName(existingProfile.businessName)}
            </p>
          ) : (
            <div>
              <label htmlFor="account-business-name" className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                {text.businessNameLabel}
              </label>
              <input
                id="account-business-name"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                maxLength={BUSINESS_NAME_MAX}
                disabled={busy}
                dir="auto"
                className={`${inputClass} border-gray-200 dark:border-purple-500/25`}
              />
              <p className="text-[11px] text-gray-500 dark:text-purple-300/70 mt-1">{text.businessNameHint(user?.name || "")}</p>
            </div>
          ))}

        <div>
          <label htmlFor="account-reason" className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
            {text.reasonLabel}
            <span className="text-rose-500 ms-0.5" aria-hidden="true">
              *
            </span>
          </label>
          <textarea
            id="account-reason"
            ref={reasonRef}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (localError) setLocalError("");
            }}
            rows={4}
            dir="auto"
            required
            maxLength={ACCOUNT_REASON_MAX}
            disabled={busy}
            placeholder={text.reasonPlaceholder}
            aria-invalid={reasonError ? true : undefined}
            aria-describedby={reasonError ? "account-reason-error" : undefined}
            className={`${inputClass} resize-y ${reasonError ? "border-red-400 dark:border-rose-400/70" : "border-gray-200 dark:border-purple-500/25"}`}
          />
          <div className="flex justify-between gap-2 mt-1">
            {reasonError ? (
              <p id="account-reason-error" role="alert" className="text-[11px] text-red-500 dark:text-rose-400 font-semibold">
                {reasonError}
              </p>
            ) : (
              <span />
            )}
            <span className="text-[10px] tabular-nums text-gray-400 dark:text-purple-300/50 shrink-0" dir="ltr">
              {text.reasonCount(reason.trim().length)}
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
            data-testid="account-action-confirm"
            className={`sm:flex-1 py-3 rounded-xl text-white text-xs font-bold disabled:opacity-60 ${
              danger ? "bg-rose-600 hover:bg-rose-700" : "bg-gradient-to-r from-[#6036de] to-[#9b2fd9]"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
