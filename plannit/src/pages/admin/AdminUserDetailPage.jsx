import { useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { useAppData } from "../../context/AppDataContext";
import AccountActionDialog from "../../components/admin/AccountActionDialog";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  AdminAsync,
  BackLink,
  Badge,
  CountGrid,
  EmptyState,
  InfoRow,
  ROLE_BADGE,
  cardClass,
  headingClass,
  useAdminLoad,
} from "../../components/admin/AdminUi";
import { adminApi } from "../../services/adminApi";
import { adminText } from "../../i18n/adminMessages";
import { getManageError, manageText } from "../../i18n/adminManageMessages";
import { BOOKING_STATUSES, bookingStatusClass, bookingText, formatEventDate } from "../../i18n/bookingMessages";
import { formatShortDate } from "../../utils/money";
import { STATUS_BADGE } from "./AdminListingsPage";
import { bookingListingTitle } from "./AdminOverviewPage";

const ACTIVE_BADGE = "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300";
const BLOCKED_BADGE = "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300";
const timeOf = (value, language) =>
  value
    ? new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
    : "";

// /admin/users/:userId — account details (GET /api/admin/users/:userId), with block / unblock
// and role changes for customer and provider accounts (never for administrators)
export default function AdminUserDetailPage() {
  const { userId } = useParams();
  const { language } = useLanguage();
  const text = manageText(language);
  const review = adminText(language);
  const statuses = bookingText(language).statuses;
  const fetchUser = useCallback(() => adminApi.getUser(userId).then((d) => d.user), [userId]);
  const load = useAdminLoad(fetchUser, [fetchUser]);
  const notFound = load.state === "error" && getManageError(load.error, language).kind === "notFound";
  const { pushToast } = useAppData();

  const [action, setAction] = useState(null); // { kind: "block" | "unblock" | "role", role? }
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null); // shown in the dialog
  const [banner, setBanner] = useState(null); // shown on the page after a refused action

  const openAction = (next) => {
    setBanner(null);
    setActionError(null);
    setAction(next);
  };

  const runAction = async ({ reason, businessName }) => {
    if (busy || !action) return;
    setBusy(true);
    setActionError(null);
    try {
      if (action.kind === "block") await adminApi.blockUser(userId, reason);
      else if (action.kind === "unblock") await adminApi.unblockUser(userId, reason);
      else await adminApi.changeUserRole(userId, { role: action.role, reason, businessName });
      // Only after the backend confirmed it
      pushToast(
        action.kind === "block" ? text.blockedToast : action.kind === "unblock" ? text.unblockedToast : text.roleChangedToast,
        "success"
      );
      setAction(null);
      await load.reload({ silent: true });
    } catch (err) {
      const { kind } = getManageError(err, language);
      if (["alreadyDone", "openBookings", "protected", "notFound"].includes(kind)) {
        // Nothing changed; show why on the page and refresh what is shown
        setAction(null);
        setBanner(err);
        await load.reload({ silent: true });
      } else {
        setActionError(err); // e.g. reason or network: stay in the dialog, keep the text
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminLayout title={load.data?.name || text.usersTitle} subtitle={load.data?.email}>
      <BackLink to="/admin/users" label={text.usersTitle} />
      {notFound ? (
        <EmptyState message={text.notFound} />
      ) : (
        <AdminAsync load={load} language={language} rows={2} height="h-40">
          {(u) => (
            <div className="space-y-4">
              {banner && (
                <p role="alert" className="text-xs font-semibold rounded-xl px-3.5 py-2.5 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                  {getManageError(banner, language).message}
                </p>
              )}

              <section className={`${cardClass} p-5`} data-testid="account-status">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <h2 className={headingClass}>{text.accountStatus}</h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={u.isBlocked ? BLOCKED_BADGE : ACTIVE_BADGE}>
                        {u.isBlocked ? text.statusBlocked : text.statusActive}
                      </Badge>
                      <Badge className={ROLE_BADGE[u.role]}>{text.roles[u.role]}</Badge>
                    </div>
                    {u.isBlocked && (
                      <dl className="text-xs">
                        <InfoRow label={text.blockedSince}>{timeOf(u.blockedAt, language)}</InfoRow>
                        <InfoRow label={text.blockReason}>{u.blockedReason || text.none}</InfoRow>
                      </dl>
                    )}
                  </div>
                  {u.manageable ? (
                    <div className="flex flex-wrap gap-2" aria-label={text.manageHeading}>
                      {u.isBlocked ? (
                        <button
                          type="button"
                          onClick={() => openAction({ kind: "unblock" })}
                          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          {text.unblock}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openAction({ kind: "block" })}
                          className="px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-bold"
                        >
                          {text.block}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openAction({ kind: "role", role: u.role === "PROVIDER" ? "CUSTOMER" : "PROVIDER" })}
                        className="px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
                      >
                        {u.role === "PROVIDER" ? text.makeCustomer : text.makeProvider}
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-gray-500 dark:text-purple-300/70 max-w-xs">{text.adminProtected}</p>
                  )}
                </div>
              </section>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className={`${cardClass} p-5`}>
                  <div className="flex items-center justify-between mb-2">
                    <h2 className={headingClass}>{text.accountHeading}</h2>
                    <Badge className={ROLE_BADGE[u.role]}>{text.roles[u.role]}</Badge>
                  </div>
                  <dl>
                    <InfoRow label={text.name}>{u.name}</InfoRow>
                    <InfoRow label={text.email}>{u.email}</InfoRow>
                    <InfoRow label={text.phone}>{u.phone || text.none}</InfoRow>
                    <InfoRow label={text.city}>{u.city || text.none}</InfoRow>
                    <InfoRow label={text.joined}>{formatShortDate(u.createdAt, language)}</InfoRow>
                    <InfoRow label={text.lastUpdated}>{formatShortDate(u.updatedAt, language)}</InfoRow>
                    <InfoRow label={text.passwordChanged}>
                      {u.passwordChangedAt ? formatShortDate(u.passwordChangedAt, language) : text.never}
                    </InfoRow>
                  </dl>
                </section>

                <section className={`${cardClass} p-5 space-y-4`}>
                  <h2 className={headingClass}>{text.activityHeading}</h2>
                  <dl>
                    <InfoRow label={text.events}>{u.eventsCount}</InfoRow>
                    <InfoRow label={text.bookingsSent}>{u.bookingsSent.total}</InfoRow>
                  </dl>
                  {u.provider && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p dir="auto" className="text-sm font-extrabold text-[#8c3ddd] dark:text-fuchsia-300">{u.provider.businessName}</p>
                        <Link to={`/admin/providers/${u.provider.id}`} className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 underline">
                          {text.viewProvider}
                        </Link>
                      </div>
                      <p className="text-[11px] font-bold text-gray-500 dark:text-purple-300/70">{text.listings}</p>
                      <CountGrid
                        items={["PENDING", "APPROVED", "REJECTED", "DRAFT"].map((s) => ({
                          key: s,
                          label: review.tabs[s],
                          value: u.provider.listings[s],
                          className: STATUS_BADGE[s],
                        }))}
                      />
                      <p className="text-[11px] font-bold text-gray-500 dark:text-purple-300/70">{text.bookingsReceived}</p>
                      <CountGrid
                        items={BOOKING_STATUSES.map((s) => ({
                          key: s,
                          label: statuses[s],
                          value: u.provider.bookingsReceived[s],
                          className: bookingStatusClass(s),
                        }))}
                      />
                    </div>
                  )}
                </section>
              </div>

              {u.recentBookings.length > 0 && (
                <section className={`${cardClass} p-5`}>
                  <h2 className={headingClass}>{text.recentRequests}</h2>
                  <ul className="divide-y divide-gray-100 dark:divide-purple-500/15">
                    {u.recentBookings.map((b) => (
                      <li key={b.id}>
                        <Link to={`/admin/bookings/${b.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:opacity-80">
                          <span dir="auto" className="text-sm font-bold text-gray-900 dark:text-white truncate">
                            {bookingListingTitle(b, language)} · {formatEventDate(b.eventDate, language)}
                          </span>
                          <Badge className={bookingStatusClass(b.status)}>{statuses[b.status]}</Badge>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className={`${cardClass} p-5`} data-testid="account-audit">
                <h2 className={headingClass}>{text.auditHeading}</h2>
                {u.auditLog.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-purple-300/70">{text.noAudit}</p>
                ) : (
                  <ol className="space-y-3">
                    {u.auditLog.map((entry) => (
                      <li key={entry.id} className="text-xs border-s-2 border-purple-100 dark:border-purple-500/25 ps-3">
                        <p className="font-bold text-gray-900 dark:text-white">
                          {text.auditActions[entry.action] || entry.action}
                          {entry.action === "USER_ROLE_CHANGED" && entry.details?.fromRole && (
                            <span className="font-semibold text-gray-600 dark:text-purple-200">
                              {" "}
                              · {text.roleChange(text.roles[entry.details.fromRole], text.roles[entry.details.toRole])}
                            </span>
                          )}
                        </p>
                        <p dir="auto" className="text-gray-700 dark:text-purple-100 mt-0.5 break-words">{entry.reason}</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          <span dir="auto">{text.auditBy(entry.actorName)}</span> · {timeOf(entry.createdAt, language)}
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              <AccountActionDialog
                action={action}
                user={u}
                language={language}
                busy={busy}
                serverError={actionError}
                onConfirm={runAction}
                onCancel={() => {
                  if (busy) return;
                  setAction(null);
                  setActionError(null);
                }}
              />
            </div>
          )}
        </AdminAsync>
      )}
    </AdminLayout>
  );
}
