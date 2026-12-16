import { useCallback, useEffect, useRef, useState } from "react";
import { useAppData } from "../../context/AppDataContext";
import { useLanguage } from "../../context/LanguageContext";
import { guestsApi } from "../../services/guestsApi";
import { RSVP_STATUSES, getGuestErrorMessage, guestText } from "../../i18n/guestMessages";
import GuestFormModal from "./GuestFormModal";
import ConfirmDialog from "./ConfirmDialog";
import { MailIcon, PhoneIcon, PlusIcon, SearchIcon, TrashIcon, UsersIcon, XIcon } from "../Icons";

const SEARCH_DEBOUNCE_MS = 350;
const SEARCH_MAX = 100; // same limit as the backend

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl shadow-sm";

const pillClass = (active) =>
  `px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
    active
      ? "bg-[#8c3ddd] text-white shadow-cosmic"
      : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
  }`;

const rsvpBadgeClass = {
  ACCEPTED: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  PENDING: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  DECLINED: "bg-gray-100 text-gray-600 dark:bg-purple-500/10 dark:text-purple-200/80",
};

// Active colour of each option in the per-guest RSVP switch
const rsvpActiveClass = {
  ACCEPTED: "bg-emerald-500 text-white",
  PENDING: "bg-amber-500 text-white",
  DECLINED: "bg-gray-500 text-white dark:bg-purple-400/60",
};

const EMPTY_SUMMARY = {
  total: 0,
  accepted: 0,
  pending: 0,
  declined: 0,
  acceptedPlusOnes: 0,
  totalPlusOnes: 0,
  expectedAttendees: 0,
  responseRate: 0,
};

// Same order as the backend: name A→Z, then newest first
function compareGuests(a, b) {
  const byName = a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
  if (byName !== 0) return byName;
  return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
}

/**
 * Guests tab of the Event Details page.
 * All counts come from the backend `summary`; the frontend never counts guests itself.
 * Props:
 * - eventId
 * - onSummaryChange(summary): optional, lets EventDetails keep its Overview tab in sync
 */
