import { useTheme } from "../context/ThemeContext";
import { useLanguage } from "../context/LanguageContext";
import { MoonIcon, SunIcon } from "./Icons";

export default function ThemeButton({ variant = "default", showLabel = false }) {
  const { isDark, toggleTheme } = useTheme();
  const { t } = useLanguage();

  const styles =
    variant === "glass"
      ? "bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md"
      : "bg-gray-50 hover:bg-purple-50 text-gray-700 border border-gray-200 dark:bg-[#1b113b] dark:hover:bg-[#271854] dark:text-purple-100 dark:border-purple-500/30";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={isDark ? t.themeLight : t.themeDark}
      aria-label={isDark ? t.themeLight : t.themeDark}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full text-xs font-bold transition shadow-sm ${
        showLabel ? "px-3 py-1.5" : "w-9 h-9"
      } ${styles}`}
    >
      {isDark ? (
        <SunIcon className="w-4 h-4 text-amber-300" />
      ) : (
        <MoonIcon
          className={`w-4 h-4 ${variant === "glass" ? "text-white" : "text-[#8c3ddd]"}`}
        />
      )}
      {showLabel && <span>{isDark ? t.themeLight : t.themeDark}</span>}
    </button>
  );
}
