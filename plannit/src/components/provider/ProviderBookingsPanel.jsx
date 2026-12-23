import { useEffect, useState } from "react";
import { useAppData } from "../../context/AppDataContext";
import { CalendarIcon, CheckIcon, PhoneIcon, RefreshIcon, UserIcon, UsersIcon } from "../Icons";
import {
  BookingListEmpty,
  BookingListError,
  BookingListSkeleton,
  BookingStatusBadge,
  BookingStatusFilter,
  LoadMoreButton,
  bookingCardClass,
} from "../bookings/BookingUi";
import { bookingAnchorId, highlightClass, useBookingHighlight } from "../bookings/useBookingHighlight";
import { useBookingList } from "../bookings/useBookingList";
import { providerBookingsApi } from "../../services/bookingsApi";
import {
  BOOKING_LIMITS,
  bookingText,
  fieldMessage,
  formatEventDate,
  formatTimestamp,
  getBookingError,
  validateProviderResponse,
} from "../../i18n/bookingMessages";

const fetchIncoming = (params) => providerBookingsApi.list(params);

const titleOf = (listing, language) =>
  (language === "ar" ? listing.titleAr || listing.titleEn : listing.titleEn || listing.titleAr) || "—";

/**
 * Incoming booking requests for the signed-in provider's listings (GET /api/provider/bookings).
 * The backend returns only this provider's requests and never the customer's email; this panel
 * shows the customer's name, the request details and the phone the customer chose to share.
 * onCountsChange(counts) reports the per-status counts (for the dashboard tab label).
 */
