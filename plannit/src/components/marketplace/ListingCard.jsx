import { Link } from "react-router-dom";
import { BriefcaseIcon, PinIcon, UsersIcon } from "../Icons";
import { FALLBACK_IMG, handleImgError } from "../../utils/images";
import { categoryName, listingLocation, listingPrice, listingTitle } from "../../i18n/providerMessages";

/**
 * Card for one public marketplace listing (a card from GET /api/listings).
 * Shared by Explore, the signed-in Home page and the public homepage.
 *
 * - text: { byProvider(name), capacity(n), viewDetails } (see i18n/exploreMessages.js)
 * - href: where the card leads (defaults to the listing details page)
 * - actionLabel: label of the bottom button (defaults to text.viewDetails)
 */
export default function ListingCard({ listing, language, text, href, actionLabel }) {
  const title = listingTitle(listing, language);
  const target = href || `/listings/${encodeURIComponent(listing.id)}`;
  const action = actionLabel || text.viewDetails;
  return (
    <article
      data-testid="listing-card"
      className="bg-white dark:bg-[#150c2e]/90 rounded-3xl border border-gray-100 dark:border-purple-500/20 shadow-sm hover:shadow-xl transition overflow-hidden flex flex-col"
    >
      <Link to={target} className="h-44 relative block" tabIndex={-1} aria-hidden="true">
        <img
          src={listing.coverImage || FALLBACK_IMG}
          alt=""
          loading="lazy"
          onError={handleImgError}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
        {listing.category && (
          <span className="absolute bottom-3 start-3 bg-[#8c3ddd] text-white text-[11px] font-bold px-3 py-1 rounded-full shadow">
            {categoryName(listing.category, language)}
          </span>
        )}
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <h3 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white leading-snug">
            <Link to={target} className="hover:text-[#8c3ddd] dark:hover:text-fuchsia-300">
              {title}
            </Link>
          </h3>
          <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-purple-200/75 mt-1.5">
            <PinIcon className="w-3.5 h-3.5 shrink-0 text-[#8c3ddd] dark:text-fuchsia-400" />
            <span className="truncate">{listingLocation(listing, language)}</span>
          </div>
          {listing.providerName && (
            <div className="flex items-center gap-1 text-xs text-gray-500 dark:text-purple-200/75 mt-1">
              <BriefcaseIcon className="w-3.5 h-3.5 shrink-0 text-[#8c3ddd] dark:text-fuchsia-400" />
              <span className="truncate">{text.byProvider(listing.providerName)}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 mt-2.5">
            {listing.capacity ? (
              <span className="flex items-center gap-1 text-xs font-bold text-gray-700 dark:text-purple-100">
                <UsersIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-400" />
                {text.capacity(listing.capacity)}
              </span>
            ) : (
              <span />
            )}
            <span className="text-xs font-extrabold text-[#8c3ddd] dark:text-fuchsia-300 text-end">
              {listingPrice(listing, language)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-purple-500/15">
          <Link
            to={target}
            aria-label={`${action}: ${title}`}
            className="bg-purple-50 hover:bg-purple-100 dark:bg-purple-500/20 dark:hover:bg-purple-500/30 text-[#8c3ddd] dark:text-purple-100 border border-purple-100 dark:border-purple-400/25 text-xs font-bold py-2 px-4 rounded-full transition"
          >
            {action}
          </Link>
        </div>
      </div>
    </article>
  );
}
