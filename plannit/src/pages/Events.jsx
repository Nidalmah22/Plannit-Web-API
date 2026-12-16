import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import EventFormModal from "../components/events/EventFormModal";
import { CalendarIcon, ChevronRightIcon, PinIcon, PlusIcon } from "../components/Icons";
import { eventsApi } from "../services/eventsApi";
import { EVENT_TYPES, eventText, getEventErrorMessage } from "../i18n/eventMessages";
import { formatEventDate, relativeDayLabel } from "../utils/eventDates";

// Up to 100 events are loaded at once (the backend maximum per page).
const PAGE_LIMIT = 100;

const pillClass = (active) =>
  `px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
    active
      ? "bg-[#8c3ddd] text-white shadow-cosmic"
      : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
  }`;

export default function Events() {
  const { language } = useLanguage();
  const { pushToast } = useAppData();
  const navigate = useNavigate();
  const text = eventText(language);

  const [when, setWhen] = useState("upcoming"); // "upcoming" | "past" | "all"
  const [type, setType] = useState("all");
  const [events, setEvents] = useState([]);
  const [status, setStatus] = useState("loading"); // "loading" | "ready" | "error"
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const location = useLocation();

  // Open the create form when arriving from a "Create an event" link (e.g. the Dashboard),
  // then clear that state so a refresh or back navigation does not reopen it.
  useEffect(() => {
    if (location.state?.openCreate) {
      setFormOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, location.pathname, navigate]);

  // Load events whenever a filter changes
  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    setError("");

    eventsApi
      .list({
        when: when === "all" ? undefined : when,
        type: type === "all" ? undefined : type,
        limit: PAGE_LIMIT,
      })
      .then((data) => {
        if (cancelled) return;
        setEvents(data.events || []);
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
    // language is left out on purpose: switching language should not refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [when, type, reloadKey]);

  const handleCreated = useCallback(
    (event) => {
      setFormOpen(false);
      pushToast(text.toastCreated, "success");
      navigate(`/events/${event.id}`);
    },
    [navigate, pushToast, text.toastCreated]
  );

  const isFiltered = when !== "all" || type !== "all";

  return (
    <AppShell title={text.eventsTitle} subtitle={text.eventsDesc}>
      {/* Mobile subtitle */}
      <p className="md:hidden text-xs text-gray-500 dark:text-purple-200/75 font-medium mb-4">
        {text.eventsDesc}
      </p>

      {/* Toolbar: time filter + create button */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
          {[
            { id: "upcoming", label: text.filterUpcoming },
            { id: "past", label: text.filterPast },
            { id: "all", label: text.filterAll },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setWhen(item.id)}
              className={pillClass(when === item.id)}
              aria-pressed={when === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic hover:opacity-95 transition"
        >
          <PlusIcon className="w-4 h-4" />
          {text.newEvent}
        </button>
      </div>

      {/* Type filter */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-5 scrollbar-hide">
        <button
          type="button"
          onClick={() => setType("all")}
          className={pillClass(type === "all")}
          aria-pressed={type === "all"}
        >
          {text.allTypes}
        </button>
        {EVENT_TYPES.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setType(item)}
            className={pillClass(type === item)}
            aria-pressed={type === item}
          >
            {text.types[item]}
          </button>
        ))}
      </div>

      {/* Loading */}
      {status === "loading" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5" role="status" aria-label={text.loading}>
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 animate-pulse"
            />
          ))}
        </div>
      )}

      {/* Error */}
      {status === "error" && (
        <div className="bg-white dark:bg-[#150c2e]/90 border border-red-100 dark:border-rose-500/30 rounded-3xl p-8 text-center max-w-lg mx-auto my-6">
          <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400 mb-4">
            {error}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            {text.retry}
          </button>
        </div>
      )}

      {/* Empty state */}
      {status === "ready" && events.length === 0 && (
        <div className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center max-w-lg mx-auto my-6">
          <div className="w-14 h-14 mx-auto rounded-full bg-purple-50 dark:bg-purple-500/20 flex items-center justify-center mb-4">
            <CalendarIcon className="w-7 h-7 text-[#8c3ddd] dark:text-fuchsia-300" />
          </div>
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white mb-1.5">
            {isFiltered ? text.emptyFilteredTitle : text.emptyTitle}
          </h3>
          <p className="text-xs text-gray-500 dark:text-purple-200/75 mb-5 leading-relaxed">
            {isFiltered ? text.emptyFilteredDesc : text.emptyDesc}
          </p>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            {isFiltered ? text.newEvent : text.createFirst}
          </button>
        </div>
      )}

      {/* Event cards */}
      {status === "ready" && events.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {events.map((event) => {
            const relative = relativeDayLabel(event.date, text);
            return (
              <button
                key={event.id}
                type="button"
                onClick={() => navigate(`/events/${event.id}`)}
                className="text-start bg-white dark:bg-[#150c2e]/90 rounded-2xl shadow-sm border border-gray-100 dark:border-purple-500/20 hover:shadow-lg hover:border-purple-200 dark:hover:border-purple-400/40 transition p-5 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-purple-50 text-[#8c3ddd] dark:bg-purple-500/20 dark:text-fuchsia-200">
                    {text.types[event.eventType] || event.eventType}
                  </span>
                  <ChevronRightIcon className="w-4 h-4 text-gray-300 dark:text-purple-300/50 rtl:rotate-180 shrink-0 mt-1" />
                </div>

                <h3 className="font-extrabold text-base text-gray-900 dark:text-white leading-snug break-words">
                  {event.title}
                </h3>

                <div className="space-y-1.5 text-xs text-gray-500 dark:text-purple-200/75">
                  <p className="flex items-center gap-1.5">
                    <CalendarIcon className="w-4 h-4 shrink-0" />
                    {event.date ? (
                      <span>
                        {formatEventDate(event.date, language)}
                        {relative && (
                          <span className="ms-1.5 font-bold text-[#8c3ddd] dark:text-fuchsia-300">
                            · {relative}
                          </span>
                        )}
                      </span>
                    ) : (
                      <span className="italic">{text.noDate}</span>
                    )}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <PinIcon className="w-4 h-4 shrink-0" />
                    {event.location ? (
                      <span className="truncate">{event.location}</span>
                    ) : (
                      <span className="italic">{text.noLocation}</span>
                    )}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <EventFormModal
        open={formOpen}
        event={null}
        onClose={() => setFormOpen(false)}
        onSaved={handleCreated}
      />
    </AppShell>
  );
}
