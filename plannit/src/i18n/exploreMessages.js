// src/i18n/exploreMessages.js
// Texts (English/Arabic) and pure helpers for the Explore page, which browses real
// marketplace listings from GET /api/listings. The backend decides what is public
// (APPROVED + available + active category); these helpers only build the query.

import { normalizeAmountInput } from "../utils/money";
import { LIMITS } from "./providerMessages";

const messages = {
  en: {
    searchPlaceholder: "Search these results by name, area or provider",
    filtersTitle: "Filters",
    cityLabel: "City",
    anyCity: "All cities",
    minPriceLabel: "Min price (JOD)",
    maxPriceLabel: "Max price (JOD)",
    minCapacityLabel: "Min guests",
    applyFilters: "Apply",
    resetFilters: "Reset",
    priceFilterNote: "Price filters use the listed amount; listings priced on request are hidden while a price filter is set.",
    loading: "Loading listings...",
    errorTitle: "We couldn't load the listings.",
    retry: "Try again",
    emptyAll: "No listings are published yet. Please check back soon.",
    emptyFiltered: "No listings match these filters.",
    emptySearch: "No loaded listings match your search.",
    clearFilters: "Clear filters",
    loadMore: "Load more",
    loadingMore: "Loading...",
    resultsCount: (shown, total) => (shown === total ? `${total} listings` : `Showing ${shown} of ${total} listings`),
    capacity: (n) => `Up to ${n} guests`,
    byProvider: (name) => `By ${name}`,
    viewDetails: "View details",
    categoriesError: "Categories could not be loaded; showing all listings.",
    errPrice: "Enter a valid price (numbers only, up to 2 decimals).",
    errPriceRange: "The minimum price can't be higher than the maximum price.",
    errCapacity: `Guests must be a whole number between 1 and ${LIMITS.CAPACITY_MAX}.`,
  },
  ar: {
    searchPlaceholder: "ابحث في هذه النتائج بالاسم أو المنطقة أو مقدّم الخدمة",
    filtersTitle: "الفلاتر",
    cityLabel: "المدينة",
    anyCity: "كل المدن",
    minPriceLabel: "أقل سعر (دينار)",
    maxPriceLabel: "أعلى سعر (دينار)",
    minCapacityLabel: "أقل عدد ضيوف",
    applyFilters: "تطبيق",
    resetFilters: "إعادة ضبط",
    priceFilterNote: "فلاتر السعر تعتمد على السعر المعلن؛ الإعلانات ذات السعر عند الطلب تختفي عند تحديد سعر.",
    loading: "جارٍ تحميل الإعلانات...",
    errorTitle: "تعذّر تحميل الإعلانات.",
    retry: "حاول مرة أخرى",
    emptyAll: "لا توجد إعلانات منشورة بعد. عد لاحقاً.",
    emptyFiltered: "لا توجد إعلانات تطابق هذه الفلاتر.",
    emptySearch: "لا توجد إعلانات محمّلة تطابق بحثك.",
    clearFilters: "مسح الفلاتر",
    loadMore: "عرض المزيد",
    loadingMore: "جارٍ التحميل...",
    resultsCount: (shown, total) => (shown === total ? `${total} إعلان` : `عرض ${shown} من ${total} إعلان`),
    capacity: (n) => `حتى ${n} ضيف`,
    byProvider: (name) => `بواسطة ${name}`,
    viewDetails: "عرض التفاصيل",
    categoriesError: "تعذّر تحميل الفئات؛ يتم عرض جميع الإعلانات.",
    errPrice: "أدخل سعراً صحيحاً (أرقام فقط، حتى منزلتين عشريتين).",
    errPriceRange: "لا يمكن أن يكون أقل سعر أعلى من أعلى سعر.",
    errCapacity: `يجب أن يكون عدد الضيوف رقماً صحيحاً بين 1 و ${LIMITS.CAPACITY_MAX}.`,
  },
};

export function exploreText(language) {
  return messages[language] || messages.en;
}

export const EXPLORE_PAGE_SIZE = 24;
export const EMPTY_EXPLORE_FILTERS = Object.freeze({ city: "", minPrice: "", maxPrice: "", minCapacity: "" });

const MONEY_RE = /^\d{1,10}(\.\d{1,2})?$/;
const SLUG_RE = /^[a-z0-9-]{1,60}$/;

/**
 * Validates the filter form (same rules as the backend query validator).
 * Accepts Arabic digits. Returns { values, errorKey } where values are API-ready strings.
 */
export function validateExploreFilters(form) {
  const minPrice = normalizeAmountInput(form.minPrice);
  const maxPrice = normalizeAmountInput(form.maxPrice);
  const minCapacity = normalizeAmountInput(form.minCapacity);

  if ((minPrice && !MONEY_RE.test(minPrice)) || (maxPrice && !MONEY_RE.test(maxPrice))) {
    return { values: null, errorKey: "errPrice" };
  }
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    return { values: null, errorKey: "errPriceRange" };
  }
  if (minCapacity) {
    const n = Number(minCapacity);
    if (!/^\d+$/.test(minCapacity) || n < 1 || n > LIMITS.CAPACITY_MAX) {
      return { values: null, errorKey: "errCapacity" };
    }
  }
  return {
    values: { city: (form.city || "").trim(), minPrice, maxPrice, minCapacity },
    errorKey: null,
  };
}

/**
 * Resolves the :categoryId route parameter to a real category slug.
 * Unknown values fall back to "all" once categories are known.
 */
export function resolveCategorySlug(param, categories) {
  if (!param || !SLUG_RE.test(param)) return null;
  if (Array.isArray(categories) && categories.length > 0) {
    return categories.some((c) => c.slug === param) ? param : null;
  }
  return param;
}

/** Builds the GET /api/listings query from the active category and applied filters */
export function buildListingsQuery({ category, filters = EMPTY_EXPLORE_FILTERS, page = 1, limit = EXPLORE_PAGE_SIZE }) {
  const query = { page, limit };
  if (category) query.category = category;
  if (filters.city) query.city = filters.city;
  if (filters.minPrice) query.minPrice = filters.minPrice;
  if (filters.maxPrice) query.maxPrice = filters.maxPrice;
  if (filters.minCapacity) query.minCapacity = filters.minCapacity;
  return query;
}

export const hasActiveFilters = (filters) =>
  Boolean(filters.city || filters.minPrice || filters.maxPrice || filters.minCapacity);

/** Local text search within already-loaded listing cards (the API has no text search) */
export function matchesListingSearch(listing, query) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    listing.titleEn,
    listing.titleAr,
    listing.area,
    listing.city,
    listing.providerName,
    listing.category?.nameEn,
    listing.category?.nameAr,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(q);
}
