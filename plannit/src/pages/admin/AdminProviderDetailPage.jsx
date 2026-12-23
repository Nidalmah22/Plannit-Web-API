import { useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  AdminAsync,
  BackLink,
  Badge,
  CountGrid,
  EmptyState,
  InfoRow,
  cardClass,
  headingClass,
  useAdminLoad,
} from "../../components/admin/AdminUi";
import { adminApi } from "../../services/adminApi";
import { adminText } from "../../i18n/adminMessages";
import { getManageError, manageText } from "../../i18n/adminManageMessages";
import { BOOKING_STATUSES, bookingStatusClass, bookingText } from "../../i18n/bookingMessages";
import { categoryName, listingTitle } from "../../i18n/providerMessages";
import { formatShortDate } from "../../utils/money";
import { STATUS_BADGE } from "./AdminListingsPage";

// /admin/providers/:providerId — business profile, owner account and all listings
export default function AdminProviderDetailPage() {
  const { providerId } = useParams();
  const { language } = useLanguage();
  const text = manageText(language);
  const review = adminText(language);
  const statuses = bookingText(language).statuses;
  const fetchProvider = useCallback(() => adminApi.getProvider(providerId).then((d) => d.provider), [providerId]);
  const load = useAdminLoad(fetchProvider, [fetchProvider]);
  const notFound = load.state === "error" && getManageError(load.error, language).kind === "notFound";

  return (
    <AdminLayout title={load.data?.businessName || text.providersTitle} subtitle={load.data?.user?.email}>
      <BackLink to="/admin/providers" label={text.providersTitle} />
      {notFound ? (
        <EmptyState message={text.notFound} />
      ) : (
        <AdminAsync load={load} language={language} rows={2} height="h-40">
          {(p) => (
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className={`${cardClass} p-5`}>
                  <h2 className={headingClass}>{text.profileHeading}</h2>
                  <dl>
                    <InfoRow label={text.business}>{p.businessName}</InfoRow>
                    <InfoRow label={text.owner}>
                      <Link to={`/admin/users/${p.user.id}`} className="underline text-[#8c3ddd] dark:text-fuchsia-300">
                        {p.user.name}
                      </Link>
                    </InfoRow>
                    <InfoRow label={text.email}>{p.user.email}</InfoRow>
                    <InfoRow label={text.phone}>{p.phone || text.none}</InfoRow>
                    <InfoRow label={text.city}>{p.city || text.none}</InfoRow>
                    <InfoRow label={text.address}>{p.address || text.none}</InfoRow>
                    <InfoRow label={text.joined}>{formatShortDate(p.createdAt, language)}</InfoRow>
                  </dl>
                  {p.description && (
                    <p dir="auto" className="mt-3 text-xs text-gray-600 dark:text-purple-200/80 whitespace-pre-line">{p.description}</p>
                  )}
                </section>

                <section className={`${cardClass} p-5 space-y-3`}>
                  <h2 className={headingClass}>{text.listings}</h2>
                  <CountGrid
                    items={["PENDING", "APPROVED", "REJECTED", "DRAFT"].map((s) => ({
                      key: s,
                      label: review.tabs[s],
                      value: p.listingCounts[s],
                      className: STATUS_BADGE[s],
                    }))}
                  />
                  <h2 className={headingClass}>{text.bookingsReceived}</h2>
                  <CountGrid
                    items={BOOKING_STATUSES.map((s) => ({
                      key: s,
                      label: statuses[s],
                      value: p.bookings[s],
                      className: bookingStatusClass(s),
                    }))}
                  />
                </section>
              </div>

              <section className={`${cardClass} p-5`}>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <h2 className={headingClass}>{text.providerListings}</h2>
                  {p.listings.length > 0 && (
                    <Link
                      to={`/admin/listings?status=ALL&providerId=${p.id}&providerName=${encodeURIComponent(p.businessName)}`}
                      className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 underline"
                    >
                      {text.openInListings}
                    </Link>
                  )}
                </div>
                {p.listings.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-purple-300/70">{text.noListings}</p>
                ) : (
                  <ul className="divide-y divide-gray-100 dark:divide-purple-500/15">
                    {p.listings.map((l) => (
                      <li key={l.id}>
                        <Link to={`/admin/listings/${l.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:opacity-80">
                          <span className="min-w-0">
                            <span dir="auto" className="block text-sm font-bold text-gray-900 dark:text-white truncate">
                              {listingTitle(l, language)}
                            </span>
                            <span className="block text-[11px] text-gray-500 dark:text-purple-300/70">
                              {categoryName(l.category, language)} · {text.bookingsCount(l.bookingsCount)} · {formatShortDate(l.updatedAt, language)}
                            </span>
                          </span>
                          <span className="flex gap-1.5 shrink-0">
                            <Badge className={STATUS_BADGE[l.status]}>{review.status[l.status]}</Badge>
                            {l.status === "APPROVED" && (
                              <Badge
                                className={
                                  l.isAvailable
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                                    : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-purple-200"
                                }
                              >
                                {l.isAvailable ? text.live : text.paused}
                              </Badge>
                            )}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              {(p.user.isBlocked || p.user.role !== "PROVIDER") && (
                <p className="text-xs font-semibold rounded-xl px-3.5 py-2.5 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                  {p.user.isBlocked ? text.statusBlocked : text.roles[p.user.role]} · {text.hiddenListingsNote}
                </p>
              )}
            </div>
          )}
        </AdminAsync>
      )}
    </AdminLayout>
  );
}
