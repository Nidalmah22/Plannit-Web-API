import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import { FALLBACK_IMG, handleImgError } from "../utils/images";
import { categoriesApi } from "../services/categoriesApi";
import { listingsApi } from "../services/listingsApi";
import { matchesListingSearch } from "../i18n/exploreMessages";
import { SEARCH_LISTINGS_LIMIT, homeText } from "../i18n/homeMessages";
import { categoryName, listingLocation, listingPrice, listingTitle } from "../i18n/providerMessages";
import { bookingText } from "../i18n/bookingMessages";
import {
  CalendarIcon,
  CheckIcon,
  HeartIcon,
  PinIcon,
  SearchIcon,
  SparklesIcon,
  StarIcon,
  XIcon,
} from "./Icons";

// Global search over real marketplace data: active categories (GET /api/categories) and
// the most recent public listings (GET /api/listings). The API has no text search, so
// the query filters the loaded listings locally; results open the real listing page.
export function SearchModal() {
  const { isSearchOpen } = useAppData();
  if (!isSearchOpen) return null;
  return <SearchDialog />;
}

function SearchDialog() {
  const { setIsSearchOpen } = useAppData();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const home = homeText(language);
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState([]);
  const [listings, setListings] = useState([]);
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setStatus("loading");
    Promise.all([
      categoriesApi.list().catch(() => ({ categories: [] })),
      listingsApi.search({ page: 1, limit: SEARCH_LISTINGS_LIMIT }),
    ])
      .then(([categoryData, listingData]) => {
        if (!active) return;
        setCategories(Array.isArray(categoryData?.categories) ? categoryData.categories : []);
        setListings(Array.isArray(listingData?.listings) ? listingData.listings : []);
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const q = query.trim();
  const results = useMemo(() => {
    const matches = listings.filter((listing) => matchesListingSearch(listing, q));
    return q ? matches : matches.slice(0, 5);
  }, [listings, q]);

  const matchedCategories = useMemo(() => {
    const needle = q.toLowerCase();
    if (!needle) return categories;
    return categories.filter((cat) =>
      [cat.nameEn, cat.nameAr, cat.slug].filter(Boolean).some((v) => v.toLowerCase().includes(needle))
    );
  }, [categories, q]);

  const close = () => setIsSearchOpen(false);
  const go = (path, state) => {
    close();
    navigate(path, state ? { state } : undefined);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-start justify-center p-4 pt-12 sm:pt-20 animate-fade-in"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={home.searchPlaceholder}
        data-testid="search-dialog"
        className="w-full max-w-xl bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-3xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-gray-100 dark:border-purple-500/20">
          <SearchIcon className="w-5 h-5 text-[#8c3ddd] dark:text-fuchsia-300 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={home.searchPlaceholder}
            aria-label={home.searchPlaceholder}
            className="flex-1 bg-transparent outline-none text-sm text-gray-900 dark:text-white placeholder:text-gray-400"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-xs font-bold text-gray-400 hover:text-[#8c3ddd] px-1.5"
            >
              {t.clearFilters}
            </button>
          )}
          <button
            type="button"
            onClick={close}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20"
            aria-label={t.close}
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 max-h-[65vh] overflow-y-auto space-y-4">
          {status === "loading" ? (
            <p role="status" className="py-8 text-center text-sm text-gray-400">
              {home.searchLoading}
            </p>
          ) : status === "error" ? (
            <div role="alert" className="py-8 text-center space-y-3">
              <p className="text-sm text-gray-500 dark:text-purple-200/80">{home.searchError}</p>
              <button
                type="button"
                onClick={() => setAttempt((n) => n + 1)}
                className="px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
              >
                {home.retry}
              </button>
            </div>
          ) : (
            <>
              {/* Real category chips */}
              {matchedCategories.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {matchedCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => go(`/explore/${encodeURIComponent(cat.slug)}`)}
                      className="px-3 py-1.5 rounded-full text-xs font-bold bg-purple-50 text-[#8c3ddd] hover:bg-purple-100 dark:bg-purple-500/15 dark:text-purple-200 dark:hover:bg-purple-500/25 transition"
                    >
                      {categoryName(cat, language)}
                    </button>
                  ))}
                </div>
              )}

              {results.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-gray-400">{listings.length === 0 ? home.searchNoListings : home.searchEmpty}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => go("/explore")}
                      className="px-4 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
                    >
                      {home.openExplore}
                    </button>
                    {q && (
                      <button
                        type="button"
                        onClick={() =>
                          go("/chat", {
                            initialPrompt:
                              language === "ar"
                                ? `أبحث عن "${q}" لمناسبتي، ما اقتراحاتك؟`
                                : `I'm looking for "${q}" for my event, what do you recommend?`,
                          })
                        }
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
                      >
                        <SparklesIcon className="w-4 h-4" />
                        {t.askAiForQuery} “{q}”
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  {results.map((listing) => (
                    <button
                      key={listing.id}
                      type="button"
                      data-testid="search-result"
                      onClick={() => go(`/listings/${encodeURIComponent(listing.id)}`)}
                      className="w-full text-start flex items-center gap-3 p-2.5 rounded-2xl hover:bg-gray-50 dark:hover:bg-purple-500/15 transition"
                    >
                      <img
                        src={listing.coverImage || FALLBACK_IMG}
                        alt=""
                        onError={handleImgError}
                        className="w-14 h-14 rounded-xl object-cover shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {listingTitle(listing, language)}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-purple-200/70 flex items-center gap-1 mt-0.5 truncate">
                          <PinIcon className="w-3.5 h-3.5 shrink-0" />
                          {listingLocation(listing, language)}
                        </p>
                      </div>
                      <div className="text-end shrink-0 max-w-[40%]">
                        {listing.category && (
                          <p className="text-[11px] font-bold text-gray-500 dark:text-purple-200/70 truncate">
                            {categoryName(listing.category, language)}
                          </p>
                        )}
                        <p className="text-[11px] font-semibold text-[#8c3ddd] dark:text-fuchsia-300 mt-0.5">
                          {listingPrice(listing, language)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {listings.length >= SEARCH_LISTINGS_LIMIT && (
                <p className="text-[11px] text-gray-400 dark:text-purple-300/60 text-center">
                  {home.searchScope(SEARCH_LISTINGS_LIMIT)}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function ServiceDetailModal() {
  const {
    selectedService,
    setSelectedService,
    setAvailabilityService,
    isSaved,
    toggleSave,
    categories,
    pushToast,
  } = useAppData();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  if (!selectedService) return null;

  const saved = isSaved(selectedService.id);
  const category = categories.find((c) => c.id === selectedService.categoryId);

  const handleToggleSave = () => {
    toggleSave(selectedService.id);
    pushToast(saved ? t.removedFromSaved : t.addedToSaved, "success");
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={() => setSelectedService(null)}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative h-56 shrink-0">
          <img
            src={selectedService.img}
            alt={selectedService.title[language]}
            onError={handleImgError}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
          <button
            type="button"
            onClick={() => setSelectedService(null)}
            className="absolute top-3 end-3 w-9 h-9 rounded-full bg-black/50 text-white backdrop-blur-md flex items-center justify-center hover:bg-black/70 transition"
            aria-label={t.close}
          >
            <XIcon className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleToggleSave}
            className="absolute top-3 start-3 w-9 h-9 rounded-full bg-white/95 dark:bg-[#1c103c]/90 text-[#8c3ddd] dark:text-fuchsia-300 shadow-md flex items-center justify-center hover:scale-105 transition"
            aria-label={saved ? t.removeSaved : t.addedToSaved}
          >
            <HeartIcon className="w-5 h-5" fill={saved ? "currentColor" : "none"} />
          </button>

          <div className="absolute bottom-3 inset-x-4 flex items-end justify-between gap-2 text-white">
            <div>
              {category && (
                <span className="inline-block bg-[#8c3ddd] text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full mb-1.5">
                  {category.shortLabel[language]}
                </span>
              )}
              <h3 className="text-lg font-extrabold leading-tight">
                {selectedService.title[language]}
              </h3>
            </div>
            <div className="bg-black/45 backdrop-blur-md px-2.5 py-1 rounded-xl flex items-center gap-1 text-xs font-bold shrink-0">
              <StarIcon className="w-3.5 h-3.5 text-amber-400" fill="currentColor" stroke="none" />
              {selectedService.rating.toFixed(1)}
            </div>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-purple-200/80">
            <PinIcon className="w-4 h-4 text-[#8c3ddd] dark:text-fuchsia-300" />
            <span>{selectedService.location[language]}</span>
            <span className="mx-1">•</span>
            <span className="font-mono text-[11px] opacity-75">{selectedService.code}</span>
          </div>

          <p className="text-sm text-gray-600 dark:text-purple-100/85 leading-relaxed">
            {selectedService.description[language]}
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-2xl bg-purple-50/70 dark:bg-purple-500/15 border border-purple-100 dark:border-purple-500/20">
              <p className="text-[11px] font-bold text-gray-500 dark:text-purple-300">{t.priceTitle}</p>
              <p className="text-sm font-extrabold text-[#8c3ddd] dark:text-fuchsia-300 mt-0.5">
                {selectedService.priceRange[language]}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-gray-50 dark:bg-[#1e1240] border border-gray-100 dark:border-purple-500/20">
              <p className="text-[11px] font-bold text-gray-500 dark:text-purple-300">
                {t.capacityTitle}
              </p>
              <p className="text-sm font-bold text-gray-800 dark:text-white mt-0.5">
                {selectedService.capacity[language]}
              </p>
            </div>
          </div>

          {selectedService.amenities?.[language]?.length > 0 && (
            <div>
              <h4 className="text-xs font-bold text-gray-500 dark:text-purple-300 uppercase tracking-wider mb-2">
                {t.amenitiesTitle}
              </h4>
              <div className="flex flex-wrap gap-2">
                {selectedService.amenities[language].map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full bg-gray-100 text-gray-700 dark:bg-purple-500/15 dark:text-purple-100"
                  >
                    <CheckIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-300" />
                    {item}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-gray-100 dark:border-purple-500/20 flex flex-col sm:flex-row gap-2.5 bg-gray-50/70 dark:bg-[#110828]">
          <button
            type="button"
            onClick={() => {
              const titleText = selectedService.title[language];
              setSelectedService(null);
              navigate("/chat", {
                state: {
                  initialPrompt:
                    language === "ar"
                      ? `أعطني رأيك واقتراحاتك حول "${titleText}" وهل تناسب مناسبتي؟`
                      : `Tell me how "${titleText}" would fit into my event plan and budget.`,
                },
              });
            }}
            className="flex-1 py-3 px-4 rounded-xl border border-[#8c3ddd] dark:border-fuchsia-400/50 text-[#8c3ddd] dark:text-fuchsia-200 font-bold text-xs flex items-center justify-center gap-2 hover:bg-purple-50 dark:hover:bg-purple-500/15 transition"
          >
            <SparklesIcon className="w-4 h-4" />
            {t.askAiVendorBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              const target = selectedService;
              setSelectedService(null);
              setAvailabilityService(target);
            }}
            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white font-bold text-xs shadow-cosmic hover:opacity-95 transition"
          >
            {t.checkAvail}
          </button>
        </div>
      </div>
    </div>
  );
}

// "Check availability" on the sample services (Home, Search, Saved) used to create a fake
// local booking and claim it was sent. Sample services are not real listings and cannot be
// booked, so this now explains that and leads to the real marketplace, where customers send
// real booking requests from a listing's page (GET/POST /api/bookings).
export function AvailabilityModal() {
  const { availabilityService, setAvailabilityService } = useAppData();
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const text = bookingText(language);

  if (!availabilityService) return null;

  const close = () => setAvailabilityService(null);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="availability-title"
        className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8c3ddd] dark:text-fuchsia-300">
              {t.availTitle}
            </p>
            <h3 id="availability-title" className="text-lg font-extrabold text-gray-900 dark:text-white mt-0.5">
              {availabilityService.title[language]}
            </h3>
          </div>
          <button
            type="button"
            onClick={close}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20"
            aria-label={t.close}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-start gap-3 rounded-2xl bg-purple-50 dark:bg-purple-500/15 p-4">
          <CalendarIcon className="w-5 h-5 shrink-0 text-[#8c3ddd] dark:text-fuchsia-300" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-gray-900 dark:text-white">{text.sampleTitle}</p>
            <p className="text-xs text-gray-600 dark:text-purple-200/80 leading-relaxed">{text.sampleBody}</p>
          </div>
        </div>

        <div className="flex gap-2.5 pt-1">
          <button
            type="button"
            onClick={close}
            className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-600 dark:text-purple-200 hover:bg-gray-50 dark:hover:bg-purple-500/15 transition"
          >
            {text.close}
          </button>
          <button
            type="button"
            onClick={() => {
              close();
              navigate("/explore");
            }}
            className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic hover:opacity-95 transition"
          >
            {text.browseListings}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastContainer() {
  const { toasts, dismissToast } = useAppData();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-20 md:bottom-6 end-4 z-[60] flex flex-col gap-2 max-w-xs w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#180d38] dark:bg-purple-950/95 text-white border border-purple-400/30 shadow-cosmic text-xs font-bold animate-fade-in"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            className="text-purple-300 hover:text-white"
            aria-label="Dismiss"
          >
            <XIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
