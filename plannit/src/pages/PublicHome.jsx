import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { CosmicStarfield, OrbitalDecor } from "../components/CosmicBackdrop";
import LanguageButton from "../components/LanguageButton";
import ThemeButton from "../components/ThemeButton";
import { BriefcaseIcon, CalendarIcon, ClipboardIcon, CompassIcon, SparklesIcon, UserIcon } from "../components/Icons";
import { CategoryChips, ListingsGrid } from "../components/marketplace/MarketplaceSections";
import useMarketplacePreview from "../components/marketplace/useMarketplacePreview";
import logo3 from "../assets/logo3.png";
import { exploreText } from "../i18n/exploreMessages";
import { categoryName } from "../i18n/providerMessages";
import {
  HOME_LISTINGS_LIMIT,
  LOGIN_PATH,
  PROVIDER_SIGNUP_PATH,
  SIGNUP_PATH,
  homePathFor,
  homeText,
} from "../i18n/homeMessages";

const primaryBtn =
  "inline-flex items-center justify-center gap-2 bg-white text-[#5b21e6] hover:bg-purple-50 text-sm font-extrabold py-3 px-6 rounded-full shadow-xl transition hover:scale-[1.02] active:scale-[0.99]";
const ghostBtn =
  "inline-flex items-center justify-center gap-2 border border-white/40 bg-white/10 hover:bg-white/20 text-white text-sm font-bold py-3 px-6 rounded-full backdrop-blur-md transition";
const headerLink =
  "text-xs sm:text-sm font-bold px-3 sm:px-4 py-2 rounded-full transition whitespace-nowrap";
const sectionTitle = "text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white";
const sectionDesc = "text-xs sm:text-sm text-gray-500 dark:text-purple-200/75 mt-1";

const STEP_ICONS = [UserIcon, CalendarIcon, ClipboardIcon];

