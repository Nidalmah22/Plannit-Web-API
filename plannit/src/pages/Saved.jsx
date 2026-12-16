import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import {
  DotsIcon,
  HeartIcon,
  PinIcon,
  ShareIcon,
  SparklesIcon,
  StarIcon,
  TrashIcon,
} from "../components/Icons";
import { handleImgError } from "../utils/images";

export default function Saved() {
  const { t, language } = useLanguage();
  const {
    categories,
    savedServices,
    toggleSave,
    setSelectedService,
    setAvailabilityService,
    pushToast,
  } = useAppData();
  const navigate = useNavigate();

  const [filterCat, setFilterCat] = useState("all");
  const [openMenuId, setOpenMenuId] = useState(null);

  const visibleItems =
    filterCat === "all"
      ? savedServices
      : savedServices.filter((item) => item.categoryId === filterCat);

  const handleShare = async (item) => {
    setOpenMenuId(null);
    const shareText = `${item.title[language]} — PLANNIT (${item.location[language]})`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
      }
    } catch {
      // Clipboard may be restricted in non-HTTPS preview
    }
    pushToast(t.linkCopied, "success");
  };

  const handleAskAi = (item) => {
    setOpenMenuId(null);
    navigate("/chat", {
      state: {
        initialPrompt:
          language === "ar"
            ? `أخبرني أكثر عن "${item.title.ar}" وكيف أدمجها ضمن ميزانيتي.`
            : `Tell me more about "${item.title.en}" and how it fits my event budget.`,
      },
    });
  };

  const handleRemove = (id) => {
    setOpenMenuId(null);
    toggleSave(id);
    pushToast(t.removedFromSaved);
  };

  return (
    <AppShell title={t.savedTitle} subtitle={t.savedDesc}>
      {/* Mobile subtitle */}
      <p className="md:hidden text-xs text-gray-500 dark:text-purple-200/75 font-medium mb-4">
        {t.savedDesc}
      </p>

      {/* Filter pills */}
      {savedServices.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 mb-5 scrollbar-hide">
          <button
            type="button"
            onClick={() => setFilterCat("all")}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
              filterCat === "all"
                ? "bg-[#8c3ddd] text-white shadow-cosmic"
                : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
            }`}
          >
            {t.allCategories} ({savedServices.length})
          </button>
          {categories
            .filter((cat) => savedServices.some((s) => s.categoryId === cat.id))
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilterCat(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                  filterCat === cat.id
                    ? "bg-[#8c3ddd] text-white shadow-cosmic"
                    : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
                }`}
              >
                {cat.shortLabel[language]}
              </button>
            ))}
        </div>
      )}

      {/* Saved Cards or Empty State */}
      {visibleItems.length === 0 ? (
        <div className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center max-w-lg mx-auto my-6">
          <div className="w-14 h-14 mx-auto rounded-full bg-purple-50 dark:bg-purple-500/20 flex items-center justify-center mb-4">
            <HeartIcon className="w-7 h-7 text-[#8c3ddd] dark:text-fuchsia-300" />
          </div>
          <h3 className="text-base font-extrabold text-gray-900 dark:text-white mb-1.5">
            {t.savedEmptyTitle}
          </h3>
          <p className="text-xs text-gray-500 dark:text-purple-200/75 mb-5 leading-relaxed">
            {t.savedEmptyDesc}
          </p>
          <button
            type="button"
            onClick={() => navigate("/explore")}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
          >
            {t.exploreBtn}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {visibleItems.map((item) => {
            const cat = categories.find((c) => c.id === item.categoryId);
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-[#150c2e]/90 rounded-2xl shadow-sm border border-gray-100 dark:border-purple-500/20 overflow-visible hover:shadow-lg transition flex flex-col"
              >
                <div className="h-44 w-full relative overflow-hidden rounded-t-2xl">
                  <img
                    src={item.img}
                    alt={item.title[language]}
                    onError={handleImgError}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/45 to-transparent" />
                  {cat && (
                    <span className="absolute bottom-3 start-3 bg-[#8c3ddd] text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-sm">
                      {cat.shortLabel[language]}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemove(item.id)}
                    className="absolute top-3 end-3 bg-white dark:bg-[#1c103c] p-2 rounded-full shadow-md hover:scale-105 transition"
                    aria-label={t.removeSaved}
                  >
                    <HeartIcon className="w-4 h-4 text-[#8c3ddd] dark:text-fuchsia-300" fill="currentColor" />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between relative">
                  <div>
                    <div className="flex justify-between items-start gap-2 mb-1.5 relative">
                      <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white leading-snug">
                        {item.title[language]}
                      </h3>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setOpenMenuId((cur) => (cur === item.id ? null : item.id))}
                          className="p-1.5 rounded-lg text-gray-400 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 hover:bg-purple-50 dark:hover:bg-purple-500/15 transition"
                          aria-label="More options"
                        >
                          <DotsIcon className="w-4 h-4" />
                        </button>

                        {openMenuId === item.id && (
                          <div className="absolute end-0 top-9 w-48 bg-white dark:bg-[#1d113d] border border-gray-100 dark:border-purple-500/30 rounded-2xl shadow-xl py-1.5 z-20 animate-fade-in">
                            <button
                              type="button"
                              onClick={() => handleShare(item)}
                              className="w-full px-3.5 py-2 text-start text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-purple-500/20 flex items-center gap-2"
                            >
                              <ShareIcon className="w-4 h-4 text-[#8c3ddd] dark:text-fuchsia-300" />
                              {t.shareCopy}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAskAi(item)}
                              className="w-full px-3.5 py-2 text-start text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-purple-50 dark:hover:bg-purple-500/20 flex items-center gap-2"
                            >
                              <SparklesIcon className="w-4 h-4 text-[#8c3ddd] dark:text-fuchsia-300" />
                              {t.askAiAbout}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemove(item.id)}
                              className="w-full px-3.5 py-2 text-start text-xs font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 flex items-center gap-2"
                            >
                              <TrashIcon className="w-4 h-4" />
                              {t.removeSaved}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-purple-200/75 mb-2 font-medium">
                      <PinIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
                      {item.location[language]}
                    </div>

                    <div className="flex items-center gap-1.5 mb-4">
                      <div className="flex text-amber-400">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <StarIcon
                            key={i}
                            className="w-3.5 h-3.5"
                            fill={i < Math.round(item.rating) ? "currentColor" : "none"}
                          />
                        ))}
                      </div>
                      <span className="text-xs font-bold text-gray-800 dark:text-white">
                        {item.rating.toFixed(1)}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        ({item.reviews} {t.reviews})
                      </span>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-3 border-t border-gray-100 dark:border-purple-500/15">
                    <button
                      type="button"
                      onClick={() => setSelectedService(item)}
                      className="text-[#8c3ddd] dark:text-fuchsia-300 text-xs font-bold hover:underline"
                    >
                      {t.viewDetails}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAvailabilityService(item)}
                      className="bg-gray-50 hover:bg-purple-50 dark:bg-purple-500/20 dark:hover:bg-purple-500/30 text-[#8c3ddd] dark:text-purple-100 border border-gray-200 dark:border-purple-400/25 text-xs font-bold py-2 px-4 rounded-full transition"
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

      {/* Discover More CTA */}
      <div className="mt-8 pt-8 border-t border-dashed border-gray-200 dark:border-purple-500/25 flex flex-col items-center text-center">
        <div className="w-11 h-11 bg-purple-50 dark:bg-purple-500/20 rounded-full flex items-center justify-center mb-3">
          <HeartIcon className="w-5 h-5 text-[#8c3ddd] dark:text-fuchsia-300" />
        </div>
        <p className="text-xs text-gray-500 dark:text-purple-200/75 font-medium mb-4 max-w-xs">
          {t.exploreText}
        </p>
        <button
          type="button"
          onClick={() => navigate("/explore")}
          className="border border-[#8c3ddd] dark:border-fuchsia-400/60 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold py-2 px-6 rounded-xl hover:bg-purple-50 dark:hover:bg-purple-500/15 transition"
        >
          {t.exploreBtn}
        </button>
      </div>
    </AppShell>
  );
}
