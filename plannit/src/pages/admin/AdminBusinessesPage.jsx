import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { useAppData } from "../../context/AppDataContext";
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
import { CreateBusinessDialog } from "../../components/admin/BusinessForms";
import { PlusIcon } from "../../components/Icons";
import { adminApi } from "../../services/adminApi";
import { categoriesApi } from "../../services/categoriesApi";
import { categoryName, listingTitle } from "../../i18n/providerMessages";
import { DIRECTORY_CITIES, businessText } from "../../i18n/adminBusinessMessages";
import { STATUS_BADGE } from "./AdminListingsPage";

// /admin/businesses — businesses listed by PLANNIT with their owner's permission
// (admin-managed, no provider account). Real data from GET /api/admin/businesses.
export default function AdminBusinessesPage() {
  const { language } = useLanguage();
  const text = businessText(language);
  const { pushToast } = useAppData();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") || "";
  const city = DIRECTORY_CITIES.includes(params.get("city")) ? params.get("city") : "";
  const view = params.get("view") || ""; // "" | DRAFT | PENDING | APPROVED | REJECTED | flagged
  const page = pageFromParams(params);

  const [categories, setCategories] = useState([]);
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    let active = true;
    categoriesApi
      .list()
      .then((data) => active && setCategories(data.categories || []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const load = useAdminLoad(
    () =>
      adminApi.listBusinesses({
        q,
        city,
        page,
        limit: 20,
        ...(view === "flagged" ? { flagged: "true" } : view ? { status: view } : {}),
      }),
    [q, city, view, page]
  );
  const counts = load.data?.meta?.counts;

  const views = [
    { value: "", label: text.all, count: counts?.ALL },
    { value: "flagged", label: text.flagged, count: counts?.flagged },
    ...["DRAFT", "PENDING", "APPROVED", "REJECTED"].map((s) => ({ value: s, label: text.statuses[s], count: counts?.[s] })),
  ];
  const cityChips = [{ value: "", label: text.cityAll }, ...DIRECTORY_CITIES.map((c) => ({ value: c, label: text.cities[c] }))];

  return (
    <AdminLayout
      title={text.title}
      subtitle={text.subtitle}
      actions={
        <div className="flex gap-2">
          <RefreshButton onClick={() => load.reload()} busy={load.state === "loading"} language={language} />
          <button
            type="button"
            onClick={() => setCreating(true)}
            data-testid="business-add"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            <PlusIcon className="w-4 h-4" />
            {text.addBusiness}
          </button>
        </div>
      }
    >
      <p className="text-xs text-gray-500 dark:text-purple-200/75 mb-4 max-w-3xl">{text.intro}</p>
      <div className="space-y-3 mb-5">
        <SearchForm
          value={q}
          onSearch={(value) => setParams(withParams(params, { q: value, page: null }))}
          placeholder={text.searchPlaceholder}
          language={language}
          id="business-search"
        />
        <FilterChips options={views} value={view} onChange={(value) => setParams(withParams(params, { view: value, page: null }))} label={text.title} />
        <FilterChips options={cityChips} value={city} onChange={(value) => setParams(withParams(params, { city: value, page: null }))} label={text.city} />
      </div>

      <AdminAsync load={load} language={language} rows={5} height="h-24">
        {({ businesses, meta }) =>
          businesses.length === 0 ? (
            <EmptyState message={text.noBusinesses} />
          ) : (
            <>
              <ul className="space-y-3">
                {businesses.map((business) => {
                  const listing = business.listings[0];
                  return (
                    <li key={business.id} data-testid="business-row" className={`${cardClass} p-4 flex flex-wrap items-center gap-3 justify-between`}>
                      <div className="min-w-0 space-y-1">
                        <p dir="auto" className="font-extrabold text-sm text-gray-900 dark:text-white truncate">
                          {listing ? listingTitle(listing, language) : business.businessName}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-purple-200/70">
                          {[listing?.category ? categoryName(listing.category, language) : null, text.cities[business.city] || business.city, business.phone]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {business.isClaimed ? (
                            <Badge className="bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">{text.claimedBadge}</Badge>
                          ) : listing ? (
                            <Badge className={STATUS_BADGE[listing.status]}>{text.statuses[listing.status]}</Badge>
                          ) : (
                            <Badge className="bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-purple-200">{text.noListing}</Badge>
                          )}
                          {listing?.status === "APPROVED" && !listing.isAvailable && (
                            <Badge className="bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-purple-100">{text.paused}</Badge>
                          )}
                          {business.adminFlags.length > 0 && (
                            <Badge className="bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                              {text.flagsCount(business.adminFlags.length)}
                            </Badge>
                          )}
                          <Badge
                            className={
                              business.consentRecordedAt
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                                : "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                            }
                          >
                            {business.consentRecordedAt ? text.consentOk : text.consentMissing}
                          </Badge>
                        </div>
                      </div>
                      <Link
                        to={`/admin/businesses/${encodeURIComponent(business.id)}`}
                        className="px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
                      >
                        {text.openBusiness}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <Pagination page={meta.page} totalPages={meta.totalPages} onPage={(p) => setParams(withParams(params, { page: p }))} language={language} />
            </>
          )
        }
      </AdminAsync>

      {creating && (
        <CreateBusinessDialog
          language={language}
          categories={categories}
          onClose={() => setCreating(false)}
          onCreate={async (body) => {
            const { business } = await adminApi.createBusiness(body);
            setCreating(false);
            pushToast(text.toastCreated, "success");
            navigate(`/admin/businesses/${encodeURIComponent(business.id)}`);
          }}
        />
      )}
    </AdminLayout>
  );
}
