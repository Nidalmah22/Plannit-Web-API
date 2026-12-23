import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { useAppData } from "../context/AppDataContext";
import AppShell from "../components/AppShell";
import ConfirmDialog from "../components/events/ConfirmDialog";
import { BriefcaseIcon, CalendarIcon, PhoneIcon, UsersIcon } from "../components/Icons";
import {
  BookingListEmpty,
  BookingListError,
  BookingListSkeleton,
  BookingStatusBadge,
  BookingStatusFilter,
  LoadMoreButton,
  bookingCardClass,
} from "../components/bookings/BookingUi";
import { bookingAnchorId, highlightClass, useBookingHighlight } from "../components/bookings/useBookingHighlight";
import { useBookingList } from "../components/bookings/useBookingList";
import { bookingsApi } from "../services/bookingsApi";
import { bookingText, formatEventDate, formatTimestamp, getBookingError } from "../i18n/bookingMessages";

const fetchMyBookings = (params) => bookingsApi.list(params);

const titleOf = (listing, language) =>
  (language === "ar" ? listing.titleAr || listing.titleEn : listing.titleEn || listing.titleAr) || "—";

// The signed-in customer's booking requests (GET /api/bookings). CUSTOMER role only:
// the route is limited to customers and the backend refuses everyone else.
export default function MyBookingsPage() {
  const { language } = useLanguage();
  const text = bookingText(language);
  const { pushToast } = useAppData();

  const [statusFilter, setStatusFilter] = useState("");
  const list = useBookingList(fetchMyBookings, statusFilter);
  const highlightId = useBookingHighlight(list.bookings);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState(null); // raw, translated when rendering
  const [notice, setNotice] = useState(null); // raw error shown above the list after a stale action

  const closeCancel = useCallback(() => {
    setCancelTarget(null);
    setCancelError(null);
  }, []);

  const confirmCancel = async () => {
    if (!cancelTarget || cancelBusy) return;
    setCancelBusy(true);
    setCancelError(null);
    try {
      await bookingsApi.cancel(cancelTarget.id);
      setCancelTarget(null);
      setNotice(null);
      pushToast(text.cancelled, "success");
      await list.reload({ quiet: true });
    } catch (err) {
      const { kind } = getBookingError(err, language);
      if (kind === "changed" || kind === "notFound") {
        // The request changed meanwhile (e.g. the provider declined it): refresh and explain
        setCancelTarget(null);
        setNotice(err);
        await list.reload({ quiet: true });
      } else {
        setCancelError(err);
      }
    } finally {
      setCancelBusy(false);
    }
  };

  return (
    <AppShell title={text.myBookingsTitle} subtitle={text.myBookingsSubtitle}>
      <div className="mb-5">
        <BookingStatusFilter value={statusFilter} counts={list.counts} onChange={setStatusFilter} language={language} />
      </div>

      {notice && (
        <p role="alert" className="mb-4 text-xs font-semibold rounded-xl px-3.5 py-2.5 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
          {getBookingError(notice, language).message}
        </p>
      )}

      {list.state === "loading" ? (
        <BookingListSkeleton label={text.loading} />
      ) : list.state === "error" ? (
        <BookingListError
          title={text.loadError}
          message={getBookingError(list.error, language).message}
          onRetry={() => list.reload()}
          retryLabel={text.retry}
        />
      ) : list.bookings.length === 0 ? (
        <BookingListEmpty message={statusFilter ? text.emptyStatus : text.emptyAll}>
          <Link
            to="/explore"
            className="inline-flex px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            {text.browseListings}
          </Link>
        </BookingListEmpty>
      ) : (
        <>
          <ul className="space-y-4">
            {list.bookings.map((booking) => (
              <li key={booking.id} id={bookingAnchorId(booking.id)} className={highlightClass(highlightId === booking.id)}>
                <CustomerBookingCard
                  booking={booking}
                  language={language}
                  onCancel={() => {
                    setCancelError(null);
                    setCancelTarget(booking);
                  }}
                />
              </li>
            ))}
          </ul>
          {list.hasMore && (
            <LoadMoreButton
              onClick={list.loadMore}
              busy={list.loadingMore}
              label={text.loadMore}
              busyLabel={text.loadingMore}
              error={list.moreError ? getBookingError(list.moreError, language).message : ""}
            />
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title={text.cancelTitle}
        description={
          cancelTarget
            ? (cancelTarget.status === "ACCEPTED" ? text.cancelAcceptedBody : text.cancelBody)(titleOf(cancelTarget.listing, language))
            : ""
        }
        confirmLabel={text.cancelRequest}
        cancelLabel={text.keepRequest}
        busyLabel={text.cancelling}
        isBusy={cancelBusy}
        error={cancelError ? getBookingError(cancelError, language).message : ""}
        onConfirm={confirmCancel}
        onCancel={closeCancel}
      />
    </AppShell>
  );
}

function CustomerBookingCard({ booking, language, onCancel }) {
  const text = bookingText(language);
  const { listing } = booking;
  const title = titleOf(listing, language);
  return (
    <article className={`${bookingCardClass} p-5 space-y-3`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={booking.status} language={language} />
            <span className="text-[11px] text-gray-400 dark:text-purple-300/60">
              {text.sentOn(formatTimestamp(booking.createdAt, language))}
            </span>
          </div>
          <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white break-words">
            {listing.id && listing.isPublic ? (
              <Link to={`/listings/${encodeURIComponent(listing.id)}`} className="hover:text-[#8c3ddd] dark:hover:text-fuchsia-300">
                {title}
              </Link>
            ) : (
              title
            )}
          </h3>
          <p className="text-xs text-gray-500 dark:text-purple-200/75 flex items-center gap-1.5">
            <BriefcaseIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
            {booking.provider.businessName}
          </p>
          {(listing.isDeleted || !listing.isPublic) && (
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
              {listing.isDeleted ? text.listingRemoved : text.listingUnavailable}
            </p>
          )}
        </div>
        {booking.canCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-bold transition shrink-0"
          >
            {text.cancelRequest}
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-4 text-xs font-semibold text-gray-600 dark:text-purple-200">
        <span className="inline-flex items-center gap-1.5">
          <CalendarIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
          {formatEventDate(booking.eventDate, language)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <UsersIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
          {text.guests(booking.guestCount)}
        </span>
        {booking.contactPhone && (
          <span className="inline-flex items-center gap-1.5" title={text.yourPhone}>
            <PhoneIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
            <span dir="ltr">{booking.contactPhone}</span>
          </span>
        )}
      </div>

      <div className="rounded-xl bg-gray-50 dark:bg-white/5 px-3.5 py-2.5">
        <p className="text-[11px] font-bold text-gray-400 dark:text-purple-300/60 mb-0.5">{text.yourMessage}</p>
        <p className="text-xs text-gray-700 dark:text-purple-100 whitespace-pre-line break-words">{booking.message}</p>
      </div>

      {booking.providerResponse ? (
        <div className="rounded-xl bg-purple-50 dark:bg-purple-500/15 px-3.5 py-2.5">
          <p className="text-[11px] font-bold text-[#8c3ddd] dark:text-fuchsia-300 mb-0.5">{text.providerReply}</p>
          <p className="text-xs text-gray-700 dark:text-purple-100 whitespace-pre-line break-words">{booking.providerResponse}</p>
        </div>
      ) : (
        booking.status === "PENDING" && <p className="text-[11px] text-gray-400 dark:text-purple-300/60">{text.noReplyYet}</p>
      )}
    </article>
  );
}
