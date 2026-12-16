import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import { HeartIcon, PinIcon, SearchIcon, SparklesIcon, StarIcon } from "../components/Icons";
import { handleImgError } from "../utils/images";
import { smartSearchServices } from "../utils/smartSearch";

export default function Explore() {
  const { categoryId } = useParams();
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  const {
    categories,
    services,
    isSaved,
    toggleSave,
    setSelectedService,
    setAvailabilityService,
    pushToast,
  } = useAppData();

  const [query, setQuery] = useState("");
  const activeCat = categoryId || "all";

  const filtered = useMemo(() => {
    const pool = services.filter((srv) => {
      if (!srv.available) return false;
      if (activeCat !== "all" && srv.categoryId !== activeCat) return false;
      return true;
    });
    return smartSearchServices(pool, categories, query);
  }, [services, categories, activeCat, query]);

  const hasFuzzy = query.trim().length > 0 && filtered.length > 0 && filtered.every((r) => r.isFuzzy);

  return (
    <AppShell title={t.exploreTitle} subtitle={t.exploreSubtitle}>
      {/* Search + Category Filters */}
      <div className="space-y-4 mb-6">
        <div className="relative max-w-lg">
          <SearchIcon className="w-5 h-5 text-gray-400 dark:text-purple-300/60 absolute top-1/2 -translate-y-1/2 start-4 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/30 rounded-2xl py-3 ps-11 pe-4 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd] shadow-sm"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide">
          <button
            type="button"
            onClick={() => navigate("/explore")}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
              activeCat === "all"
                ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200 hover:border-[#8c3ddd]"
            }`}
          >
            {t.allCategories}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/explore/${cat.id}`)}
              className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
                activeCat === cat.id
                  ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                  : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200 hover:border-[#8c3ddd]"
              }`}
            >
              {cat.shortLabel[language]}
            </button>
          ))}
        </div>
      </div>

      {/* Smart fuzzy indicator */}
      {hasFuzzy && (
        <p className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 flex items-center gap-1.5 mb-4">
          <SparklesIcon className="w-4 h-4" />
          {t.showingClosest} “{query.trim()}”
        </p>
      )}

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center space-y-4">
          <p className="text-sm font-bold text-gray-600 dark:text-purple-200">{t.noResults}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setQuery("");
                navigate("/explore");
              }}
              className="px-5 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
            >
              {t.clearFilters}
            </button>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(({ service: srv, isFuzzy }) => {
            const saved = isSaved(srv.id);
            const cat = categories.find((c) => c.id === srv.categoryId);
            return (
              <div
                key={srv.id}
                className="bg-white dark:bg-[#150c2e]/90 rounded-3xl border border-gray-100 dark:border-purple-500/20 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col"
              >
                <div className="h-44 relative">
                  <img
                    src={srv.img}
                    alt={srv.title[language]}
                    onError={handleImgError}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                  <div className="absolute bottom-3 start-3 flex items-center gap-1.5">
                    {cat && (
                      <span className="bg-[#8c3ddd] text-white text-[11px] font-bold px-3 py-1 rounded-full shadow">
                        {cat.shortLabel[language]}
                      </span>
                    )}
                    {isFuzzy && query.trim() && (
                      <span className="bg-black/55 backdrop-blur-md text-fuchsia-200 text-[10px] font-bold px-2.5 py-1 rounded-full">
                        ✦ {t.smartMatchBadge}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      toggleSave(srv.id);
                      pushToast(saved ? t.removedFromSaved : t.addedToSaved);
                    }}
                    className="absolute top-3 end-3 bg-white/95 dark:bg-[#1c103c]/90 p-2 rounded-full shadow-md text-[#8c3ddd] dark:text-fuchsia-300 hover:scale-105 transition"
                    aria-label={saved ? t.removeSaved : t.addedToSaved}
                  >
                    <HeartIcon className="w-4 h-4" fill={saved ? "currentColor" : "none"} />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white leading-snug">
                      {srv.title[language]}
                    </h3>
                    <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-purple-200/75 mt-1.5">
                      <PinIcon className="w-3.5 h-3.5 shrink-0 text-[#8c3ddd] dark:text-fuchsia-400" />
                      <span className="truncate">{srv.location[language]}</span>
                    </div>
                    <div className="flex items-center justify-between mt-2.5">
                      <div className="flex items-center gap-1">
                        <StarIcon
                          className="w-3.5 h-3.5 text-amber-400"
                          fill="currentColor"
                          stroke="none"
                        />
                        <span className="text-xs font-bold text-gray-800 dark:text-white">
                          {srv.rating.toFixed(1)}
                        </span>
                        <span className="text-[11px] text-gray-400">
                          ({srv.reviews} {t.reviews})
                        </span>
                      </div>
                      <span className="text-xs font-extrabold text-[#8c3ddd] dark:text-fuchsia-300">
                        {srv.priceRange[language]}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-purple-500/15">
                    <button
                      type="button"
                      onClick={() => setSelectedService(srv)}
                      className="text-[#8c3ddd] dark:text-fuchsia-300 text-xs font-bold hover:underline"
                    >
                      {t.viewDetails}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAvailabilityService(srv)}
                      className="bg-purple-50 hover:bg-purple-100 dark:bg-purple-500/20 dark:hover:bg-purple-500/30 text-[#8c3ddd] dark:text-purple-100 border border-purple-100 dark:border-purple-400/25 text-xs font-bold py-2 px-4 rounded-full transition"
                    >
                      {t.checkAvail}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
