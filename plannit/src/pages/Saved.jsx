import { useNavigate } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import { CompassIcon, HeartIcon } from "../components/Icons";
import { homeText } from "../i18n/homeMessages";

// Saved services need a backend (favourites stored per account), which does not exist yet.
// Until it does, this page says so honestly instead of showing sample services as if
// they were saved marketplace listings, and points to the real listings in Explore.
export default function Saved() {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const text = homeText(language);

  return (
    <AppShell title={t.savedTitle} subtitle={t.savedDesc}>
      {/* Mobile subtitle */}
      <p className="md:hidden text-xs text-gray-500 dark:text-purple-200/75 font-medium mb-4">{t.savedDesc}</p>

      <div
        data-testid="saved-unavailable"
        className="bg-white dark:bg-[#150c2e]/90 border border-gray-100 dark:border-purple-500/20 rounded-3xl p-10 text-center max-w-lg mx-auto my-6"
      >
        <div className="w-14 h-14 mx-auto rounded-full bg-purple-50 dark:bg-purple-500/20 flex items-center justify-center mb-4">
          <HeartIcon className="w-7 h-7 text-[#8c3ddd] dark:text-fuchsia-300" />
        </div>
        <h3 className="text-base font-extrabold text-gray-900 dark:text-white mb-1.5">{text.savedUnavailableTitle}</h3>
        <p className="text-xs text-gray-500 dark:text-purple-200/75 mb-5 leading-relaxed">{text.savedUnavailableDesc}</p>
        <button
          type="button"
          onClick={() => navigate("/explore")}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
        >
          <CompassIcon className="w-4 h-4" />
          {t.exploreBtn}
        </button>
      </div>
    </AppShell>
  );
}
