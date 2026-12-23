import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import { useNotifications } from "../context/NotificationsContext";
import {
  formatRelativeTime,
  localizeNotification,
  notificationTarget,
  notificationText,
} from "../i18n/notificationMessages";
import { BellIcon, CheckIcon, SearchIcon } from "./Icons";
import ThemeButton from "./ThemeButton";

const badgeText = (count) => (count > 99 ? "99+" : String(count));

export default function HeaderActions({ showTheme = true }) {
  const { language, t } = useLanguage();
  const { setIsSearchOpen } = useAppData();
  const notifications = useNotifications();
  const { enabled, unreadCount } = notifications;
  const text = notificationText(language);
  const [notifOpen, setNotifOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!notifOpen) return undefined;
    const handleOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setNotifOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [notifOpen]);

  // Signed out: close the panel
  useEffect(() => {
    if (!enabled) setNotifOpen(false);
  }, [enabled]);

  const toggle = () => {
    if (!notifOpen) notifications.loadFirstPage();
    setNotifOpen(!notifOpen);
  };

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

      {enabled && (
        <button
          type="button"
          onClick={toggle}
          className="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 dark:text-purple-200 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 hover:bg-purple-50 dark:hover:bg-purple-500/15 transition relative"
          aria-label={unreadCount > 0 ? `${text.title} (${text.unreadLabel(unreadCount)})` : text.title}
          aria-expanded={notifOpen}
          aria-haspopup="true"
          data-testid="notif-bell"
        >
          <BellIcon className="w-5 h-5" />
          {unreadCount > 0 && (
            <span
              data-testid="notif-badge"
              className="absolute top-1 end-1 min-w-[16px] h-4 px-1 bg-fuchsia-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white dark:border-[#120a29]"
            >
              {badgeText(unreadCount)}
            </span>
          )}
        </button>
      )}

      {enabled && notifOpen && (
        <NotificationPanel
          language={language}
          text={text}
          notifications={notifications}
          onClose={() => setNotifOpen(false)}
        />
      )}
    </div>
  );
}

function NotificationPanel({ language, text, notifications, onClose }) {
  const navigate = useNavigate();
  const { items, status, unreadCount, hasMore, loadingMore, moreError } = notifications;
  const [markingAll, setMarkingAll] = useState(false);
  const [markAllFailed, setMarkAllFailed] = useState(false);

  const markAll = async () => {
    setMarkingAll(true);
    setMarkAllFailed(false);
    try {
      await notifications.markAllRead();
    } catch {
      setMarkAllFailed(true);
    } finally {
      setMarkingAll(false);
    }
  };

  const open = (item) => {
    // Marked read on the server in the background; it stays unread here if that fails
    if (!item.isRead) notifications.markRead(item.id);
    const target = notificationTarget(item);
    onClose();
    if (target) navigate(target);
  };

  return (
    <div
      role="dialog"
      aria-label={text.title}
      data-testid="notif-panel"
      className="fixed sm:absolute top-16 sm:top-12 inset-x-4 sm:inset-x-auto sm:end-0 sm:w-96 bg-white dark:bg-[#160d30] border border-gray-100 dark:border-purple-500/30 rounded-2xl shadow-2xl z-50 overflow-hidden animate-fade-in"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-100 dark:border-purple-500/20">
        <h3 className="text-sm font-bold text-gray-900 dark:text-white">
          {text.title}
          {unreadCount > 0 && (
            <span className="ms-2 text-[11px] font-semibold text-[#8c3ddd] dark:text-fuchsia-300">
              {text.unreadLabel(unreadCount)}
            </span>
          )}
        </h3>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAll}
            disabled={markingAll}
            className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline flex items-center gap-1 disabled:opacity-60 disabled:no-underline shrink-0"
          >
            <CheckIcon className="w-3.5 h-3.5" />
            {markingAll ? text.markingAll : text.markAllRead}
          </button>
        )}
      </div>

      {markAllFailed && (
        <p role="alert" className="px-4 py-2 text-xs font-semibold text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-500/10">
          {text.markAllError}
        </p>
      )}

      <div className="max-h-[22rem] overflow-y-auto">
        {status === "loading" || status === "idle" ? (
          <div role="status" aria-label={text.loading} className="p-3 space-y-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex gap-3 p-1">
                <span className="mt-1.5 w-2 h-2 rounded-full bg-gray-200 dark:bg-white/10" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-1/2 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
                  <div className="h-3 w-5/6 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
                </div>
              </div>
            ))}
          </div>
        ) : status === "error" ? (
          <div role="alert" className="p-6 text-center space-y-3">
            <p className="text-xs font-semibold text-gray-600 dark:text-purple-200">{text.loadError}</p>
            <button
              type="button"
              onClick={() => notifications.loadFirstPage()}
              className="px-4 py-1.5 rounded-full text-xs font-bold bg-[#8c3ddd] text-white hover:bg-[#7a2fc8] transition"
            >
              {text.retry}
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-6 text-center space-y-1">
            <p className="text-xs font-bold text-gray-500 dark:text-purple-200">{text.empty}</p>
            <p className="text-[11px] text-gray-400 dark:text-purple-300/60">{text.emptyHint}</p>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-gray-100 dark:divide-purple-500/15">
              {items.map((item) => {
                const { title, message } = localizeNotification(item, language);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => open(item)}
                      data-notification-id={item.id}
                      className={`w-full text-start p-3.5 transition hover:bg-purple-50/60 dark:hover:bg-purple-500/10 flex items-start gap-3 ${
                        !item.isRead ? "bg-purple-50/40 dark:bg-purple-900/20" : ""
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                          !item.isRead ? "bg-[#8c3ddd] dark:bg-fuchsia-400" : "bg-gray-300 dark:bg-purple-800"
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                            {!item.isRead && <span className="sr-only">{text.newBadge}: </span>}
                            {title}
                          </p>
                          <time dateTime={item.createdAt} className="text-[10px] text-gray-400 shrink-0">
                            {formatRelativeTime(item.createdAt, language)}
                          </time>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-purple-200/75 mt-1 leading-relaxed break-words">
                          {message}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
            {(hasMore || moreError) && (
              <div className="p-3 text-center border-t border-gray-100 dark:border-purple-500/15">
                {moreError && <p className="text-[11px] text-red-600 dark:text-red-300 mb-2">{text.loadMoreError}</p>}
                <button
                  type="button"
                  onClick={() => notifications.loadMore()}
                  disabled={loadingMore}
                  className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline disabled:opacity-60"
                >
                  {loadingMore ? text.loadingMore : moreError ? text.retry : text.loadMore}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
