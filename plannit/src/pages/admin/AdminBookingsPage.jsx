import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  AdminAsync,
  Badge,
  EmptyState,
  FilterChips,
  Pagination,
  RefreshButton,
  SearchForm,
  cardClass,
  pageFromParams,
  useAdminLoad,
  withParams,
} from "../../components/admin/AdminUi";
import { adminApi } from "../../services/adminApi";
import { MANAGE_PAGE_SIZE, manageText } from "../../i18n/adminManageMessages";
import { BOOKING_STATUSES, bookingStatusClass, bookingText, formatEventDate } from "../../i18n/bookingMessages";
import { formatShortDate } from "../../utils/money";
import { bookingListingTitle } from "./AdminOverviewPage";

// /admin/bookings?status=&q=&page= — read-only list of booking requests (GET /api/admin/bookings)
export default function AdminBookingsPage() {
  const { language } = useLanguage();
  const text = manageText(language);
  const statuses = bookingText(language).statuses;
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const status = BOOKING_STATUSES.includes(params.get("status")) ? params.get("status") : "";
  const page = pageFromParams(params);

  const fetchBookings = useCallback(
    () => adminApi.listBookings({ q, status, page, limit: MANAGE_PAGE_SIZE }),
    [q, status, page]
  );
  const load = useAdminLoad(fetchBookings, [fetchBookings]);
  const counts = load.data?.meta?.counts;

  return (
    <AdminLayout
      title={text.bookingsTitle}
      subtitle={text.bookingsSubtitle}
      actions={<RefreshButton onClick={() => load.reload()} busy={load.state === "loading"} language={language} />}
    >
      <div className="flex flex-col gap-3 mb-5">
        <SearchForm
          value={q}
          placeholder={text.bookingsSearch}
          language={language}
          onSearch={(value) => setParams(withParams(params, { q: value, page: "" }))}
        />
        <FilterChips
          label={text.bookingsTitle}
          value={status}
          onChange={(value) => setParams(withParams(params, { status: value, page: "" }))}
          options={[
            { value: "", label: text.all, count: counts?.total },
            ...BOOKING_STATUSES.map((s) => ({ value: s, label: statuses[s], count: counts?.[s] })),
          ]}
        />
      </div>

      <AdminAsync load={load} language={language}>
        {({ bookings, meta }) =>
          bookings.length === 0 ? (
            <EmptyState message={text.noResults} />
          ) : (
            <>
              <p className="text-xs text-gray-500 dark:text-purple-300/70 mb-3">{text.results(meta.total)}</p>
              <ul className="space-y-2.5">
                {bookings.map((b) => (
                  <li key={b.id}>
                    <Link
                      to={`/admin/bookings/${b.id}`}
                      className={`${cardClass} flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 p-4 hover:border-[#8c3ddd]/50 dark:hover:border-fuchsia-400/40 transition`}
                    >
                      <div className="flex-1 min-w-0">
                        <p dir="auto" className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                          {bookingListingTitle(b, language)}
                          {b.listing.isDeleted && (
                            <span className="ms-2 text-[11px] font-semibold text-rose-500">({text.listingRemoved})</span>
                          )}
                        </p>
                        <p dir="auto" className="text-xs text-gray-500 dark:text-purple-300/70 truncate">
                          {text.customer}: {b.customer?.name || "—"} · {text.provider}: {b.provider.businessName}
                        </p>
                        <p className="text-[11px] text-gray-400">
                          {text.eventDate}: {formatEventDate(b.eventDate, language)} · {text.guests}: {b.guestCount} · {text.requested}{" "}
                          {formatShortDate(b.createdAt, language)}
                        </p>
                      </div>
                      <Badge className={`${bookingStatusClass(b.status)} self-start sm:self-center`}>{statuses[b.status]}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                language={language}
                onPage={(next) => setParams(withParams(params, { page: next }))}
              />
            </>
          )
        }
      </AdminAsync>
    </AdminLayout>
  );
}
