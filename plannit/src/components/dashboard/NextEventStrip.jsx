import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { dashboardApi } from "../../services/dashboardApi";
import { countdownLabel, dashboardText } from "../../i18n/dashboardMessages";
import { formatEventDate } from "../../utils/eventDates";
import { CalendarIcon, ChevronRightIcon } from "../Icons";

/**
 * Small "Your next event" strip for the Home page (GET /api/dashboard).
 * Renders nothing while loading, on error, or when the user has no events,
 * so the existing Home layout is unchanged for new users.
 */
export default function NextEventStrip() {
  const { language } = useLanguage();
  const navigate = useNavigate();
  const text = dashboardText(language);
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    dashboardApi
      .getDashboard()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch(() => {
        // Optional strip: stay hidden if the backend is unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const events = data?.events;
  if (!events || events.total === 0) return null;

  const next = events.next;
  const more = next ? Math.max(0, events.upcoming - 1) : 0;

  return (
    <section className="mb-8">
      <button
        type="button"
        onClick={() => navigate(next ? `/events/${next.id}` : "/events")}
        className="w-full text-start bg-white dark:bg-[#150c2e]/90 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-purple-500/20 flex items-center gap-4 hover:shadow-md hover:border-purple-200 dark:hover:border-fuchsia-400/40 transition"
      >
        <div className="w-11 h-11 bg-purple-50 dark:bg-purple-500/20 rounded-2xl flex items-center justify-center text-[#8c3ddd] dark:text-fuchsia-300 shrink-0">
          <CalendarIcon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] uppercase font-bold tracking-wider text-[#8c3ddd] dark:text-fuchsia-300">
            {text.stripLabel}
          </p>
          {next ? (
            <>
              <p dir="auto" className="font-extrabold text-sm text-gray-900 dark:text-white truncate">
                {next.title}
              </p>
              <p className="text-xs text-gray-500 dark:text-purple-200/75 truncate">
                {formatEventDate(next.date, language)} ·{" "}
                <span className="font-bold text-[#8c3ddd] dark:text-fuchsia-300">{countdownLabel(next.date, text)}</span>
                {more > 0 && <> · {text.stripMore(more)}</>}
              </p>
            </>
          ) : (
            <p className="text-xs text-gray-500 dark:text-purple-200/75">{text.stripNoDate(events.total)}</p>
          )}
        </div>
        <ChevronRightIcon className="w-5 h-5 text-[#8c3ddd] dark:text-fuchsia-300 shrink-0 rtl:rotate-180" />
      </button>
    </section>
  );
}
