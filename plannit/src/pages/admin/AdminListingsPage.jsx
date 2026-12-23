import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import AdminLayout from "../../components/admin/AdminLayout";
import { ImageIcon, PinIcon, RefreshIcon, UsersIcon } from "../../components/Icons";
import { adminApi } from "../../services/adminApi";
import { ADMIN_PAGE_SIZE, ADMIN_STATUSES, adminText, getAdminError } from "../../i18n/adminMessages";
import { manageText } from "../../i18n/adminManageMessages";
import { SearchForm, withParams } from "../../components/admin/AdminUi";
import { categoryName, listingLocation, listingPrice, listingTitle } from "../../i18n/providerMessages";
import { formatShortDate } from "../../utils/money";
import { handleImgError } from "../../utils/images";

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 shadow-sm";

export const STATUS_BADGE = {
  DRAFT: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-purple-100",
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  REJECTED: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

const EMPTY_COUNTS = { DRAFT: 0, PENDING: 0, APPROVED: 0, REJECTED: 0, ALL: 0 };
// Review tabs, then every listing
const TABS = [...ADMIN_STATUSES, "ALL"];
const ID_RE = /^[A-Za-z0-9_-]{1,50}$/;

// /admin/listings?status=PENDING&page=1 — the review queue (real data from GET /api/admin/listings).
// status=ALL shows every listing; q, categoryId, city and providerId filter the list.
export default function AdminListingsPage() {
  const { language } = useLanguage();
  const text = adminText(language);
  const [searchParams, setSearchParams] = useSearchParams();

  const manage = manageText(language);
  const status = TABS.includes(searchParams.get("status")) ? searchParams.get("status") : "PENDING";
  const page = Math.max(1, Number.parseInt(searchParams.get("page"), 10) || 1);
  const q = (searchParams.get("q") || "").slice(0, 100);
  const city = (searchParams.get("city") || "").slice(0, 100);
  const categoryId = ID_RE.test(searchParams.get("categoryId") || "") ? searchParams.get("categoryId") : "";
  const providerId = ID_RE.test(searchParams.get("providerId") || "") ? searchParams.get("providerId") : "";
  const providerName = searchParams.get("providerName") || "";
  const filtered = Boolean(q || city || categoryId || providerId);

  // Every category (active or not) for the filter
  const [categories, setCategories] = useState([]);
  useEffect(() => {
    let active = true;
    adminApi
      .listCategories()
      .then((d) => active && setCategories(d.categories))
      .catch(() => {}); // the filter is optional; the list still works without it
    return () => {
      active = false;
    };
  }, []);
  const [cityDraft, setCityDraft] = useState(city);
  useEffect(() => setCityDraft(city), [city]);
  const setFilters = (changes) => setSearchParams(withParams(searchParams, { ...changes, page: "" }));

  const [listings, setListings] = useState([]);
  const [meta, setMeta] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [error, setError] = useState(null); // ApiError, translated when rendered
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setState("loading");
    try {
      const result = await adminApi.listListings({ status, page, limit: ADMIN_PAGE_SIZE, q, city, categoryId, providerId });
      if (id !== requestId.current) return; // a newer request superseded this one
      // Past the last page (e.g. after listings were reviewed): go to the last existing page
      if (result.meta && result.meta.totalPages > 0 && page > result.meta.totalPages) {
        setSearchParams(withParams(searchParams, { page: result.meta.totalPages }), { replace: true });
        return;
      }
      setListings(result.listings);
      setMeta(result.meta);
      setState("ready");
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err);
      setState("error");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, page, q, city, categoryId, providerId]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = { ...EMPTY_COUNTS, ...(meta?.counts || {}) };
  const totalPages = meta?.totalPages || 0;

  const selectStatus = (next) => setSearchParams(withParams(searchParams, { status: next, page: "1" }));
  const goToPage = (next) => setSearchParams(withParams(searchParams, { page: next }));

  const refreshButton = (
    <button
      type="button"
      onClick={load}
      disabled={state === "loading"}
      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold disabled:opacity-60"
    >
      <RefreshIcon className={`w-4 h-4 ${state === "loading" ? "animate-spin" : ""}`} />
      {text.refresh}
    </button>
  );

  return (
    <AdminLayout title={text.queueTitle} subtitle={text.queueSubtitle} actions={refreshButton}>
      {/* Status tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1" role="tablist" aria-label={text.statusLabel}>
        {TABS.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={status === s}
            onClick={() => selectStatus(s)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold whitespace-nowrap transition ${
              status === s
                ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
            }`}
          >
            {s === "ALL" ? manage.allStatuses : text.tabs[s]}
            {meta && (
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full ${
                  status === s ? "bg-white/20" : "bg-gray-100 dark:bg-white/10"
                }`}
              >
                {counts[s]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Search and filters */}
      <div className="flex flex-col lg:flex-row gap-2.5 mb-5">
        <SearchForm
          id="listing-search"
          value={q}
          placeholder={manage.listingsSearch}
          language={language}
          onSearch={(value) => setFilters({ q: value })}
        />
        <div className="flex gap-2">
          <label htmlFor="listing-category" className="sr-only">
            {manage.category}
          </label>
          <select
            id="listing-category"
            value={categoryId}
            onChange={(e) => setFilters({ categoryId: e.target.value })}
            className="flex-1 lg:w-48 px-3 py-2.5 rounded-xl bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-sm text-gray-900 dark:text-white"
          >
            <option value="">{manage.anyCategory}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {categoryName(c, language)}
                {c.isActive ? "" : ` (${manage.inactive})`}
              </option>
            ))}
          </select>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFilters({ city: cityDraft.trim() });
            }}
          >
            <label htmlFor="listing-city" className="sr-only">
              {manage.cityFilter}
            </label>
            <input
              id="listing-city"
              type="search"
              value={cityDraft}
              maxLength={100}
              dir="auto"
              placeholder={manage.cityFilter}
              onChange={(e) => setCityDraft(e.target.value)}
              onBlur={() => cityDraft.trim() !== city && setFilters({ city: cityDraft.trim() })}
              className="w-32 px-3 py-2.5 rounded-xl bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-sm text-gray-900 dark:text-white"
            />
          </form>
        </div>
      </div>
      {providerId && (
        <p className="mb-4 inline-flex items-center gap-2 text-xs font-bold rounded-full px-3 py-1.5 bg-purple-50 text-[#8c3ddd] dark:bg-purple-500/15 dark:text-fuchsia-200">
          <span dir="auto">{manage.providerFilter(providerName || providerId)}</span>
          <button
            type="button"
            onClick={() => setFilters({ providerId: "", providerName: "" })}
            aria-label={manage.removeFilter}
            className="underline"
          >
            {manage.removeFilter}
          </button>
        </p>
      )}

      {state === "loading" && (
        <div role="status" aria-label={text.loading} className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`${cardClass} h-28 animate-pulse`} />
          ))}
        </div>
      )}

      {state === "error" && (
        <div className={`${cardClass} p-6 text-center space-y-3`}>
          <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400">
            {error ? getAdminError(error, language).message : text.loadError}
          </p>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
          >
            <RefreshIcon className="w-4 h-4" />
            {text.retry}
          </button>
        </div>
      )}

      {state === "ready" && listings.length === 0 && (
        <div className={`${cardClass} p-8 text-center space-y-2`}>
          <h2 className="font-extrabold text-gray-900 dark:text-white">
            {filtered || status === "ALL" ? manage.noResults : text.empty[status]}
          </h2>
          {status === "PENDING" && !filtered && <p className="text-xs text-gray-500 dark:text-purple-200/75">{text.emptyHint}</p>}
        </div>
      )}

      {state === "ready" && listings.length > 0 && (
        <>
          <p className="text-xs text-gray-500 dark:text-purple-300/70 mb-3">{text.total(meta?.total ?? listings.length)}</p>
          <ul className="space-y-3">
            {listings.map((listing) => {
              const title = listingTitle(listing, language);
              const cover = listing.images?.[0]?.url;
              const missing = listing.completeness?.missing || [];
              return (
                <li key={listing.id}>
                  <Link
                    to={`/admin/listings/${listing.id}`}
                    className={`${cardClass} flex flex-col sm:flex-row gap-4 p-3 sm:p-4 hover:border-[#8c3ddd]/50 dark:hover:border-fuchsia-400/40 transition group`}
                  >
                    <div className="w-full sm:w-40 h-36 sm:h-28 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br from-[#190a40] via-[#5b21e6] to-[#a21caf] flex items-center justify-center text-white/60">
                      {cover ? (
                        <img src={cover} alt="" onError={handleImgError} className="w-full h-full object-cover" />
                      ) : (
                        <ImageIcon className="w-7 h-7" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${STATUS_BADGE[listing.status]}`}>
                          {text.status[listing.status]}
                        </span>
                        <span className="text-[11px] font-bold text-[#8c3ddd] dark:text-fuchsia-300">
                          {categoryName(listing.category, language)}
                        </span>
                        {listing.status === "APPROVED" && !listing.isAvailable && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-purple-200">
                            {manage.paused}
                          </span>
                        )}
                        {listing.status === "PENDING" && missing.length > 0 && (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                            {text.incomplete(missing.length)}
                          </span>
                        )}
                      </div>
                      <h2 dir="auto" className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white truncate">
                        {title}
                      </h2>
                      <p dir="auto" className="text-xs text-gray-600 dark:text-purple-200/80 truncate">
                        {text.by(listing.provider?.businessName || "—")}
                      </p>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-purple-200/70">
                        <span dir="auto" className="inline-flex items-center gap-1">
                          <PinIcon className="w-3.5 h-3.5 shrink-0" />
                          {listingLocation(listing, language)}
                        </span>
                        <span className="font-bold text-[#8c3ddd] dark:text-fuchsia-300">{listingPrice(listing, language)}</span>
                        {listing.capacity != null && (
                          <span className="inline-flex items-center gap-1">
                            <UsersIcon className="w-3.5 h-3.5" />
                            {listing.capacity}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-400 dark:text-purple-300/60">
                        {listing.reviewedAt && listing.status !== "PENDING"
                          ? text.reviewedOn(formatShortDate(listing.reviewedAt, language))
                          : text.submittedOn(formatShortDate(listing.updatedAt, language))}
                      </p>
                    </div>
                    <span className="self-end sm:self-center shrink-0 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold group-hover:bg-purple-100 dark:group-hover:bg-purple-500/25">
                      {listing.status === "PENDING" ? text.open : text.view}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {totalPages > 1 && (
            <nav className="flex items-center justify-between gap-3 mt-5" aria-label={text.pageOf(page, totalPages)}>
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 disabled:opacity-40"
              >
                {text.previous}
              </button>
              <span className="text-xs text-gray-500 dark:text-purple-300/70">{text.pageOf(page, totalPages)}</span>
              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page >= totalPages}
                className="px-4 py-2 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 disabled:opacity-40"
              >
                {text.next}
              </button>
            </nav>
          )}
        </>
      )}
    </AdminLayout>
  );
}
