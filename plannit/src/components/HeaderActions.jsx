import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import { BellIcon, CheckIcon, SearchIcon } from "./Icons";
import ThemeButton from "./ThemeButton";

export default function HeaderActions({ showTheme = true }) {
  const { language, t } = useLanguage();
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    setIsSearchOpen,
  } = useAppData();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!notifOpen) return;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [notifOpen]);

  return (
    <div className="flex items-center gap-2 relative" ref={dropdownRef}>
      {showTheme && <ThemeButton />}

      <button
        type="button"
        onClick={() => setIsSearchOpen(true)}
        className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 dark:text-purple-200 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 hover:bg-purple-50 dark:hover:bg-purple-500/15 transition"
        aria-label={t.searchTitle}
      >
        <SearchIcon className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={() => setNotifOpen((prev) => !prev)}
        className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 dark:text-purple-200 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 hover:bg-purple-50 dark:hover:bg-purple-500/15 transition relative"
        aria-label={t.notifTitle}
        aria-expanded={notifOpen}
      >
        <BellIcon className="w-5 h-5" />
        {unreadCount > 0 && (
          <span className="absolute top-1 end-1 min-w-[16px] h-4 px-1 bg-fuchsia-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white dark:border-[#120a29]">
            {unreadCount}
          </span>
        )}
      </button>

      {notifOpen && (
        <div className="fixed sm:absolute top-16 sm:top-12 inset-x-4 sm:inset-x-auto sm:end-0 sm:w-80 bg-white dark:bg-[#160d30] border border-gray-100 dark:border-purple-500/30 rounded-2xl shadow-2xl z-50 overflow-hidden animate-fade-in">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-purple-500/20">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white">{t.notifTitle}</h3>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline flex items-center gap-1"
              >
                <CheckIcon className="w-3.5 h-3.5" />
                {t.markAllRead}
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-gray-100 dark:divide-purple-500/15">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-xs text-gray-400">{t.noNotifs}</p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    setNotifOpen(false);
                    if (n.route) navigate(n.route);
                  }}
                  className={`w-full text-start p-3.5 transition hover:bg-purple-50/60 dark:hover:bg-purple-500/10 flex items-start gap-3 ${
                    !n.read ? "bg-purple-50/40 dark:bg-purple-900/20" : ""
                  }`}
                >
                  <span
                    className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                      !n.read ? "bg-[#8c3ddd] dark:bg-fuchsia-400" : "bg-gray-300 dark:bg-purple-800"
                    }`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                        {n.title[language]}
                      </p>
                      <span className="text-[10px] text-gray-400 shrink-0">{n.time[language]}</span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-purple-200/75 mt-1 leading-relaxed">
                      {n.body[language]}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
