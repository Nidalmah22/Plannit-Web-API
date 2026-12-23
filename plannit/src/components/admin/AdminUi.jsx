// src/components/admin/AdminUi.jsx
// Small shared pieces of the admin pages (Phase P5): cards, loading / error / empty states,
// pagination, a search form, badges and a data-loading hook with stale-response protection.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BackIcon, RefreshIcon, SearchIcon } from "../Icons";
import { getManageError, manageText } from "../../i18n/adminManageMessages";

export const cardClass =
  "bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 shadow-sm";
export const headingClass = "text-xs font-extrabold uppercase tracking-wide text-gray-500 dark:text-purple-300/80 mb-2";
const softButton =
  "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold disabled:opacity-60";

export const ROLE_BADGE = {
  CUSTOMER: "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
  PROVIDER: "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300",
  ADMIN: "bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-500/20 dark:text-fuchsia-300",
};

/**
 * Loads data with fetcher(); reload() runs it again. A response that arrives after a newer
 * request started is ignored, so fast filter changes never show older results.
 * -> { data, state: "loading" | "ready" | "error", error, reload, setData }
 */
export function useAdminLoad(fetcher, deps) {
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading");
  const [error, setError] = useState(null);
  const requestId = useRef(0);

  const reload = useCallback(async ({ silent = false } = {}) => {
    const id = ++requestId.current;
    if (!silent) setState("loading");
    try {
      const result = await fetcher();
      if (id !== requestId.current) return;
      setData(result);
      setState("ready");
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err);
      setState("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    reload();
    return () => {
      requestId.current += 1; // ignore anything still in flight after unmount / change
    };
  }, [reload]);

  return { data, state, error, reload, setData };
}

export function RefreshButton({ onClick, busy, language }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} className={softButton}>
      <RefreshIcon className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />
      {manageText(language).refresh}
    </button>
  );
}

export function LoadingState({ language, rows = 3, height = "h-20" }) {
  return (
    <div role="status" aria-label={manageText(language).loading} className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={`${cardClass} ${height} animate-pulse`} />
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry, language }) {
  const text = manageText(language);
  return (
    <div className={`${cardClass} p-6 text-center space-y-3`}>
      <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400">
        {getManageError(error, language).message}
      </p>
      <button type="button" onClick={onRetry} className={softButton}>
        <RefreshIcon className="w-4 h-4" />
        {text.retry}
      </button>
    </div>
  );
}

export function EmptyState({ message }) {
  return (
    <div className={`${cardClass} p-8 text-center`}>
      <p className="text-sm font-bold text-gray-600 dark:text-purple-200">{message}</p>
    </div>
  );
}

/** Loading / error / content switch for a useAdminLoad result */
export function AdminAsync({ load, language, rows, height, children }) {
  // (a silent reload keeps state "ready", so the current content stays visible)
  if (load.state === "loading" || !load.data) {
    if (load.state === "error") return <ErrorState error={load.error} onRetry={() => load.reload()} language={language} />;
    return <LoadingState language={language} rows={rows} height={height} />;
  }
  if (load.state === "error") return <ErrorState error={load.error} onRetry={() => load.reload()} language={language} />;
  return children(load.data);
}

export function Pagination({ page, totalPages, onPage, language }) {
  const text = manageText(language);
  if (!totalPages || totalPages <= 1) return null;
  const button =
    "px-4 py-2 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 disabled:opacity-40";
  return (
    <nav className="flex items-center justify-between gap-3 mt-5" aria-label={text.pageOf(page, totalPages)}>
      <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1} className={button}>
        {text.previous}
      </button>
      <span className="text-xs text-gray-500 dark:text-purple-300/70">{text.pageOf(page, totalPages)}</span>
      <button type="button" onClick={() => onPage(page + 1)} disabled={page >= totalPages} className={button}>
        {text.next}
      </button>
    </nav>
  );
}

/** Search box that applies on submit (Enter or the button) */
export function SearchForm({ value, onSearch, placeholder, language, id = "admin-search" }) {
  const text = manageText(language);
  const [draft, setDraft] = useState(value || "");
  useEffect(() => setDraft(value || ""), [value]);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        onSearch(draft.trim());
      }}
      className="flex gap-2 flex-1 min-w-[14rem]"
    >
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <div className="relative flex-1">
        <SearchIcon className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-gray-400 pointer-events-none" />
        <input
          id={id}
          type="search"
          value={draft}
          maxLength={100}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          dir="auto"
          className="w-full ps-9 pe-3 py-2.5 rounded-xl bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]"
        />
      </div>
      <button type="submit" className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold">
        {text.search}
      </button>
      {value && (
        <button
          type="button"
          onClick={() => {
            setDraft("");
            onSearch("");
          }}
          className="px-3 py-2.5 rounded-xl text-xs font-bold text-gray-500 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-white/5"
        >
          {text.clear}
        </button>
      )}
    </form>
  );
}

/** Filter chips: options [{ value, label, count? }] */
export function FilterChips({ options, value, onChange, label }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value || "all"}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
              selected
                ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
            }`}
          >
            {option.label}
            {option.count != null && (
              <span className={`text-[11px] px-2 py-0.5 rounded-full ${selected ? "bg-white/20" : "bg-gray-100 dark:bg-white/10"}`}>
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function Badge({ className, children }) {
  return <span className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${className}`}>{children}</span>;
}

export function InfoRow({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-gray-50 dark:border-purple-500/10 last:border-0">
      <dt className="text-xs text-gray-500 dark:text-purple-300/70 shrink-0">{label}</dt>
      <dd dir="auto" className="text-xs font-semibold text-gray-900 dark:text-white text-end break-words min-w-0">
        {children}
      </dd>
    </div>
  );
}

export function BackLink({ to, label }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-purple-200/80 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 mb-4"
    >
      <BackIcon className="w-4 h-4 rtl:rotate-180" />
      {label}
    </Link>
  );
}

/** Count tiles, e.g. per status: items [{ key, label, value, className? }] */
export function CountGrid({ items }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {items.map((item) => (
        <div key={item.key} className={`rounded-xl px-3 py-2.5 ${item.className || "bg-gray-50 dark:bg-white/5"}`}>
          <p className="text-lg font-extrabold leading-none">{item.value}</p>
          <p className="text-[11px] font-semibold mt-1 opacity-80">{item.label}</p>
        </div>
      ))}
    </div>
  );
}

/** Reads ?page= as a positive integer */
export const pageFromParams = (params) => Math.max(1, Number.parseInt(params.get("page"), 10) || 1);

/** Returns a copy of the search params with the given keys set (empty values removed) */
export function withParams(params, changes) {
  const next = new URLSearchParams(params);
  for (const [key, value] of Object.entries(changes)) {
    if (value === undefined || value === null || value === "") next.delete(key);
    else next.set(key, String(value));
  }
  return next;
}