export default function GuestsTab({ eventId, onSummaryChange }) {
  const { language } = useLanguage();
  const { pushToast } = useAppData();
  const text = guestText(language);

  const [guests, setGuests] = useState([]);
  const [summary, setSummary] = useState(null);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [isFetching, setIsFetching] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const [rsvpFilter, setRsvpFilter] = useState("all"); // "all" | RSVP status
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState(""); // debounced, trimmed value sent to the API

  const [formModal, setFormModal] = useState({ open: false, guest: null });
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

  // Debounce the search box so we don't call the API on every key press
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim().slice(0, SEARCH_MAX)), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Does a guest belong in the list with the current filter and search?
  // (Same rules as the backend: RSVP match + name/email/phone contains, case-insensitive.)
  const matchesFilters = (guest) => {
    if (rsvpFilter !== "all" && guest.rsvpStatus !== rsvpFilter) return false;
    if (search) {
      const needle = search.toLowerCase();
      const fields = [guest.name, guest.email, guest.phone];
      if (!fields.some((value) => value && value.toLowerCase().includes(needle))) return false;
    }
    return true;
  };

  // Load guests + summary (one request) whenever the filter or search changes
  useEffect(() => {
    let cancelled = false;
    setStatus((prev) => (prev === "ready" ? "ready" : "loading"));
    setIsFetching(true);
    setLoadError("");

    guestsApi
      .listGuests(eventId, {
        rsvp: rsvpFilter === "all" ? undefined : rsvpFilter,
        search: search || undefined,
      })
      .then((data) => {
        if (cancelled) return;
        setGuests(data.guests || []);
        applySummary(data.summary);
        setStatus("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(getGuestErrorMessage(err, language));
        setStatus("error");
      })
      .finally(() => {
        if (!cancelled) setIsFetching(false);
      });

    return () => {
      cancelled = true;
    };
    // language is left out on purpose: switching language should not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, rsvpFilter, search, reloadKey, applySummary]);

  const setBusy = (id, busy) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });

  // Replace a guest in the list (or remove it if it no longer matches), keeping server order
  const replaceGuest = (updated) =>
    setGuests((prev) => {
      const others = prev.filter((item) => item.id !== updated.id);
      return matchesFilters(updated) ? [...others, updated].sort(compareGuests) : others;
    });

  // ---- Handlers ----

  const openAdd = () => setFormModal({ open: true, guest: null });
  const closeForm = useCallback(() => setFormModal({ open: false, guest: null }), []);
  const closeDelete = useCallback(() => setDeleteTarget(null), []);

  const handleSaved = (data, mode) => {
    applySummary(data.summary);
    if (mode === "create") {
      if (matchesFilters(data.guest)) setGuests((prev) => [...prev, data.guest].sort(compareGuests));
      pushToast(text.toastAdded, "success");
    } else {
      replaceGuest(data.guest);
      pushToast(text.toastUpdated, "success");
    }
    setFormModal({ open: false, guest: null });
    setActionError("");
  };

  const handleRsvpChange = async (guest, nextStatus) => {
    if (busyIds.has(guest.id) || guest.rsvpStatus === nextStatus) return;
    setBusy(guest.id, true);
    setActionError("");
    try {
      const data = await guestsApi.updateGuest(eventId, guest.id, { rsvpStatus: nextStatus });
      applySummary(data.summary);
      replaceGuest(data.guest);
      pushToast(text.toastRsvp(text.rsvp[data.guest.rsvpStatus] || data.guest.rsvpStatus), "success");
    } catch (err) {
      setActionError(getGuestErrorMessage(err, language));
    } finally {
      setBusy(guest.id, false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      const data = await guestsApi.deleteGuest(eventId, deleteTarget.id);
      applySummary(data.summary);
      setGuests((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      setActionError("");
      pushToast(text.toastDeleted, "success");
    } catch (err) {
      setDeleteError(getGuestErrorMessage(err, language));
    } finally {
      setIsDeleting(false);
    }
  };

  // ---- Loading ----
  if (status === "loading") {
    return (
      <div role="status" aria-label={text.loading} className="space-y-4">
        <div className={`h-44 ${cardClass} animate-pulse`} />
        <div className={`h-12 ${cardClass} animate-pulse`} />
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
  const responseRate = Math.min(100, Math.max(0, Number(counts.responseRate) || 0));
  const isFiltered = rsvpFilter !== "all" || search !== "";

  const stats = [
    { key: "total", label: text.statTotal, value: counts.total, valueClass: "text-gray-900 dark:text-white" },
    {
      key: "accepted",
      label: text.statAccepted,
      value: counts.accepted,
      valueClass: "text-emerald-600 dark:text-emerald-300",
    },
    {
      key: "pending",
      label: text.statPending,
      value: counts.pending,
      valueClass: "text-amber-600 dark:text-amber-300",
    },
    {
      key: "declined",
      label: text.statDeclined,
      value: counts.declined,
      valueClass: "text-gray-500 dark:text-purple-200/80",
    },
  ];

  return (
    <div className="space-y-5">
      {/* Row action error (RSVP change) */}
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
            <div key={stat.key} className="rounded-xl p-3 bg-gray-50 dark:bg-[#1e1240]">
              <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">{stat.label}</p>
              <p className={`text-xl font-extrabold mt-0.5 tabular-nums ${stat.valueClass}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Expected attendees */}
        <div className="flex items-center gap-3 rounded-xl p-3 bg-purple-50 dark:bg-purple-500/15 border border-purple-100 dark:border-purple-500/25">
          <span className="w-10 h-10 rounded-full bg-gradient-to-br from-[#6036de] to-[#c026d3] flex items-center justify-center shrink-0">
            <UsersIcon className="w-5 h-5 text-white" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#6036de] dark:text-fuchsia-200">{text.statExpected}</p>
            <p className="text-xl font-extrabold tabular-nums text-gray-900 dark:text-white leading-tight">
              {counts.expectedAttendees}
            </p>
            <p className="text-[11px] text-gray-500 dark:text-purple-200/70">
              {text.statExpectedHint(counts.accepted, counts.acceptedPlusOnes)}
            </p>
          </div>
        </div>

        {/* Response rate */}
        <div className="space-y-1.5">
          <div
            className="h-2.5 w-full rounded-full bg-gray-100 dark:bg-purple-500/15 overflow-hidden"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={responseRate}
            aria-label={text.responseRate(responseRate)}
          >
            <div
              className="h-full rounded-full transition-all bg-gradient-to-r from-[#6036de] to-[#c026d3]"
              style={{ width: `${responseRate}%` }}
            />
          </div>
          <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/75">
            {text.responseRate(responseRate)}
          </p>
        </div>
      </section>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white">{text.guestsTitle}</h3>
          <p className="text-[11px] text-gray-500 dark:text-purple-200/70">{text.guestCount(counts.total)}</p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic hover:opacity-95 transition"
        >
          <PlusIcon className="w-4 h-4" />
          {text.addGuest}
        </button>
      </div>

      {/* Search + RSVP filter */}
      <div className="space-y-3">
        <div className="relative">
          <SearchIcon className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3.5 text-gray-400 dark:text-purple-300/60 pointer-events-none" />
          <input
            type="search"
            dir="auto"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            maxLength={SEARCH_MAX}
            placeholder={text.searchPlace}
            aria-label={text.searchLabel}
            className="w-full bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 rounded-xl ps-10 pe-10 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd] [&::-webkit-search-cancel-button]:hidden"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label={text.clearSearch}
              title={text.clearSearch}
              className="absolute top-1/2 -translate-y-1/2 end-2.5 p-1 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20"
            >
              <XIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={text.rsvpFilterLabel}>
          {[{ id: "all", label: text.filterAll }, ...RSVP_STATUSES.map((code) => ({ id: code, label: text.rsvp[code] }))].map(
            (item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRsvpFilter(item.id)}
                className={pillClass(rsvpFilter === item.id)}
                aria-pressed={rsvpFilter === item.id}
              >
                {item.label}
              </button>
            )
          )}
          {isFetching && (
            <span role="status" className="text-[11px] font-semibold text-gray-400 dark:text-purple-300/60 animate-pulse">
              {text.searching}
            </span>
          )}
        </div>
      </div>

      {/* Guest list / empty state.
          Names use dir="auto" so text typed in either language keeps its punctuation
          in the right place; emails and phone numbers are always LTR. */}
      {guests.length === 0 ? (
        <div className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center">
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white mb-1.5">
            {isFiltered ? text.emptyFilteredTitle : text.emptyTitle}
          </h3>
          <p className="text-xs text-gray-500 dark:text-purple-200/75 mb-5 leading-relaxed">
            {isFiltered ? text.emptyFilteredDesc : text.emptyDesc}
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            {text.addGuest}
          </button>
        </div>
      ) : (
        <ul className={`space-y-3 transition-opacity ${isFetching ? "opacity-60" : ""}`}>
          {guests.map((guest) => {
            const busy = busyIds.has(guest.id);
            const hasContact = Boolean(guest.email || guest.phone);

            return (
              <li key={guest.id} className={`${cardClass} p-4`}>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p dir="auto" className="text-sm font-extrabold break-words text-gray-900 dark:text-white">
                        {guest.name}
                      </p>
                      {guest.plusOnes > 0 && (
                        <span
                          className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-[#6036de] dark:bg-purple-500/15 dark:text-fuchsia-200"
                          title={text.plusOnesTitle(guest.plusOnes)}
                          aria-label={text.plusOnesTitle(guest.plusOnes)}
                        >
                          <span dir="ltr">{text.plusOnesBadge(guest.plusOnes)}</span>
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                          rsvpBadgeClass[guest.rsvpStatus] || rsvpBadgeClass.PENDING
                        }`}
                      >
                        {text.rsvp[guest.rsvpStatus] || guest.rsvpStatus}
                      </span>
                    </div>

                    {hasContact ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-gray-500 dark:text-purple-200/75">
                        {guest.email && (
                          <span className="inline-flex items-center gap-1.5 min-w-0">
                            <MailIcon className="w-3.5 h-3.5 shrink-0 text-gray-400 dark:text-purple-300/60" />
                            <span dir="ltr" className="break-all">
                              {guest.email}
                            </span>
                          </span>
                        )}
                        {guest.phone && (
                          <span className="inline-flex items-center gap-1.5">
                            <PhoneIcon className="w-3.5 h-3.5 shrink-0 text-gray-400 dark:text-purple-300/60" />
                            <span dir="ltr">{guest.phone}</span>
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-[11px] mt-1.5 font-semibold italic text-gray-400 dark:text-purple-300/60">
                        {text.noContact}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Quick RSVP switch */}
                    <div
                      role="group"
                      aria-label={text.rsvpChangeLabel(guest.name)}
                      className={`inline-flex rounded-xl border border-gray-200 dark:border-purple-500/30 p-0.5 bg-gray-50 dark:bg-[#1e1240] ${
                        busy ? "opacity-50" : ""
                      }`}
                    >
                      {RSVP_STATUSES.map((code) => {
                        const active = guest.rsvpStatus === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => handleRsvpChange(guest, code)}
                            disabled={busy}
                            aria-pressed={active}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition disabled:cursor-not-allowed ${
                              active
                                ? rsvpActiveClass[code]
                                : "text-gray-600 dark:text-purple-200 hover:bg-white dark:hover:bg-purple-500/15"
                            }`}
                          >
                            {text.rsvp[code]}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setFormModal({ open: true, guest })}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-xl border border-gray-200 dark:border-purple-500/30 text-[11px] font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
                    >
                      {text.edit}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError("");
                        setDeleteTarget(guest);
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
              </li>
            );
          })}
        </ul>
      )}

      {/* Modals */}
      <GuestFormModal
        open={formModal.open}
        eventId={eventId}
        guest={formModal.guest}
        onClose={closeForm}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={text.deleteTitle}
        description={deleteTarget ? text.deleteDesc(deleteTarget.name) : ""}
        confirmLabel={text.deleteConfirm}
        cancelLabel={text.cancel}
        busyLabel={text.deleting}
        isBusy={isDeleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={closeDelete}
      />
    </div>
  );
}
