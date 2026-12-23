import { RefreshIcon } from "../Icons";
import { BOOKING_STATUSES, bookingStatusClass, bookingText } from "../../i18n/bookingMessages";

export const bookingCardClass =
  "bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 shadow-sm";

export function BookingStatusBadge({ status, language }) {
  return (
    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${bookingStatusClass(status)}`}>
      {bookingText(language).statuses[status] || status}
    </span>
  );
}

/** "All" + one chip per status, with counts from the backend (meta.counts) */
export function BookingStatusFilter({ value, counts, onChange, language }) {
  const text = bookingText(language);
  const total = BOOKING_STATUSES.reduce((sum, s) => sum + (counts?.[s] || 0), 0);
  const options = [{ id: "", label: text.all, count: total }].concat(
    BOOKING_STATUSES.map((s) => ({ id: s, label: text.statuses[s], count: counts?.[s] || 0 }))
  );
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide" role="tablist" aria-label={text.all}>
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id || "all"}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
              active
                ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200 hover:border-[#8c3ddd]"
            }`}
          >
            {opt.label} <span className="opacity-75">({opt.count})</span>
          </button>
        );
      })}
    </div>
  );
}

export function BookingListSkeleton({ label }) {
  return (
    <div role="status" aria-label={label} className="space-y-4">
      {[0, 1, 2].map((i) => (
        <div key={i} className={`${bookingCardClass} p-5 space-y-3`}>
          <div className="h-4 w-1/3 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
          <div className="h-3 w-1/2 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
          <div className="h-12 rounded-xl bg-gray-100 dark:bg-white/10 animate-pulse" />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function BookingListError({ title, message, onRetry, retryLabel }) {
  return (
    <div role="alert" className={`${bookingCardClass} p-8 text-center space-y-3`}>
      <p className="text-sm font-bold text-gray-700 dark:text-purple-100">{title}</p>
      {message && <p className="text-xs text-gray-500 dark:text-purple-200/75">{message}</p>}
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
      >
        <RefreshIcon className="w-4 h-4" />
        {retryLabel}
      </button>
    </div>
  );
}

export function BookingListEmpty({ message, children }) {
  return (
    <div className={`${bookingCardClass} p-10 text-center space-y-4`}>
      <p className="text-sm font-bold text-gray-600 dark:text-purple-200">{message}</p>
      {children}
    </div>
  );
}

export function LoadMoreButton({ onClick, busy, label, busyLabel, error }) {
  return (
    <div className="mt-6 flex flex-col items-center gap-2">
      {error && (
        <p role="alert" className="text-xs font-semibold text-red-500 dark:text-rose-400">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-busy={busy}
        className="px-6 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold disabled:opacity-60"
      >
        {busy ? busyLabel : label}
      </button>
    </div>
  );
}