export default function ProviderBookingsPanel({ language, onCountsChange }) {
  const text = bookingText(language);
  const { pushToast } = useAppData();
  const [statusFilter, setStatusFilter] = useState("");
  const list = useBookingList(fetchIncoming, statusFilter);
  const highlightId = useBookingHighlight(list.bookings);
  const [notice, setNotice] = useState(null); // raw error after a stale action

  useEffect(() => {
    if (list.meta?.counts) onCountsChange?.(list.meta.counts);
  }, [list.meta, onCountsChange]);

  // Called by a card after its action; returns the raw error the card should show, if any
  const respond = async (booking, decision, response) => {
    try {
      if (decision === "ACCEPTED") await providerBookingsApi.accept(booking.id, response);
      else await providerBookingsApi.decline(booking.id, response);
      setNotice(null);
      pushToast(decision === "ACCEPTED" ? text.acceptedToast : text.declinedToast, "success");
      await list.reload({ quiet: true });
      return null;
    } catch (err) {
      const { kind } = getBookingError(err, language);
      if (kind === "changed" || kind === "notFound") {
        // Cancelled by the customer, already answered elsewhere, date passed, listing deleted...
        setNotice(err);
        await list.reload({ quiet: true });
        return null;
      }
      return err;
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <BookingStatusFilter value={statusFilter} counts={list.counts} onChange={setStatusFilter} language={language} />
        <button
          type="button"
          onClick={() => list.reload()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
        >
          <RefreshIcon className="w-4 h-4" />
          {text.refresh}
        </button>
      </div>

      {notice && (
        <p role="alert" className="text-xs font-semibold rounded-xl px-3.5 py-2.5 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
          {getBookingError(notice, language).message}
        </p>
      )}

      {list.state === "loading" ? (
        <BookingListSkeleton label={text.providerLoading} />
      ) : list.state === "error" ? (
        <BookingListError
          title={text.providerLoadError}
          message={getBookingError(list.error, language).message}
          onRetry={() => list.reload()}
          retryLabel={text.retry}
        />
      ) : list.bookings.length === 0 ? (
        <BookingListEmpty message={statusFilter ? text.emptyStatus : text.providerEmptyAll} />
      ) : (
        <>
          <ul className="space-y-4">
            {list.bookings.map((booking) => (
              <li
                key={`${booking.id}-${booking.status}`}
                id={bookingAnchorId(booking.id)}
                className={highlightClass(highlightId === booking.id)}
              >
                <IncomingBookingCard booking={booking} language={language} onRespond={respond} />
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
    </div>
  );
}

function IncomingBookingCard({ booking, language, onRespond }) {
  const text = bookingText(language);
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(null); // "ACCEPTED" | "DECLINED" | null
  const [replyError, setReplyError] = useState(null); // validation key
  const [actionError, setActionError] = useState(null); // raw backend error

  const pending = booking.status === "PENDING";

  const act = async (decision) => {
    if (busy) return;
    const invalid = validateProviderResponse(reply);
    setReplyError(invalid);
    setActionError(null);
    if (invalid) return;
    setBusy(decision);
    const err = await onRespond(booking, decision, reply.trim() || undefined);
    // On success the list reloads and this card is replaced; keep state only on failure
    if (err) {
      setActionError(err);
      setBusy(null);
    }
  };

  const backend = actionError ? getBookingError(actionError, language) : null;
  const replyMessage = replyError ? fieldMessage(replyError, language) : backend?.fields?.response || "";
  const generalError = backend && !backend.fields?.response ? backend.message : "";
  const cannotAcceptNote = pending && !booking.canAccept
    ? booking.listing.isDeleted
      ? text.listingDeletedNote
      : text.dateRemovedNote
    : "";

  return (
    <article className={`${bookingCardClass} p-5 space-y-3`}>
      <div className="flex flex-wrap items-center gap-2">
        <BookingStatusBadge status={booking.status} language={language} />
        <span className="text-[11px] text-gray-400 dark:text-purple-300/60">
          {text.sentOn(formatTimestamp(booking.createdAt, language))}
        </span>
      </div>

      <div className="space-y-1">
        <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white break-words">
          {titleOf(booking.listing, language)}
        </h3>
        {booking.listing.isDeleted && (
          <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">{text.listingRemoved}</p>
        )}
        <p className="text-xs font-semibold text-gray-600 dark:text-purple-200 flex items-center gap-1.5">
          <UserIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
          <span className="sr-only">{text.customer}: </span>
          {booking.customer?.name || "—"}
        </p>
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
        {booking.contactPhone ? (
          <a
            href={`tel:${booking.contactPhone.replace(/[^\d+]/g, "")}`}
            className="inline-flex items-center gap-1.5 text-[#8c3ddd] dark:text-fuchsia-300 hover:underline"
            title={text.customerPhone}
          >
            <PhoneIcon className="w-3.5 h-3.5" />
            <span dir="ltr">{booking.contactPhone}</span>
          </a>
        ) : (
          <span className="text-gray-400 dark:text-purple-300/60 font-normal">{text.noPhoneShared}</span>
        )}
      </div>

      <div className="rounded-xl bg-gray-50 dark:bg-white/5 px-3.5 py-2.5">
        <p className="text-[11px] font-bold text-gray-400 dark:text-purple-300/60 mb-0.5">{text.customerMessage}</p>
        <p className="text-xs text-gray-700 dark:text-purple-100 whitespace-pre-line break-words">{booking.message}</p>
      </div>

      {booking.providerResponse && (
        <div className="rounded-xl bg-purple-50 dark:bg-purple-500/15 px-3.5 py-2.5">
          <p className="text-[11px] font-bold text-[#8c3ddd] dark:text-fuchsia-300 mb-0.5">{text.yourReply}</p>
          <p className="text-xs text-gray-700 dark:text-purple-100 whitespace-pre-line break-words">{booking.providerResponse}</p>
        </div>
      )}

      {pending && booking.canDecline && (
        <div className="space-y-2 pt-1">
          <label htmlFor={`reply-${booking.id}`} className="text-xs font-bold text-gray-700 dark:text-purple-200 block">
            {text.replyLabel}
          </label>
          <textarea
            id={`reply-${booking.id}`}
            rows="2"
            maxLength={BOOKING_LIMITS.RESPONSE_MAX}
            value={reply}
            disabled={Boolean(busy)}
            onChange={(e) => {
              setReply(e.target.value);
              if (replyError) setReplyError(null);
            }}
            placeholder={text.replyPlace}
            aria-invalid={Boolean(replyMessage)}
            className="w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/30 rounded-xl p-3 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd] resize-none"
          />
          {replyMessage && <p className="text-[11px] font-semibold text-red-500 dark:text-rose-400">{replyMessage}</p>}
          {cannotAcceptNote && (
            <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">{cannotAcceptNote}</p>
          )}
          {generalError && (
            <p role="alert" className="text-xs font-semibold text-red-500 dark:text-rose-400">
              {generalError}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {booking.canAccept && (
              <button
                type="button"
                onClick={() => act("ACCEPTED")}
                disabled={Boolean(busy)}
                aria-busy={busy === "ACCEPTED"}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition disabled:opacity-60"
              >
                <CheckIcon className="w-4 h-4" />
                {busy === "ACCEPTED" ? text.accepting : text.accept}
              </button>
            )}
            <button
              type="button"
              onClick={() => act("DECLINED")}
              disabled={Boolean(busy)}
              aria-busy={busy === "DECLINED"}
              className="px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-bold transition disabled:opacity-60"
            >
              {busy === "DECLINED" ? text.declining : text.decline}
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
