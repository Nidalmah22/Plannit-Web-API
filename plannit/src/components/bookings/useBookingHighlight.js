// src/components/bookings/useBookingHighlight.js
// When the page was opened with "#booking-<id>" (e.g. from a notification), scrolls to that
// booking card once it is in the list and highlights it briefly. Returns the highlighted id.

import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

const HASH_RE = /^#booking-([A-Za-z0-9_-]{1,50})$/;
const HIGHLIGHT_MS = 2500;

export const bookingAnchorId = (bookingId) => `booking-${bookingId}`;

export function useBookingHighlight(bookings) {
  const location = useLocation();
  const [highlightId, setHighlightId] = useState(null);
  const handled = useRef(null);
  const timer = useRef(null);

  useEffect(() => {
    const match = HASH_RE.exec(location.hash || "");
    if (!match) return;
    const id = match[1];
    const key = `${location.key}:${id}`;
    if (handled.current === key || !bookings.some((booking) => booking.id === id)) return;
    handled.current = key;
    setHighlightId(id);
    document.getElementById(bookingAnchorId(id))?.scrollIntoView?.({ behavior: "smooth", block: "center" });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHighlightId(null), HIGHLIGHT_MS);
  }, [location.hash, location.key, bookings]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return highlightId;
}

export const highlightClass = (active) =>
  `scroll-mt-24 rounded-2xl transition-shadow duration-500 ${
    active ? "ring-2 ring-fuchsia-400 ring-offset-2 ring-offset-white dark:ring-offset-[#0b0620]" : ""
  }`;
