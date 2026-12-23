import { useCallback, useEffect, useRef, useState } from "react";

export const BOOKING_PAGE_SIZE = 20;
const EMPTY_COUNTS = Object.freeze({ PENDING: 0, ACCEPTED: 0, DECLINED: 0, CANCELLED: 0 });

/**
 * Loads a paginated booking list (customer or provider) for a status filter.
 * fetchPage({ status, page, limit }) must resolve to { data: { bookings }, meta }.
 * Responses that arrive after a newer request started are ignored.
 * Errors are returned raw so the caller can translate them when rendering.
 */
export function useBookingList(fetchPage, statusFilter) {
  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | error
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState(null);
  const requestRef = useRef(0);

  const reload = useCallback(
    async ({ quiet = false } = {}) => {
      const requestId = ++requestRef.current;
      if (!quiet) setState("loading");
      setError(null);
      setMoreError(null);
      try {
        const { data, meta: pageMeta } = await fetchPage({ status: statusFilter || undefined, page: 1, limit: BOOKING_PAGE_SIZE });
        if (requestId !== requestRef.current) return;
        setBookings(data.bookings || []);
        setMeta(pageMeta);
        setState("ready");
      } catch (err) {
        if (requestId !== requestRef.current) return;
        setError(err);
        setState("error");
      }
    },
    [fetchPage, statusFilter]
  );

  useEffect(() => {
    reload();
  }, [reload]);

  const loadMore = async () => {
    if (!meta || loadingMore || meta.page >= meta.totalPages) return;
    const requestId = requestRef.current;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const { data, meta: pageMeta } = await fetchPage({
        status: statusFilter || undefined,
        page: meta.page + 1,
        limit: BOOKING_PAGE_SIZE,
      });
      if (requestId !== requestRef.current) return;
      setBookings((prev) => {
        const seen = new Set(prev.map((b) => b.id));
        return [...prev, ...(data.bookings || []).filter((b) => !seen.has(b.id))];
      });
      setMeta(pageMeta);
    } catch (err) {
      if (requestId === requestRef.current) setMoreError(err);
    } finally {
      if (requestId === requestRef.current) setLoadingMore(false);
    }
  };

  /** Replaces one booking in place (after an action) */
  const replace = (booking) => setBookings((prev) => prev.map((b) => (b.id === booking.id ? booking : b)));

  return {
    bookings,
    meta,
    counts: meta?.counts || EMPTY_COUNTS,
    state,
    error,
    loadingMore,
    moreError,
    hasMore: meta ? meta.page < meta.totalPages : false,
    reload,
    loadMore,
    replace,
  };
}
