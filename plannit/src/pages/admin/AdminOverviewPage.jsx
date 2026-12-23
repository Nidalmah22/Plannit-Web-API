import { useCallback } from "react";
import { Link } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  AdminAsync,
  Badge,
  CountGrid,
  RefreshButton,
  ROLE_BADGE,
  cardClass,
  headingClass,
  useAdminLoad,
} from "../../components/admin/AdminUi";
import { adminApi } from "../../services/adminApi";
import { adminText } from "../../i18n/adminMessages";
import { ADMIN_ROLES, manageText } from "../../i18n/adminManageMessages";
import { BOOKING_STATUSES, bookingStatusClass, bookingText, formatEventDate } from "../../i18n/bookingMessages";
import { formatShortDate } from "../../utils/money";
import { STATUS_BADGE } from "./AdminListingsPage";

const LISTING_ORDER = ["PENDING", "APPROVED", "REJECTED", "DRAFT"];

export const bookingListingTitle = (booking, language) =>
  (language === "ar"
    ? booking.listing.titleAr || booking.listing.titleEn
    : booking.listing.titleEn || booking.listing.titleAr) || "—";

// /admin — live platform statistics (GET /api/admin/overview)
export default function AdminOverviewPage() {
  const { language } = useLanguage();
  const text = manageText(language);
  const review = adminText(language);
  const statuses = bookingText(language).statuses;
  const fetchOverview = useCallback(() => adminApi.overview().then((d) => d.overview), []);
  const load = useAdminLoad(fetchOverview, [fetchOverview]);

  return (
    <AdminLayout
      title={text.overviewTitle}
      subtitle={text.overviewSubtitle}
      actions={<RefreshButton onClick={() => load.reload()} busy={load.state === "loading"} language={language} />}
    >
      <AdminAsync load={load} language={language} rows={4} height="h-28">
        {(o) => (
          <div className="space-y-5">
            {o.listings.PENDING > 0 && (
              <Link
                to="/admin/listings?status=PENDING"
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-4 py-3 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200 text-sm font-bold"
              >
                <span>{text.pendingReview(o.listings.PENDING)}</span>
                <span className="text-xs underline">{text.goToReview}</span>
              </Link>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" data-testid="overview-users">
              <Link to="/admin/users" className={`${cardClass} p-4 hover:border-[#8c3ddd]/50 transition`}>
                <p className="text-xs font-bold text-gray-500 dark:text-purple-300/80">{text.totalUsers}</p>
                <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-1">{o.users.total}</p>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-300 mt-1">{text.newThisWeek(o.users.newLast7Days)}</p>
                {o.users.blocked > 0 && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-300">{text.blockedUsers(o.users.blocked)}</p>
                )}
              </Link>
              {ADMIN_ROLES.map((role) => (
                <Link
                  key={role}
                  to={`/admin/users?role=${role}`}
                  className={`${cardClass} p-4 hover:border-[#8c3ddd]/50 transition`}
                >
                  <p className="text-xs font-bold text-gray-500 dark:text-purple-300/80">{text.rolesPlural[role]}</p>
                  <p className="text-3xl font-extrabold text-gray-900 dark:text-white mt-1">{o.users[role]}</p>
                </Link>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className={`${cardClass} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className={headingClass}>{text.listingsByStatus}</h2>
                  <span className="text-xs font-bold text-gray-500 dark:text-purple-300/80">
                    {text.totalLabel}: {o.listings.total}
                  </span>
                </div>
                <CountGrid
                  items={LISTING_ORDER.map((status) => ({
                    key: status,
                    label: review.tabs[status],
                    value: o.listings[status],
                    className: STATUS_BADGE[status],
                  }))}
                />
                {o.listings.pausedApproved > 0 && (
                  <p className="text-[11px] text-gray-500 dark:text-purple-300/70 mt-3">{text.pausedApproved(o.listings.pausedApproved)}</p>
                )}
              </section>

              <section className={`${cardClass} p-5`}>
                <div className="flex items-center justify-between mb-3">
                  <h2 className={headingClass}>{text.bookingsByStatus}</h2>
                  <span className="text-xs font-bold text-gray-500 dark:text-purple-300/80">
                    {text.totalLabel}: {o.bookings.total}
                  </span>
                </div>
                <CountGrid
                  items={BOOKING_STATUSES.map((status) => ({
                    key: status,
                    label: statuses[status],
                    value: o.bookings[status],
                    className: bookingStatusClass(status),
                  }))}
                />
              </section>
            </div>

            <Link to="/admin/categories" className={`${cardClass} p-4 flex items-center justify-between hover:border-[#8c3ddd]/50 transition`}>
              <span className="text-sm font-bold text-gray-700 dark:text-purple-100">{text.activeCategories}</span>
              <span className="text-sm font-extrabold text-gray-900 dark:text-white">
                {o.categories.active} <span className="text-xs font-semibold text-gray-500 dark:text-purple-300/70">{text.ofTotal(o.categories.total)}</span>
              </span>
            </Link>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className={`${cardClass} p-5`}>
                <h2 className={headingClass}>{text.recentRegistrations}</h2>
                {o.recentUsers.length === 0 ? (
                  <p className="text-xs text-gray-500">{text.noRecentUsers}</p>
                ) : (
                  <ul className="divide-y divide-gray-100 dark:divide-purple-500/15">
                    {o.recentUsers.map((u) => (
                      <li key={u.id}>
                        <Link to={`/admin/users/${u.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                          <span className="min-w-0">
                            <span dir="auto" className="block text-sm font-bold text-gray-900 dark:text-white truncate">{u.name}</span>
                            <span className="block text-[11px] text-gray-500 dark:text-purple-300/70 truncate">{u.email}</span>
                          </span>
                          <span className="text-end shrink-0 space-y-1">
                            <Badge className={ROLE_BADGE[u.role]}>{text.roles[u.role]}</Badge>
                            <span className="block text-[11px] text-gray-400">{formatShortDate(u.createdAt, language)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className={`${cardClass} p-5`}>
                <h2 className={headingClass}>{text.recentBookings}</h2>
                {o.recentBookings.length === 0 ? (
                  <p className="text-xs text-gray-500">{text.noRecentBookings}</p>
                ) : (
                  <ul className="divide-y divide-gray-100 dark:divide-purple-500/15">
                    {o.recentBookings.map((b) => (
                      <li key={b.id}>
                        <Link to={`/admin/bookings/${b.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                          <span className="min-w-0">
                            <span dir="auto" className="block text-sm font-bold text-gray-900 dark:text-white truncate">
                              {bookingListingTitle(b, language)}
                            </span>
                            <span dir="auto" className="block text-[11px] text-gray-500 dark:text-purple-300/70 truncate">
                              {b.customer?.name || "—"} → {b.provider.businessName} · {formatEventDate(b.eventDate, language)}
                            </span>
                          </span>
                          <span className="text-end shrink-0 space-y-1">
                            <Badge className={bookingStatusClass(b.status)}>{statuses[b.status]}</Badge>
                            <span className="block text-[11px] text-gray-400">{formatShortDate(b.updatedAt, language)}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}
      </AdminAsync>
    </AdminLayout>
  );
}
