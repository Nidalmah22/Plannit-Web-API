import { useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import AdminLayout from "../../components/admin/AdminLayout";
import {
  AdminAsync,
  Badge,
  EmptyState,
  Pagination,
  RefreshButton,
  SearchForm,
  cardClass,
  pageFromParams,
  useAdminLoad,
  withParams,
} from "../../components/admin/AdminUi";
import { adminApi } from "../../services/adminApi";
import { adminText } from "../../i18n/adminMessages";
import { MANAGE_PAGE_SIZE, manageText } from "../../i18n/adminManageMessages";
import { formatShortDate } from "../../utils/money";
import { STATUS_BADGE } from "./AdminListingsPage";

// /admin/providers?q=&page= — provider business profiles (GET /api/admin/providers)
export default function AdminProvidersPage() {
  const { language } = useLanguage();
  const text = manageText(language);
  const review = adminText(language);
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const page = pageFromParams(params);

  const fetchProviders = useCallback(() => adminApi.listProviders({ q, page, limit: MANAGE_PAGE_SIZE }), [q, page]);
  const load = useAdminLoad(fetchProviders, [fetchProviders]);

  return (
    <AdminLayout
      title={text.providersTitle}
      subtitle={text.providersSubtitle}
      actions={<RefreshButton onClick={() => load.reload()} busy={load.state === "loading"} language={language} />}
    >
      <div className="mb-5">
        <SearchForm
          value={q}
          placeholder={text.providersSearch}
          language={language}
          onSearch={(value) => setParams(withParams(params, { q: value, page: "" }))}
        />
      </div>

      <AdminAsync load={load} language={language}>
        {({ providers, meta }) =>
          providers.length === 0 ? (
            <EmptyState message={text.noResults} />
          ) : (
            <>
              <p className="text-xs text-gray-500 dark:text-purple-300/70 mb-3">{text.results(meta.total)}</p>
              <ul className="space-y-2.5">
                {providers.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/admin/providers/${p.id}`}
                      className={`${cardClass} block p-4 hover:border-[#8c3ddd]/50 dark:hover:border-fuchsia-400/40 transition`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p dir="auto" className="text-sm font-extrabold text-gray-900 dark:text-white truncate">
                            {p.businessName}
                            {p.user.isBlocked && (
                              <Badge className="ms-2 bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">{text.statusBlocked}</Badge>
                            )}
                            {p.user.role !== "PROVIDER" && (
                              <Badge className="ms-2 bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-purple-200">{text.roles[p.user.role]}</Badge>
                            )}
                          </p>
                          <p dir="auto" className="text-xs text-gray-500 dark:text-purple-300/70 truncate">
                            {p.user.name} · {p.user.email}
                            {p.city ? ` · ${p.city}` : ""}
                          </p>
                        </div>
                        <span className="text-[11px] text-gray-400 shrink-0">
                          {text.joined} {formatShortDate(p.createdAt, language)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        <Badge className="bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-purple-100">
                          {text.listings}: {p.listings.total}
                        </Badge>
                        {["APPROVED", "PENDING", "REJECTED", "DRAFT"]
                          .filter((s) => p.listings[s] > 0)
                          .map((s) => (
                            <Badge key={s} className={STATUS_BADGE[s]}>
                              {review.tabs[s]}: {p.listings[s]}
                            </Badge>
                          ))}
                        <Badge className="bg-purple-50 text-[#8c3ddd] dark:bg-purple-500/15 dark:text-fuchsia-200">
                          {text.bookingsCount(p.bookings.total)}
                        </Badge>
                      </div>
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