// Public homepage at "/": open to everyone, signed in or not.
// Shows only real marketplace data: active categories and public listings from the backend.
// Event planning, listing details, booking and everything else stays behind login.
export default function PublicHome() {
  const { language } = useLanguage();
  const { isAuthenticated, user } = useAuth();
  const text = homeText(language);
  const cardText = exploreText(language);
  const [activeCategory, setActiveCategory] = useState(null);

  const { categories, categoriesStatus, reloadCategories, listings, total, listingsStatus, reloadListings } =
    useMarketplacePreview({ categorySlug: activeCategory, limit: HOME_LISTINGS_LIMIT });

  const dashboardPath = homePathFor(user?.role);
  const activeCat = categories.find((c) => c.slug === activeCategory);

  // Guests see the cards but must sign in to open details or book
  const cardHref = isAuthenticated ? undefined : () => LOGIN_PATH;
  const cardAction = isAuthenticated ? undefined : text.signInToView;

  const scrollToServices = () => {
    document.getElementById("services")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-[100dvh] bg-[#fcfcfd] dark:bg-[#070414] text-gray-900 dark:text-purple-50 relative">
      <CosmicStarfield />

      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0e0722]/85 backdrop-blur-xl border-b border-gray-100 dark:border-purple-500/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <Link to="/" className="relative flex items-center shrink-0" aria-label="PLANNIT">
            <span
              className="pointer-events-none hidden dark:block absolute -inset-2 rounded-full bg-fuchsia-500/20 blur-lg"
              aria-hidden="true"
            />
            <img
              src={logo3}
              alt="PLANNIT"
              className="relative h-9 sm:h-11 object-contain dark:brightness-[1.65] dark:saturate-[1.15] dark:drop-shadow-[0_0_14px_rgba(217,70,239,0.55)]"
            />
          </Link>

          <nav className="flex items-center gap-1.5 sm:gap-2" aria-label={text.homeNavLabel}>
            <div className="hidden sm:flex items-center gap-2">
              <LanguageButton />
              <ThemeButton />
            </div>
            {isAuthenticated ? (
              <Link
                to={dashboardPath}
                data-testid="home-dashboard-link"
                className={`${headerLink} bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic`}
              >
                {text.openDashboard}
              </Link>
            ) : (
              <>
                <Link
                  to={LOGIN_PATH}
                  data-testid="home-login-link"
                  className={`${headerLink} text-[#8c3ddd] dark:text-fuchsia-200 hover:bg-purple-50 dark:hover:bg-purple-500/15`}
                >
                  {text.login}
                </Link>
                <Link
                  to={SIGNUP_PATH}
                  data-testid="home-register-link"
                  className={`${headerLink} bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic`}
                >
                  {text.register}
                </Link>
              </>
            )}
          </nav>
        </div>
        {/* Language and theme on small screens */}
        <div className="sm:hidden max-w-6xl mx-auto px-4 pb-2.5 flex items-center justify-end gap-2">
          <LanguageButton />
          <ThemeButton />
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16 space-y-12">
        {/* Hero */}
        <section className="relative rounded-3xl overflow-hidden cosmic-banner-gradient p-6 sm:p-10 lg:p-12 shadow-cosmic-lg border border-white/15">
          <div className="pointer-events-none absolute inset-0 starfield-layer opacity-65" aria-hidden="true" />
          <OrbitalDecor className="w-72 sm:w-96 text-fuchsia-200/70 absolute -top-10 -end-12" />
          <div className="relative z-10 max-w-2xl text-center md:text-start mx-auto md:mx-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 text-purple-100 text-[11px] font-bold mb-3 backdrop-blur-md">
              <SparklesIcon className="w-3.5 h-3.5 text-fuchsia-300" />
              {text.heroBadge}
            </span>
            <h1 className="text-white text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight drop-shadow-sm">
              {text.heroTitle}
            </h1>
            <p className="text-purple-100/90 text-sm sm:text-base mt-3 mb-7 max-w-xl mx-auto md:mx-0">{text.heroDesc}</p>
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center md:justify-start gap-3">
              {isAuthenticated ? (
                <>
                  <Link to="/explore" className={primaryBtn} data-testid="hero-explore">
                    <CompassIcon className="w-4 h-4 text-[#8c3ddd]" />
                    {text.exploreCta}
                  </Link>
                  <Link to={dashboardPath} className={ghostBtn}>
                    {text.openDashboard}
                  </Link>
                </>
              ) : (
                <>
                  <button type="button" onClick={scrollToServices} className={primaryBtn} data-testid="hero-explore">
                    <CompassIcon className="w-4 h-4 text-[#8c3ddd]" />
                    {text.exploreCta}
                  </button>
                  <Link to={SIGNUP_PATH} className={ghostBtn} data-testid="hero-register">
                    {text.registerCta}
                  </Link>
                  <Link to={LOGIN_PATH} className="text-sm font-bold text-white/90 hover:text-white underline underline-offset-4" data-testid="hero-login">
                    {text.loginCta}
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Categories + listings (real data only) */}
        <section id="services" className="scroll-mt-24 space-y-5" aria-labelledby="home-services-title">
          <div>
            <h2 className={sectionTitle}>{text.categoriesTitle}</h2>
            <p className={sectionDesc}>{text.categoriesDesc}</p>
          </div>
          <CategoryChips
            categories={categories}
            status={categoriesStatus}
            active={activeCategory}
            onSelect={setActiveCategory}
            onRetry={reloadCategories}
            language={language}
            text={text}
          />

          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 pt-2">
            <div>
              <h2 id="home-services-title" className={sectionTitle}>
                {activeCat ? text.listingsTitleIn(categoryName(activeCat, language)) : text.listingsTitle}
              </h2>
              <p className={sectionDesc}>{text.listingsDesc}</p>
            </div>
            {listingsStatus === "ready" && listings.length > 0 && (
              <p className="text-xs font-bold text-gray-500 dark:text-purple-200/75" aria-live="polite" data-testid="listings-total">
                {text.listingsTotal(listings.length, total)}
              </p>
            )}
          </div>

          <ListingsGrid
            listings={listings}
            status={listingsStatus}
            onRetry={reloadListings}
            emptyText={activeCategory ? text.listingsEmptyCategory : text.listingsEmpty}
            language={language}
            text={text}
            cardText={cardText}
            cardHref={cardHref}
            cardAction={cardAction}
          />

          {listingsStatus === "ready" && total > 0 && (
            <div className="flex justify-center">
              <Link
                to={isAuthenticated ? (activeCategory ? `/explore/${activeCategory}` : "/explore") : LOGIN_PATH}
                className="px-6 py-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
              >
                {isAuthenticated ? text.seeAllExplore : text.signInToSeeAll}
              </Link>
            </div>
          )}
        </section>

        {/* How it works */}
        <section aria-labelledby="home-how-title" className="space-y-5">
          <h2 id="home-how-title" className={sectionTitle}>
            {text.howTitle}
          </h2>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {text.howSteps.map((step, index) => {
              const Icon = STEP_ICONS[index] || SparklesIcon;
              return (
                <li
                  key={step.title}
                  className="bg-white dark:bg-[#150c2e]/90 rounded-3xl border border-gray-100 dark:border-purple-500/20 p-5 shadow-sm"
                >
                  <span className="w-10 h-10 rounded-2xl bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-fuchsia-300 flex items-center justify-center mb-3">
                    <Icon className="w-5 h-5" />
                  </span>
                  <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white">
                    <span className="text-[#8c3ddd] dark:text-fuchsia-300 me-1">{index + 1}.</span>
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-500 dark:text-purple-200/75 mt-1.5">{step.desc}</p>
                </li>
              );
            })}
          </ol>
        </section>

        {/* Provider call to action (guests only) */}
        {!isAuthenticated && (
          <section className="rounded-3xl bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="flex items-start gap-4">
              <span className="w-11 h-11 shrink-0 rounded-2xl bg-gradient-to-br from-[#6036de] to-[#c026d3] text-white flex items-center justify-center">
                <BriefcaseIcon className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">{text.providerTitle}</h2>
                <p className="text-xs sm:text-sm text-gray-500 dark:text-purple-200/75 mt-1 max-w-xl">{text.providerDesc}</p>
              </div>
            </div>
            <Link
              to={PROVIDER_SIGNUP_PATH}
              data-testid="home-provider-signup"
              className="shrink-0 inline-flex items-center justify-center px-6 py-3 rounded-full bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-sm font-bold shadow-cosmic"
            >
              {text.providerCta}
            </Link>
          </section>
        )}
      </main>

      <footer className="relative z-10 border-t border-gray-100 dark:border-purple-500/20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 text-center text-xs text-gray-500 dark:text-purple-200/70 space-y-1">
          <p>{text.footerNote}</p>
          <p>© PLANNIT</p>
        </div>
      </footer>
    </div>
  );
}
