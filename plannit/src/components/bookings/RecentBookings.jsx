import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarIcon, ChevronRightIcon, RefreshIcon, UsersIcon } from "../Icons";
import { BookingStatusBadge } from "./BookingUi";
import { bookingsApi, providerBookingsApi } from "../../services/bookingsApi";
import { bookingText, formatEventDate, getBookingError } from "../../i18n/bookingMessages";

const PREVIEW_SIZE = 4;

const titleOf = (listing, language) =>
  (language === "ar" ? listing.titleAr || listing.titleEn : listing.titleEn || listing.titleAr) || "—";

/**
 * The latest real booking requests on the account page.
 * Customers: their own requests (GET /api/bookings), "View all" -> /bookings.
 * Providers: incoming requests (GET /api/provider/bookings), "View all" -> /provider.
 * Other roles: nothing. onTotal(total) reports the total count for the stats row.
 */
export default function RecentBookings({ role, language, onTotal }) {
  const text = bookingText(language);
  const isCustomer = role === "customer";
  const isProvider = role === "provider";
  const [bookings, setBookings] = useState([]);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!isCustomer && !isProvider) return;
    setState("loading");
    setError(null);
    try {
      const api = isCustomer ? bookingsApi : providerBookingsApi;
      const { data, meta } = await api.list({ limit: PREVIEW_SIZE });
      setBookings(data.bookings || []);
      onTotal?.(meta?.total ?? 0);
      setState("ready");
    } catch (err) {
      setError(err);
      setState("error");
    }
  }, [isCustomer, isProvider, onTotal]);

  useEffect(() => {
    load();
  }, [load]);

  if (!isCustomer && !isProvider) return null;

  const allLink = isCustomer ? "/bookings" : "/provider?tab=requests";

  return (
    <section className="space-y-3">
      <div className="flex justify-between items-center pt-2">
        <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
          {isCustomer ? text.myBookingsTitle : text.providerTitle}
        </h3>
        <Link
          to={allLink}
          className="text-[#8c3ddd] dark:text-fuchsia-300 text-xs sm:text-sm font-bold hover:underline flex items-center gap-1"
        >
          {text.all}
          <ChevronRightIcon className="w-4 h-4 rtl:rotate-180" />
        </Link>
      </div>

      {state === "loading" ? (
        <div role="status" aria-label={text.loading} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-gray-100 dark:bg-white/10 animate-pulse" />
          ))}
        </div>
      ) : state === "error" ? (
        <div role="alert" className="bg-white dark:bg-[#150c2e]/90 rounded-2xl p-6 text-center border border-gray-100 dark:border-purple-500/20 space-y-2">
          <p className="text-xs font-semibold text-gray-600 dark:text-purple-200">{getBookingError(error, language).message}</p>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
          >
            <RefreshIcon className="w-4 h-4" />
            {text.retry}
          </button>
        </div>
      ) : bookings.length === 0 ? (
        <div className="bg-white dark:bg-[#150c2e]/90 rounded-2xl p-8 text-center border border-gray-100 dark:border-purple-500/20 space-y-3">
          <p className="text-xs text-gray-500 dark:text-purple-200/75">{isCustomer ? text.emptyAll : text.providerEmptyAll}</p>
          {isCustomer && (
            <Link to="/explore" className="inline-flex text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline">
              {text.browseListings}
            </Link>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {bookings.map((b) => (
            <li key={b.id}>
              <Link
                to={allLink}
                className="block bg-white dark:bg-[#150c2e]/90 rounded-2xl shadow-sm border border-gray-100 dark:border-purple-500/20 p-4 hover:shadow-md transition space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <BookingStatusBadge status={b.status} language={language} />
                </div>
                <p className="font-extrabold text-sm text-gray-900 dark:text-white truncate">{titleOf(b.listing, language)}</p>
                <p className="text-xs text-gray-500 dark:text-purple-200/75 truncate">
                  {isCustomer ? b.provider.businessName : b.customer?.name}
                </p>
                <p className="text-xs text-gray-500 dark:text-purple-200/75 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <CalendarIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-300" />
                    {formatEventDate(b.eventDate, language)}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <UsersIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-300" />
                    {text.guests(b.guestCount)}
                  </span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
