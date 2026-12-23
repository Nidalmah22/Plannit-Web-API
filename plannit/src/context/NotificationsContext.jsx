// src/context/NotificationsContext.jsx
// Real in-app notifications (Phase P4), backed by /api/notifications.
//
// - The unread count is fetched when a user signs in, every NOTIFICATION_POLL_MS while the
//   page is visible, and when the window regains focus (no WebSockets or push in this phase).
// - The list is loaded page by page when the bell is opened ("Load more" for older ones).
// - Read state only changes after the backend confirms it.
// - Everything resets when the signed-in user changes, and late responses for a previous
//   user are ignored.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import { notificationsApi } from "../services/notificationsApi";
import { NOTIFICATION_PAGE_SIZE, NOTIFICATION_POLL_MS } from "../i18n/notificationMessages";

const NotificationsContext = createContext(null);

const EMPTY = {
  items: [],
  status: "idle", // idle | loading | ready | error
  error: null,
  page: 0,
  totalPages: 0,
  loadingMore: false,
  moreError: null,
};

export function NotificationsProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id || null;

  const [unreadCount, setUnreadCount] = useState(0);
  const [list, setList] = useState(EMPTY);

  // Bumped whenever the user changes: responses started for an older value are dropped
  const generation = useRef(0);
  // Only the latest first-page load may write the list
  const loadId = useRef(0);
  const loadingMoreRef = useRef(false);

  useEffect(() => {
    generation.current += 1;
    setUnreadCount(0);
    setList(EMPTY);
    loadingMoreRef.current = false;
  }, [userId]);

  const refreshCount = useCallback(async () => {
    if (!userId) return;
    const gen = generation.current;
    try {
      const data = await notificationsApi.unreadCount();
      if (gen === generation.current) setUnreadCount(data.unreadCount);
    } catch {
      // Keep the last known count; the next refresh tries again
    }
  }, [userId]);

  const loadFirstPage = useCallback(async () => {
    if (!userId) return;
    const gen = generation.current;
    const id = ++loadId.current;
    setList((prev) => ({ ...prev, status: prev.items.length ? prev.status : "loading", error: null }));
    try {
      const { data, meta } = await notificationsApi.list({ page: 1, limit: NOTIFICATION_PAGE_SIZE });
      if (gen !== generation.current || id !== loadId.current) return;
      setList({
        ...EMPTY,
        items: data.notifications,
        status: "ready",
        page: meta.page,
        totalPages: meta.totalPages,
      });
      setUnreadCount(meta.unreadCount);
    } catch (error) {
      if (gen !== generation.current || id !== loadId.current) return;
      setList((prev) => ({ ...prev, status: prev.items.length ? "ready" : "error", error }));
    }
  }, [userId]);

  const loadMore = useCallback(async () => {
    if (!userId || loadingMoreRef.current) return;
    const gen = generation.current;
    const nextPage = list.page + 1;
    loadingMoreRef.current = true;
    setList((prev) => ({ ...prev, loadingMore: true, moreError: null }));
    try {
      const { data, meta } = await notificationsApi.list({ page: nextPage, limit: NOTIFICATION_PAGE_SIZE });
      if (gen !== generation.current) return;
      setList((prev) => {
        // New notifications may have shifted the pages: skip any already shown
        const seen = new Set(prev.items.map((item) => item.id));
        return {
          ...prev,
          items: [...prev.items, ...data.notifications.filter((item) => !seen.has(item.id))],
          page: meta.page,
          totalPages: meta.totalPages,
          loadingMore: false,
        };
      });
      setUnreadCount(meta.unreadCount);
    } catch (error) {
      if (gen === generation.current) setList((prev) => ({ ...prev, loadingMore: false, moreError: error }));
    } finally {
      if (gen === generation.current) loadingMoreRef.current = false;
    }
  }, [userId, list.page]);

  /** Marks one notification read on the server; resolves true once confirmed */
  const markRead = useCallback(
    async (notificationId) => {
      const gen = generation.current;
      try {
        const data = await notificationsApi.markRead(notificationId);
        if (gen !== generation.current) return false;
        setList((prev) => ({
          ...prev,
          items: prev.items.map((item) => (item.id === notificationId ? data.notification : item)),
        }));
        setUnreadCount(data.unreadCount);
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  /** Marks every notification read on the server; throws if the backend refuses */
  const markAllRead = useCallback(async () => {
    const gen = generation.current;
    const data = await notificationsApi.markAllRead();
    if (gen !== generation.current) return;
    const readAt = new Date().toISOString();
    setList((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.isRead ? item : { ...item, isRead: true, readAt })),
    }));
    setUnreadCount(data.unreadCount);
  }, []);

  // Unread count: on sign-in, on a timer while visible, and when the user comes back
  useEffect(() => {
    if (!userId) return undefined;
    refreshCount();
    const visible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
    const timer = setInterval(() => {
      if (visible()) refreshCount();
    }, NOTIFICATION_POLL_MS);
    const onFocus = () => refreshCount();
    const onVisibility = () => {
      if (visible()) refreshCount();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [userId, refreshCount]);

  const value = useMemo(
    () => ({
      enabled: Boolean(userId),
      unreadCount,
      items: list.items,
      status: list.status,
      error: list.error,
      hasMore: list.page > 0 && list.page < list.totalPages,
      loadingMore: list.loadingMore,
      moreError: list.moreError,
      refreshCount,
      loadFirstPage,
      loadMore,
      markRead,
      markAllRead,
    }),
    [userId, unreadCount, list, refreshCount, loadFirstPage, loadMore, markRead, markAllRead]
  );

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotifications must be used inside <NotificationsProvider>");
  return ctx;
}
