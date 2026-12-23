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
  ROLE_BADGE,
  SearchForm,
  cardClass,
  pageFromParams,
  useAdminLoad,
  withParams,
} from "../../components/admin/AdminUi";
import { adminApi } from "../../services/adminApi";
import { ACCOUNT_STATUSES, ADMIN_ROLES, MANAGE_PAGE_SIZE, manageText } from "../../i18n/adminManageMessages";
import { formatShortDate } from "../../utils/money";

// /admin/users?q=&role=&page= — every account (GET /api/admin/users), view-only
export default function AdminUsersPage() {
  const { language } = useLanguage();
  const text = manageText(language);
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const role = ADMIN_ROLES.includes(params.get("role")) ? params.get("role") : "";
  const status = ACCOUNT_STATUSES.includes(params.get("status")) ? params.get("status") : "";
  const page = pageFromParams(params);

  const fetchUsers = useCallback(
    () => adminApi.listUsers({ q, role, status, page, limit: MANAGE_PAGE_SIZE }),
    [q, role, status, page]
  );
  const load = useAdminLoad(fetchUsers, [fetchUsers]);
  const counts = load.data?.meta?.counts;

  return (
    <AdminLayout
      title={text.usersTitle}
      subtitle={text.usersSubtitle}
      actions={<RefreshButton onClick={() => load.reload()} busy={load.state === "loading"} language={language} />}
    >
      <div className="flex flex-col gap-3 mb-5">
        <SearchForm
          value={q}
          placeholder={text.usersSearch}
          language={language}
          onSearch={(value) => setParams(withParams(params, { q: value, page: "" }))}
        />
        <FilterChips
          label={text.role}
          value={role}
          onChange={(value) => setParams(withParams(params, { role: value, page: "" }))}
          options={[
            { value: "", label: text.all, count: counts?.total },
            ...ADMIN_ROLES.map((r) => ({ value: r, label: text.rolesPlural[r], count: counts?.[r] })),
          ]}
        />
        <FilterChips
          label={text.accountStatus}
          value={status}
          onChange={(value) => setParams(withParams(params, { status: value, page: "" }))}
          options={[
            { value: "", label: text.all },
            ...ACCOUNT_STATUSES.map((s) => ({ value: s, label: text.accountStatuses[s] })),
          ]}
        />
      </div>

      <AdminAsync load={load} language={language}>
        {({ users, meta }) =>
          users.length === 0 ? (
            <EmptyState message={text.noResults} />
          ) : (
            <>
              <p className="text-xs text-gray-500 dark:text-purple-300/70 mb-3">{text.results(meta.total)}</p>
              <ul className="space-y-2.5">
                {users.map((u) => (
                  <li key={u.id}>
                    <Link
                      to={`/admin/users/${u.id}`}
                      className={`${cardClass} flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 p-4 hover:border-[#8c3ddd]/50 dark:hover:border-fuchsia-400/40 transition`}
                    >
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#6036de] to-[#c026d3] text-white font-bold flex items-center justify-center shrink-0">
                        {(u.name || "?").charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p dir="auto" className="text-sm font-extrabold text-gray-900 dark:text-white truncate">{u.name}</p>
                        <p className="text-xs text-gray-500 dark:text-purple-300/70 truncate">{u.email}</p>
                        {u.providerProfile && (
                          <p dir="auto" className="text-xs text-[#8c3ddd] dark:text-fuchsia-300 truncate">{u.providerProfile.businessName}</p>
                        )}
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-1 shrink-0">
                        <span className="flex gap-1.5">
                          {u.isBlocked && (
                            <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">{text.statusBlocked}</Badge>
                          )}
                          <Badge className={ROLE_BADGE[u.role]}>{text.roles[u.role]}</Badge>
                        </span>
                        <span className="text-[11px] text-gray-400">
                          {text.joined} {formatShortDate(u.createdAt, language)}
                        </span>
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
