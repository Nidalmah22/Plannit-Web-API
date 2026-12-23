// src/utils/listingLinks.js
// Google Maps and contact links for marketplace listings. No map SDK or API key is used:
// providers paste a Google Maps link (and optionally coordinates); customers get an
// "Open in Google Maps" link, a keyless embedded preview when coordinates exist, and
// Call / WhatsApp / Email actions built from the listing's own contact fields.

// Same host rules as backend/services/listingRules.js (the backend stays the authority)
const GOOGLE_HOST_RE = /^(www\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/;
const GOOGLE_MAPS_HOST_RE = /^maps\.google\.[a-z]{2,3}(\.[a-z]{2})?$/;

export function isGoogleMapsUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  if (GOOGLE_HOST_RE.test(host)) return url.pathname === "/maps" || url.pathname.startsWith("/maps/");
  if (GOOGLE_MAPS_HOST_RE.test(host)) return true;
  if (host === "maps.app.goo.gl") return url.pathname.length > 1;
  if (host === "goo.gl") return url.pathname.startsWith("/maps/");
  return false;
}

export const isValidLatitude = (value) => Number.isFinite(value) && value >= -90 && value <= 90;
export const isValidLongitude = (value) => Number.isFinite(value) && value >= -180 && value <= 180;

/**
 * Reads coordinates from a full Google Maps link when they are in it:
 *   .../@31.95,35.88,15z   ...?q=31.95,35.88   ...!3d31.95!4d35.88
 * Short links (maps.app.goo.gl) carry no coordinates: returns null.
 */
export function coordinatesFromMapUrl(value) {
  const text = decodeURIComponent(String(value || ""));
  const patterns = [
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/,
    /@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/,
    /[?&](?:q|query|ll|center)=(-?\d{1,2}(?:\.\d+)?),\s*(-?\d{1,3}(?:\.\d+)?)/,
  ];
  for (const re of patterns) {
    const match = text.match(re);
    if (match) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (isValidLatitude(lat) && isValidLongitude(lng)) {
        return { latitude: Math.round(lat * 1e6) / 1e6, longitude: Math.round(lng * 1e6) / 1e6 };
      }
    }
  }
  return null;
}

const hasCoordinates = (listing) => listing?.latitude != null && listing?.longitude != null;

/** Link for "Open in Google Maps": the provider's link, else coordinates, else the address */
export function googleMapsOpenUrl(listing, addressText = "") {
  if (listing?.mapUrl && isGoogleMapsUrl(listing.mapUrl)) return listing.mapUrl;
  const query = hasCoordinates(listing) ? `${listing.latitude},${listing.longitude}` : addressText.trim();
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : null;
}

/** Keyless embedded map preview, only when exact coordinates are known */
export function googleMapsEmbedUrl(listing, language = "en") {
  if (!hasCoordinates(listing)) return null;
  const q = `${listing.latitude},${listing.longitude}`;
  return `https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&hl=${language === "ar" ? "ar" : "en"}&output=embed`;
}

// ---- Contact actions ----

export function telUrl(phone) {
  const digits = String(phone || "").replace(/[^\d+]/g, "");
  return digits ? `tel:${digits}` : null;
}

/** wa.me needs the international number as digits only (no "+" or "00") */
export function whatsappUrl(phone) {
  const digits = String(phone || "").replace(/^\s*00/, "").replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

export function mailtoUrl(email) {
  return email ? `mailto:${encodeURIComponent(email).replace(/%40/g, "@")}` : null;
}
