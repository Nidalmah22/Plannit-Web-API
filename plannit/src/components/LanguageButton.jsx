import { useLanguage } from "../context/LanguageContext";

export default function LanguageButton({ variant = "default" }) {
  const { t, toggleLanguage } = useLanguage();

  const styles =
    variant === "glass"
      ? "bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md"
      : "bg-gray-50 hover:bg-purple-50 text-gray-700 border border-gray-200 dark:bg-[#1b113b] dark:hover:bg-[#271854] dark:text-purple-100 dark:border-purple-500/30";

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className={`text-xs font-bold px-3.5 py-1.5 rounded-full shadow-sm transition ${styles}`}
    >
      {t.langBtn}
    </button>
  );
}
