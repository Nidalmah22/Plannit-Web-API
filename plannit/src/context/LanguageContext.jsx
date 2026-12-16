import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { translations } from "../i18n/translations";

const LanguageContext = createContext(null);
const STORAGE_KEY = "plannit_lang";

function readInitialLanguage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "en" || saved === "ar") return saved;
  } catch {
    // Ignore storage errors
  }
  return "en";
}

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(readInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    document.title =
      language === "ar"
        ? "PLANNIT — مفهوم جديد لتخطيط المناسبات"
        : "PLANNIT — Event Planning Redefined";
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Ignore storage write failure
    }
  }, [language]);

  const value = useMemo(
    () => ({
      language,
      isRtl: language === "ar",
      t: translations[language],
      setLanguage,
      toggleLanguage: () => setLanguage((l) => (l === "en" ? "ar" : "en")),
    }),
    [language]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used inside <LanguageProvider>");
  return ctx;
}
