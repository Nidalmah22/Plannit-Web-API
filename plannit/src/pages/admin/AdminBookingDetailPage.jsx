import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  AdminAsync,
  BackLink,
  Badge,
  EmptyState,
  InfoRow,
  cardClass,
  headingClass,
  useAdminLoad,
} from "../../components/admin/AdminUi";
import { adminApi } from "../../services/adminApi";
import { adminText } from "../../i18n/adminMessages";
import { getManageError, manageText } from "../../i18n/adminManageMessages";
import { bookingStatusClass, bookingText, formatEventDate, formatTimestamp } from "../../i18n/bookingMessages";
import { bookingListingTitle } from "./AdminOverviewPage";

const timeOf = (value, language) =>
  value
    ? new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "";

// /admin/bookings/:bookingId — read-only details and history (GET /api/admin/bookings/:bookingId)
export default function AdminBookingDetailPage() {
  const { bookingId } = useParams();
  const { language } = useLanguage();
  const text = manageText(language);
  const review = adminText(language);
  const statuses = bookingText(language).statuses;
  const fetchBooking = useCallback(() => adminApi.getBooking(bookingId).then((d) => d.booking), [bookingId]);
  const load = useAdminLoad(fetchBooking, [fetchBooking]);
  const notFound = load.state === "error" && getManageError(load.error, language).kind === "notFound";

  return (
    <AdminLayout
      title={load.data ? bookingListingTitle(load.data, language) : text.bookingsTitle}
      subtitle={text.readOnlyNote}
    >
      <BackLink to="/admin/bookings" label={text.bookingsTitle} />
      {notFound ? (
        <EmptyState message={text.notFound} />
      ) : (
        <AdminAsync load={load} language={language} rows={2} height="h-40">
          {(b) => (
            <div className="space-y-4" data-testid="admin-booking-detail">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className={`${cardClass} p-5`}>
                  <div className="flex items-center justify-between mb-2">
                    <h2 className={headingClass}>{text.details}</h2>
                    <Badge className={bookingStatusClass(b.status)}>{statuses[b.status]}</Badge>
                  </div>
                  <dl>
                    <InfoRow label={text.listing}>
                      {b.listing.isDeleted ? (
                        <span>
                          {bookingListingTitle(b, language)} ({text.listingRemoved})
                        </span>
                      ) : (
                        <Link to={`/admin/listings/${b.listing.id}`} className="underline text-[#8c3ddd] dark:text-fuchsia-300">
                          {bookingListingTitle(b, language)}
                        </Link>
                      )}
                    </InfoRow>
                    {b.listingState && (
                      <InfoRow label={text.listingState}>
                        {review.status[b.listingState.status]}
                        {b.listingState.status === "APPROVED" && !b.listingState.isAvailable ? ` · ${text.paused}` : ""}
                      </InfoRow>
                    )}
                    <InfoRow label={text.provider}>
                      {b.provider.profileId ? (
                        <Link to={`/admin/providers/${b.provider.profileId}`} className="underline text-[#8c3ddd] dark:text-fuchsia-300">
                          {b.provider.businessName}
                        </Link>
                      ) : (
                        b.provider.businessName
                      )}
                    </InfoRow>
                    <InfoRow label={text.customer}>
                      {b.customer ? (
                        <Link to={`/admin/users/${b.customer.id}`} className="underline text-[#8c3ddd] dark:text-fuchsia-300">
                          {b.customer.name}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </InfoRow>
                    <InfoRow label={text.email}>{b.customer?.email || "—"}</InfoRow>
                    <InfoRow label={text.eventDate}>{formatEventDate(b.eventDate, language)}</InfoRow>
                    <InfoRow label={text.guests}>{b.guestCount}</InfoRow>
                    <InfoRow label={text.contactPhone}>{b.contactPhone || text.notShared}</InfoRow>
                    <InfoRow label={text.requested}>{formatTimestamp(b.createdAt, language)}</InfoRow>
                  </dl>
                </section>

                <section className={`${cardClass} p-5 space-y-4`}>
                  <div>
                    <h2 className={headingClass}>{text.historyHeading}</h2>
                    <ol className="space-y-2.5 border-s-2 border-purple-100 dark:border-purple-500/25 ps-4">
                      {b.history.map((h) => (
                        <li key={`${h.event}-${h.at}`} className="relative">
                          <span className="absolute -start-[1.35rem] top-1 w-2.5 h-2.5 rounded-full bg-[#8c3ddd] dark:bg-fuchsia-400" />
                          <p className="text-xs font-bold text-gray-900 dark:text-white">{text.history[h.event] || h.event}</p>
                          <p className="text-[11px] text-gray-500 dark:text-purple-300/70">{timeOf(h.at, language)}</p>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <h2 className={headingClass}>{text.notificationsHeading}</h2>
                    {b.notifications.length === 0 ? (
                      <p className="text-xs text-gray-500 dark:text-purple-300/70">{text.noNotifications}</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {b.notifications.map((n) => (
                          <li key={`${n.type}-${n.createdAt}`} className="text-xs text-gray-700 dark:text-purple-100">
                            {text.notificationTypes[n.type] || n.type}{" "}
                            <span className="text-gray-400">
                              · {timeOf(n.createdAt, language)} · {n.isRead ? text.read : text.unread}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              </div>

              <section className={`${cardClass} p-5 space-y-3`}>
                <div>
                  <h2 className={headingClass}>{text.message}</h2>
                  <p dir="auto" className="text-sm text-gray-800 dark:text-purple-100 whitespace-pre-line break-words">{b.message}</p>
                </div>
                <div>
                  <h2 className={headingClass}>{text.providerReply}</h2>
                  <p dir="auto" className="text-sm text-gray-800 dark:text-purple-100 whitespace-pre-line break-words">
                    {b.providerResponse || text.noReply}
                  </p>
                </div>
              </section>

              <p className="text-[11px] text-gray-500 dark:text-purple-300/70">{text.readOnlyNote}</p>
            </div>
          )}
        </AdminAsync>
      )}
    </AdminLayout>
  );
}
