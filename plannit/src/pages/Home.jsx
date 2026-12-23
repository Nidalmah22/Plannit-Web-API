import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import { OrbitalDecor } from "../components/CosmicBackdrop";
import NextEventStrip from "../components/dashboard/NextEventStrip";
import { BoltIcon, ChevronRightIcon, SparklesIcon } from "../components/Icons";
import { ListingsGrid } from "../components/marketplace/MarketplaceSections";
import useMarketplacePreview from "../components/marketplace/useMarketplacePreview";
import { exploreText } from "../i18n/exploreMessages";
import { categoryName } from "../i18n/providerMessages";
import { HOME_LISTINGS_LIMIT, homeText } from "../i18n/homeMessages";

export default function Home() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const home = homeText(language);
  // Real marketplace data only (no sample services or made-up ratings)
  const { categories, categoriesStatus, reloadCategories, listings, listingsStatus, reloadListings } =
    useMarketplacePreview({ limit: HOME_LISTINGS_LIMIT });

  const displayName = user?.name || "";

  return (
    <AppShell
      title={`${t.hello} ${displayName}`}
      subtitle={t.readyText}
      showMobileLogo
    >
      {/* Mobile Greeting Header */}
      <div className="md:hidden mb-5">
        <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white tracking-tight">
          {t.hello} {displayName}
        </h2>
        <p className="text-xs text-gray-500 dark:text-purple-200/75 mt-1 font-medium">
          {t.readyText}
        </p>
      </div>

      {/* Cosmic AI Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden mb-8 cosmic-banner-gradient p-6 sm:p-8 lg:p-10 shadow-cosmic-lg border border-white/15">
        <div className="pointer-events-none absolute inset-0 starfield-layer opacity-65" aria-hidden="true" />
        <OrbitalDecor className="w-72 sm:w-96 text-fuchsia-200/70 absolute -top-10 -end-12" />

        <div className="relative z-10 max-w-xl mx-auto md:mx-0 text-center md:text-start">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-purple-100 text-[11px] font-bold mb-3 backdrop-blur-md">
            <SparklesIcon className="w-3.5 h-3.5 text-fuchsia-300" />
            {t.aiBannerBadge}
          </span>
          <h3 className="text-white text-2xl sm:text-3xl font-extrabold leading-tight whitespace-pre-line drop-shadow-sm">
            {t.aiBannerTitle}
          </h3>
          <p className="text-purple-100/90 text-xs sm:text-sm mt-2.5 mb-6 max-w-md mx-auto md:mx-0">
            {t.aiBannerDesc}
          </p>
          <button
            type="button"
            onClick={() => navigate("/chat")}
            className="inline-flex items-center gap-2 bg-white text-[#5b21e6] hover:bg-purple-50 text-xs sm:text-sm font-extrabold py-3 px-6 rounded-full shadow-xl transition-all hover:scale-[1.02] active:scale-[0.99]"
          >
            <BoltIcon className="w-4 h-4 text-[#8c3ddd]" />
            {t.startAiBtn}
          </button>
        </div>
      </section>

      {/* Next event (only shown when the user has events) */}
      <NextEventStrip />

      {/* Browse Categories (active categories from GET /api/categories) */}
      <section className="mb-10">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">
            {t.browseCat}
          </h3>
          <button
            type="button"
            onClick={() => navigate("/explore")}
            className="text-[#8c3ddd] dark:text-fuchsia-300 text-xs sm:text-sm font-bold hover:underline flex items-center gap-1"
          >
            {t.viewAll}
            <ChevronRightIcon className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>

        {categoriesStatus === "loading" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4" role="status" aria-label={home.loading}>
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-24 rounded-3xl bg-gray-100 dark:bg-white/10 animate-pulse" />
            ))}
          </div>
        ) : categoriesStatus === "error" ? (
          <p role="alert" className="text-xs font-semibold text-amber-600 dark:text-amber-300 flex items-center gap-2">
            {home.categoriesError}
            <button type="button" onClick={reloadCategories} className="underline font-bold">
              {home.retry}
            </button>
          </p>
        ) : categories.length === 0 ? (
          <p className="text-sm font-semibold text-gray-500 dark:text-purple-200/75">{home.homeCategoriesEmpty}</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {categories.map((cat) => {
              const description = language === "ar" ? cat.descriptionAr : cat.descriptionEn;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid="home-category"
                  onClick={() => navigate(`/explore/${encodeURIComponent(cat.slug)}`)}
                  className="text-start bg-white dark:bg-[#150c2e]/90 rounded-3xl border border-gray-100 dark:border-purple-500/20 shadow-sm group hover:shadow-xl hover:border-purple-200 dark:hover:border-fuchsia-400/40 transition-all duration-300 p-4 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <h4 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white">
                      {categoryName(cat, language)}
                    </h4>
                    {description && (
                      <p className="text-xs text-gray-500 dark:text-purple-200/70 mt-1 line-clamp-2">{description}</p>
                    )}
                  </div>
                  <span className="w-8 h-8 rounded-full bg-purple-50 dark:bg-purple-500/20 flex items-center justify-center text-[#8c3ddd] dark:text-fuchsia-300 group-hover:bg-[#8c3ddd] group-hover:text-white transition-colors shrink-0">
                    <ChevronRightIcon className="w-4 h-4 rtl:rotate-180" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently published services (public listings from GET /api/listings) */}
      <section>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">
            {home.homeListingsTitle}
          </h3>
          <button
            type="button"
            onClick={() => navigate("/explore")}
            className="text-[#8c3ddd] dark:text-fuchsia-300 text-xs sm:text-sm font-bold hover:underline"
          >
            {t.viewAll}
          </button>
        </div>

        <ListingsGrid
          listings={listings}
          status={listingsStatus}
          onRetry={reloadListings}
          emptyText={home.listingsEmpty}
          language={language}
          text={home}
          cardText={exploreText(language)}
        />
      </section>
    </AppShell>
  );
}
