import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import { RefreshIcon, SearchIcon, SparklesIcon } from "../components/Icons";
import ListingCard from "../components/marketplace/ListingCard";
import { listingsApi } from "../services/listingsApi";
import { categoriesApi } from "../services/categoriesApi";
import { GOVERNORATES, categoryName, getProviderError } from "../i18n/providerMessages";
import {
  EMPTY_EXPLORE_FILTERS,
  buildListingsQuery,
  exploreText,
  hasActiveFilters,
  matchesListingSearch,
  resolveCategorySlug,
  validateExploreFilters,
} from "../i18n/exploreMessages";

const chipClass = (active) =>
  `px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
    active
      ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
      : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200 hover:border-[#8c3ddd]"
  }`;

const filterInputClass =
  "w-full bg-white dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-3 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]";

const filterLabelClass = "block text-[11px] font-bold text-gray-500 dark:text-purple-200/80 mb-1";

// Public marketplace browsing: only listings the backend returns from GET /api/listings
// (APPROVED, available, active category). Drafts, pending, rejected or paused listings
// never reach this page because the backend never sends them.
export default function Explore() {
  const { categoryId: categoryParam } = useParams();
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const text = exploreText(language);

  // Categories from the database (chips)
  const [categories, setCategories] = useState([]);
  const [categoriesStatus, setCategoriesStatus] = useState("loading"); // loading | ready | error

  // Filters: the form being edited, and the filters applied to the query
  const [filterForm, setFilterForm] = useState(EMPTY_EXPLORE_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_EXPLORE_FILTERS);
  const [filterErrorKey, setFilterErrorKey] = useState(null);

  // Results
  const [listings, setListings] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [loadError, setLoadError] = useState(null); // raw error, translated when rendering
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(null);
  const [query, setQuery] = useState("");
  const requestRef = useRef(0);

  const loadCategories = useCallback(async () => {
    setCategoriesStatus("loading");
    try {
      const data = await categoriesApi.list();
      setCategories(data.categories || []);
      setCategoriesStatus("ready");
    } catch {
      setCategories([]);
      setCategoriesStatus("error");
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Unknown categories in the URL fall back to "all"
  const activeSlug = categoriesStatus === "loading" ? null : resolveCategorySlug(categoryParam, categories);
  const activeCat = activeSlug || "all";

  const loadFirstPage = useCallback(async () => {
    const requestId = ++requestRef.current;
    setStatus("loading");
    setLoadError(null);
    setMoreError(null);
    try {
      const { data, meta: pageMeta } = await listingsApi.searchPage(
        buildListingsQuery({ category: activeSlug, filters: appliedFilters, page: 1 })
      );
      if (requestId !== requestRef.current) return;
      setListings(data.listings || []);
      setMeta(pageMeta);
      setStatus("ready");
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setLoadError(err);
      setStatus("error");
    }
  }, [activeSlug, appliedFilters]);

  useEffect(() => {
    if (categoriesStatus === "loading") return;
    loadFirstPage();
  }, [categoriesStatus, loadFirstPage]);

  const loadMore = async () => {
    if (!meta || loadingMore) return;
    const requestId = requestRef.current;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const { data, meta: pageMeta } = await listingsApi.searchPage(
        buildListingsQuery({ category: activeSlug, filters: appliedFilters, page: meta.page + 1 })
      );
      if (requestId !== requestRef.current) return;
      setListings((prev) => {
        const seen = new Set(prev.map((l) => l.id));
        return [...prev, ...(data.listings || []).filter((l) => !seen.has(l.id))];
      });
      setMeta(pageMeta);
    } catch (err) {
      if (requestId === requestRef.current) setMoreError(err);
    } finally {
      if (requestId === requestRef.current) setLoadingMore(false);
    }
  };

  const applyFilters = (e) => {
    e.preventDefault();
    const { values, errorKey } = validateExploreFilters(filterForm);
    setFilterErrorKey(errorKey);
    if (values) setAppliedFilters(values);
  };

  const clearAll = () => {
    setFilterForm(EMPTY_EXPLORE_FILTERS);
    setAppliedFilters(EMPTY_EXPLORE_FILTERS);
    setFilterErrorKey(null);
    setQuery("");
    navigate("/explore");
  };

  const updateFilter = (field) => (e) => setFilterForm((f) => ({ ...f, [field]: e.target.value }));

  const visible = useMemo(() => listings.filter((l) => matchesListingSearch(l, query)), [listings, query]);
  const filtersActive = hasActiveFilters(appliedFilters) || activeCat !== "all";
  const hasMore = meta ? meta.page < meta.totalPages : false;

  return (
    <AppShell title={t.exploreTitle} subtitle={t.exploreSubtitle}>
      {/* Search + Category Filters */}
      <div className="space-y-4 mb-6">
        <div className="relative max-w-lg">
          <SearchIcon className="w-5 h-5 text-gray-400 dark:text-purple-300/60 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={text.searchPlaceholder}
            aria-label={text.searchPlaceholder}
            className="w-full bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/30 rounded-2xl py-3 ps-11 pe-4 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd] shadow-sm"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            type="button"
            onClick={() => navigate("/explore")}
            aria-pressed={activeCat === "all"}
            className={chipClass(activeCat === "all")}
          >
            {t.allCategories}
          </button>
          {categoriesStatus === "loading" &&
            [0, 1, 2, 3].map((i) => (
              <span key={i} className="h-8 w-20 shrink-0 rounded-full bg-gray-100 dark:bg-white/10 animate-pulse" />
            ))}
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/explore/${cat.slug}`)}
              aria-pressed={activeCat === cat.slug}
              className={chipClass(activeCat === cat.slug)}
            >
              {categoryName(cat, language)}
            </button>
          ))}
        </div>
        {categoriesStatus === "error" && (
          <p className="text-xs font-semibold text-amber-600 dark:text-amber-300 flex items-center gap-2">
            {text.categoriesError}
            <button type="button" onClick={loadCategories} className="underline font-bold">
              {text.retry}
            </button>
          </p>
        )}

        {/* City, price and capacity filters (sent to GET /api/listings) */}
        <form
          onSubmit={applyFilters}
          noValidate
          aria-label={text.filtersTitle}
          className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-2xl p-4 shadow-sm"
        >
          <div className="grid grid-cols-2 md:grid-cols-[1.3fr_1fr_1fr_1fr_auto] gap-3 items-end">
            <div className="col-span-2 md:col-span-1">
              <label htmlFor="explore-city" className={filterLabelClass}>
                {text.cityLabel}
              </label>
              <select id="explore-city" value={filterForm.city} onChange={updateFilter("city")} className={filterInputClass}>
                <option value="">{text.anyCity}</option>
                {GOVERNORATES.map((g) => (
                  <option key={g.value} value={g.value}>
                    {language === "ar" ? g.ar : g.value}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="explore-min-price" className={filterLabelClass}>
                {text.minPriceLabel}
              </label>
              <input
                id="explore-min-price"
                inputMode="decimal"
                value={filterForm.minPrice}
                onChange={updateFilter("minPrice")}
                className={filterInputClass}
                placeholder="0"
              />
            </div>
            <div>
              <label htmlFor="explore-max-price" className={filterLabelClass}>
                {text.maxPriceLabel}
              </label>
              <input
                id="explore-max-price"
                inputMode="decimal"
                value={filterForm.maxPrice}
                onChange={updateFilter("maxPrice")}
                className={filterInputClass}
                placeholder="—"
              />
            </div>
            <div>
              <label htmlFor="explore-min-capacity" className={filterLabelClass}>
                {text.minCapacityLabel}
              </label>
              <input
                id="explore-min-capacity"
                inputMode="numeric"
                value={filterForm.minCapacity}
                onChange={updateFilter("minCapacity")}
                className={filterInputClass}
                placeholder="—"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 md:flex-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
              >
                {text.applyFilters}
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilterForm(EMPTY_EXPLORE_FILTERS);
                  setAppliedFilters(EMPTY_EXPLORE_FILTERS);
                  setFilterErrorKey(null);
                }}
                className="flex-1 md:flex-none px-4 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
              >
                {text.resetFilters}
              </button>
            </div>
          </div>
          {filterErrorKey && (
            <p role="alert" className="mt-2 text-xs font-semibold text-red-500 dark:text-rose-400">
              {text[filterErrorKey]}
            </p>
          )}
          {(appliedFilters.minPrice || appliedFilters.maxPrice) && (
            <p className="mt-2 text-[11px] text-gray-400 dark:text-purple-300/60">{text.priceFilterNote}</p>
          )}
        </form>
      </div>

      {/* Results */}
      {status === "loading" ? (
        <div role="status" aria-label={text.loading} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="bg-white dark:bg-[#150c2e]/90 rounded-3xl border border-gray-100 dark:border-purple-500/20 overflow-hidden"
            >
              <div className="h-44 bg-gray-100 dark:bg-white/10 animate-pulse" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-3/4 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
                <div className="h-3 w-1/3 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
              </div>
            </div>
          ))}
          <span className="sr-only">{text.loading}</span>
        </div>
      ) : status === "error" ? (
        <div
          role="alert"
          className="bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center space-y-3"
        >
          <p className="text-sm font-bold text-gray-700 dark:text-purple-100">{text.errorTitle}</p>
          <p className="text-xs text-gray-500 dark:text-purple-200/75">{getProviderError(loadError, language).message}</p>
          <button
            type="button"
            onClick={loadFirstPage}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            <RefreshIcon className="w-4 h-4" />
            {text.retry}
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center space-y-4">
          <p className="text-sm font-bold text-gray-600 dark:text-purple-200">
            {listings.length > 0 ? text.emptySearch : filtersActive ? text.emptyFiltered : text.emptyAll}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            {(filtersActive || query.trim()) && (
              <button
                type="button"
                onClick={clearAll}
                className="px-5 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
              >
                {text.clearFilters}
              </button>
            )}
            {query.trim() && (
              <button
                type="button"
                onClick={() =>
                  navigate("/chat", {
                    state: {
                      initialPrompt:
                        language === "ar"
                          ? `أبحث عن "${query.trim()}" لمناسبتي، ما اقتراحاتك؟`
                          : `I'm looking for "${query.trim()}" for my event, what do you recommend?`,
                    },
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
              >
                <SparklesIcon className="w-4 h-4" />
                {t.askAiForQuery} “{query.trim()}”
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {meta && (
            <p className="text-xs font-bold text-gray-500 dark:text-purple-200/75 mb-3" aria-live="polite">
              {text.resultsCount(listings.length, meta.total)}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visible.map((listing) => (
              <ListingCard key={listing.id} listing={listing} language={language} text={text} />
            ))}
          </div>

          {hasMore && (
            <div className="mt-6 flex flex-col items-center gap-2">
              {moreError && (
                <p role="alert" className="text-xs font-semibold text-red-500 dark:text-rose-400">
                  {getProviderError(moreError, language).message}
                </p>
              )}
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                aria-busy={loadingMore}
                className="px-6 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold disabled:opacity-60"
              >
                {loadingMore ? text.loadingMore : text.loadMore}
              </button>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}

