import ListingCard from "./ListingCard";
import { RefreshIcon } from "../Icons";
import { categoryName } from "../../i18n/providerMessages";

export const chipClass = (active) =>
  `px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition ${
    active
      ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
      : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200 hover:border-[#8c3ddd]"
  }`;

const panelClass =
  "bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/20 rounded-3xl p-8 text-center space-y-3";

/**
 * Category chips from GET /api/categories.
 * - active: the selected slug, or null for "all"
 * - onSelect(slug | null)
 */
export function CategoryChips({ categories, status, active, onSelect, onRetry, language, text }) {
  return (
    <div>
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-hide" role="group" aria-label={text.categoriesTitle}>
        <button type="button" onClick={() => onSelect(null)} aria-pressed={!active} className={chipClass(!active)}>
          {text.allCategories}
        </button>
        {status === "loading" &&
          [0, 1, 2, 3].map((i) => (
            <span key={i} className="h-8 w-20 shrink-0 rounded-full bg-gray-100 dark:bg-white/10 animate-pulse" />
          ))}
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            data-testid="category-chip"
            onClick={() => onSelect(cat.slug)}
            aria-pressed={active === cat.slug}
            title={(language === "ar" ? cat.descriptionAr : cat.descriptionEn) || undefined}
            className={chipClass(active === cat.slug)}
          >
            {categoryName(cat, language)}
          </button>
        ))}
      </div>
      {status === "error" && (
        <p role="alert" className="mt-2 text-xs font-semibold text-amber-600 dark:text-amber-300 flex items-center gap-2">
          {text.categoriesError}
          <button type="button" onClick={onRetry} className="underline font-bold">
            {text.retry}
          </button>
        </p>
      )}
      {status === "ready" && categories.length === 0 && (
        <p className="mt-2 text-xs font-semibold text-gray-500 dark:text-purple-200/75">{text.categoriesEmpty}</p>
      )}
    </div>
  );
}

/**
 * Listings grid with loading / error / empty states.
 * - cardHref(listing) and cardAction: optional overrides passed to each card
 */
export function ListingsGrid({ listings, status, onRetry, emptyText, language, text, cardText, cardHref, cardAction }) {
  if (status === "loading") {
    return (
      <div role="status" aria-label={text.loading} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-white dark:bg-[#150c2e]/90 rounded-3xl border border-gray-100 dark:border-purple-500/20 overflow-hidden">
            <div className="h-44 bg-gray-100 dark:bg-white/10 animate-pulse" />
            <div className="p-4 space-y-2.5">
              <div className="h-4 w-3/4 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
              <div className="h-3 w-1/2 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
            </div>
          </div>
        ))}
        <span className="sr-only">{text.loading}</span>
      </div>
    );
  }
  if (status === "error") {
    return (
      <div role="alert" className={panelClass}>
        <p className="text-sm font-bold text-gray-700 dark:text-purple-100">{text.listingsError}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
        >
          <RefreshIcon className="w-4 h-4" />
          {text.retry}
        </button>
      </div>
    );
  }
  if (listings.length === 0) {
    return (
      <div className={panelClass} data-testid="listings-empty">
        <p className="text-sm font-bold text-gray-600 dark:text-purple-200">{emptyText}</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
      {listings.map((listing) => (
        <ListingCard
          key={listing.id}
          listing={listing}
          language={language}
          text={cardText}
          href={cardHref ? cardHref(listing) : undefined}
          actionLabel={cardAction}
        />
      ))}
    </div>
  );
}
