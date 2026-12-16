import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import { OrbitalDecor } from "../components/CosmicBackdrop";
import NextEventStrip from "../components/dashboard/NextEventStrip";
import {
  BoltIcon,
  ChevronRightIcon,
  HeartIcon,
  PhoneIcon,
  PinIcon,
  SparklesIcon,
  StarIcon,
} from "../components/Icons";
import { handleImgError } from "../utils/images";

export default function Home() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const {
    categories,
    services,
    isSaved,
    toggleSave,
    setSelectedService,
    setAvailabilityService,
    pushToast,
  } = useAppData();
  const navigate = useNavigate();

  const displayName = user?.name || (language === "ar" ? "ريم" : "Reem");
  const featured = services.filter((s) => s.featured && s.available).slice(0, 4);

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

      {/* Browse Categories */}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/explore/${cat.id}`)}
              className="text-start bg-white dark:bg-[#150c2e]/90 rounded-3xl overflow-hidden border border-gray-100 dark:border-purple-500/20 shadow-sm group hover:shadow-xl hover:border-purple-200 dark:hover:border-fuchsia-400/40 transition-all duration-300 flex flex-col"
            >
              <div className="h-44 w-full relative overflow-hidden">
                <img
                  src={cat.img}
                  alt={cat.title[language]}
                  onError={handleImgError}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                <div className="absolute bottom-3 start-3 text-white text-xs font-bold flex items-center gap-1 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-lg">
                  <StarIcon className="w-3.5 h-3.5 text-amber-400" fill="currentColor" stroke="none" />
                  ({cat.reviews} {t.reviews})
                </div>
                <span className="absolute top-3 end-3 text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/90 dark:bg-[#180d38]/90 text-[#8c3ddd] dark:text-fuchsia-300 shadow-sm">
                  {cat.count} {t.servicesCount}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between w-full">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h4 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white">
                      {cat.title[language]}
                    </h4>
                    <p className="text-xs text-gray-500 dark:text-purple-200/70 mt-1">
                      {cat.desc[language]}
                    </p>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-purple-50 dark:bg-purple-500/20 flex items-center justify-center text-[#8c3ddd] dark:text-fuchsia-300 group-hover:bg-[#8c3ddd] group-hover:text-white transition-colors shrink-0">
                    <ChevronRightIcon className="w-4 h-4 rtl:rotate-180" />
                  </span>
                </div>

                <div className="flex gap-4 mt-4 border-t border-gray-100 dark:border-purple-500/15 pt-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-purple-300/70">
                    <PinIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
                    <span>{t.nearYou}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-purple-300/70">
                    <PhoneIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
                    <span>{t.available}</span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Featured Experiences */}
      <section>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">
            {t.featuredServices}
          </h3>
          <button
            type="button"
            onClick={() => navigate("/explore")}
            className="text-[#8c3ddd] dark:text-fuchsia-300 text-xs sm:text-sm font-bold hover:underline"
          >
            {t.viewAll}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {featured.map((srv) => {
            const saved = isSaved(srv.id);
            return (
              <div
                key={srv.id}
                className="bg-white dark:bg-[#150c2e]/90 rounded-2xl overflow-hidden border border-gray-100 dark:border-purple-500/20 shadow-sm hover:shadow-lg transition flex flex-col"
              >
                <div className="relative h-36">
                  <img
                    src={srv.img}
                    alt={srv.title[language]}
                    onError={handleImgError}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      toggleSave(srv.id);
                      pushToast(saved ? t.removedFromSaved : t.addedToSaved);
                    }}
                    className="absolute top-2.5 end-2.5 w-8 h-8 rounded-full bg-white/95 dark:bg-[#1b0f3b]/90 text-[#8c3ddd] dark:text-fuchsia-300 shadow flex items-center justify-center hover:scale-105 transition"
                    aria-label={saved ? t.removeSaved : t.addedToSaved}
                  >
                    <HeartIcon className="w-4 h-4" fill={saved ? "currentColor" : "none"} />
                  </button>
                </div>

                <div className="p-3.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-500">
                        <StarIcon className="w-3.5 h-3.5" fill="currentColor" stroke="none" />
                        {srv.rating.toFixed(1)}
                      </span>
                      <span className="text-[11px] font-bold text-[#8c3ddd] dark:text-fuchsia-300">
                        {srv.priceRange[language]}
                      </span>
                    </div>
                    <h4 className="font-bold text-sm text-gray-900 dark:text-white line-clamp-1">
                      {srv.title[language]}
                    </h4>
                    <p className="text-xs text-gray-500 dark:text-purple-200/70 flex items-center gap-1 mt-1 truncate">
                      <PinIcon className="w-3 h-3 shrink-0" />
                      {srv.location[language]}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100 dark:border-purple-500/15">
                    <button
                      type="button"
                      onClick={() => setSelectedService(srv)}
                      className="flex-1 text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline text-start"
                    >
                      {t.viewDetails}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAvailabilityService(srv)}
                      className="px-3 py-1.5 rounded-full bg-purple-50 dark:bg-purple-500/20 text-[#8c3ddd] dark:text-purple-100 text-[11px] font-bold hover:bg-purple-100 dark:hover:bg-purple-500/30 transition"
                    >
                      {t.checkAvail}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
