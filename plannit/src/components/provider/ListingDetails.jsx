import { useEffect, useState } from "react";
import {
  categoryName,
  governorateName,
  listingAddress,
  listingPrice,
  listingTitle,
  providerText,
} from "../../i18n/providerMessages";
import { googleMapsEmbedUrl, googleMapsOpenUrl, mailtoUrl, telUrl, whatsappUrl } from "../../utils/listingLinks";
import { FALLBACK_IMG, handleImgError } from "../../utils/images";
import { ChatBubbleIcon, CompassIcon, MailIcon, PhoneIcon, PinIcon, UsersIcon } from "../Icons";
import { businessText } from "../../i18n/adminBusinessMessages";

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 shadow-sm";
const headingClass = "text-xs font-extrabold uppercase tracking-wider text-[#8c3ddd] dark:text-fuchsia-300 mb-2";

/**
 * Customer-facing view of one listing: gallery, price, capacity, description, location
 * (address, map preview, "Open in Google Maps") and contact actions.
 * Used by the public listing page and by the provider's preview.
 * `actions` (optional) is shown at the top of the side panel (e.g. the customer's
 * "Request booking" button on the public page).
 * Only fields that belong to the listing are shown (never the provider's account data).
 */
// Public website link: only https:// links (the backend checks this as well)
function websiteHref(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}
const websiteHost = (value) => {
  try {
    return new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return value;
  }
};

export default function ListingDetails({ listing, language, actions = null }) {
  const text = providerText(language);
  const [active, setActive] = useState(0);
  useEffect(() => setActive(0), [listing?.id]);

  const title = listingTitle(listing, language);
  const otherTitle = language === "ar" ? listing.titleEn : listing.titleAr;
  const description =
    (language === "ar" ? listing.descriptionAr || listing.descriptionEn : listing.descriptionEn || listing.descriptionAr) || "";
  const images = listing.images?.length ? listing.images : [];
  const current = images[Math.min(active, images.length - 1)];
  const address = listingAddress(listing, language);
  const areaCity = [listing.area, governorateName(listing.city, language)].filter(Boolean).join(language === "ar" ? "، " : ", ");
  const mapEmbed = googleMapsEmbedUrl(listing, language);
  const mapsLink = googleMapsOpenUrl(listing, [listing.locationEn, listing.area, listing.city].filter(Boolean).join(", "));

  const contacts = [
    listing.contactPhone && { key: "call", href: telUrl(listing.contactPhone), label: text.call, value: listing.contactPhone, Icon: PhoneIcon },
    listing.whatsappPhone && {
      key: "whatsapp",
      href: whatsappUrl(listing.whatsappPhone),
      label: text.whatsapp,
      value: listing.whatsappPhone,
      Icon: ChatBubbleIcon,
      external: true,
    },
    listing.contactEmail && { key: "email", href: mailtoUrl(listing.contactEmail), label: text.email, value: listing.contactEmail, Icon: MailIcon },
    websiteHref(listing.websiteUrl) && {
      key: "website",
      href: websiteHref(listing.websiteUrl),
      label: businessText(language).website,
      value: websiteHost(listing.websiteUrl),
      Icon: CompassIcon,
      external: true,
    },
  ].filter((c) => c && c.href);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5">
      <div className="space-y-5 min-w-0">
        {/* Gallery */}
        <div className={`${cardClass} overflow-hidden`}>
          <div className="aspect-[16/9] bg-gradient-to-br from-[#190a40] via-[#5b21e6] to-[#a21caf]">
            <img
              src={current?.url || FALLBACK_IMG}
              alt={current ? text.photoOf(title, active + 1) : ""}
              onError={handleImgError}
              className="w-full h-full object-cover"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 p-3 overflow-x-auto">
              {images.map((image, index) => (
                <button
                  key={image.id || image.url}
                  type="button"
                  onClick={() => setActive(index)}
                  aria-label={text.photoOf(title, index + 1)}
                  aria-current={index === active ? "true" : undefined}
                  className={`w-16 h-12 rounded-lg overflow-hidden shrink-0 border-2 transition ${
                    index === active ? "border-[#8c3ddd]" : "border-transparent opacity-70 hover:opacity-100"
                  }`}
                >
                  <img src={image.url} alt="" onError={handleImgError} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Title + description */}
        <section className={`${cardClass} p-5`}>
          <p className="text-[11px] font-bold text-[#8c3ddd] dark:text-fuchsia-300">{categoryName(listing.category, language)}</p>
          <h2 dir="auto" className="text-xl sm:text-2xl font-extrabold text-gray-900 dark:text-white mt-0.5">
            {title}
          </h2>
          {otherTitle && otherTitle !== title && (
            <p dir="auto" className="text-sm text-gray-500 dark:text-purple-200/70">
              {otherTitle}
            </p>
          )}
          {listing.providerName && (
            <p dir="auto" className="text-xs text-gray-500 dark:text-purple-200/70 mt-1">
              {text.byProvider(listing.providerName)}
            </p>
          )}
          {areaCity && (
            <p dir="auto" className="text-xs text-gray-600 dark:text-purple-200/80 flex items-center gap-1 mt-2">
              <PinIcon className="w-3.5 h-3.5 shrink-0" />
              {areaCity}
            </p>
          )}
          {description && (
            <>
              <h3 className={`${headingClass} mt-5`}>{text.aboutService}</h3>
              <p dir="auto" className="text-sm leading-relaxed text-gray-700 dark:text-purple-100/90 whitespace-pre-line">
                {description}
              </p>
            </>
          )}
        </section>

        {/* Location */}
        {(address || mapsLink) && (
          <section className={`${cardClass} p-5`}>
            <h3 className={headingClass}>{text.locationHeading}</h3>
            {address && (
              <p dir="auto" className="text-sm font-semibold text-gray-800 dark:text-white">
                {address}
              </p>
            )}
            {listing.landmark && (
              <p dir="auto" className="text-xs text-gray-500 dark:text-purple-200/70 mt-1">
                {text.landmarkLabel}: {listing.landmark}
              </p>
            )}
            {mapEmbed && (
              <iframe
                title={text.mapPreview}
                src={mapEmbed}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full h-56 rounded-xl border border-gray-200 dark:border-purple-500/25 mt-3"
              />
            )}
            {mapsLink && (
              <a
                href={mapsLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-3 text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline"
              >
                <PinIcon className="w-3.5 h-3.5" />
                {text.openInMaps} ↗
              </a>
            )}
          </section>
        )}
      </div>

      {/* Side panel: price, capacity, contact */}
      <aside className="space-y-5 lg:sticky lg:top-4 self-start">
        {actions}
        <section className={`${cardClass} p-5 space-y-3`}>
          <div>
            <p className="text-[11px] font-bold text-gray-400 dark:text-purple-300/60">{text.priceLabel}</p>
            <p className="text-lg font-extrabold text-[#8c3ddd] dark:text-fuchsia-300">{listingPrice(listing, language)}</p>
            {listing.pricingType && listing.pricingType !== "CUSTOM_QUOTE" && (
              <p className="text-[11px] text-gray-500 dark:text-purple-300/70">{text.pricingTypes[listing.pricingType]}</p>
            )}
          </div>
          {listing.capacity != null && (
            <div className="flex items-center gap-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 px-3 py-2.5">
              <UsersIcon className="w-4 h-4 text-[#8c3ddd] dark:text-fuchsia-300" />
              <div>
                <p className="text-[11px] font-bold text-gray-500 dark:text-purple-300/70">{text.capacityLabel}</p>
                <p className="text-sm font-extrabold text-gray-900 dark:text-white">{text.upToGuests(listing.capacity)}</p>
              </div>
            </div>
          )}
        </section>

        <section className={`${cardClass} p-5`}>
          <h3 className={headingClass}>{text.contactHeading}</h3>
          {contacts.length === 0 ? (
            <p className="text-xs text-gray-500 dark:text-purple-300/70">{text.noContact}</p>
          ) : (
            <div className="space-y-2">
              {contacts.map(({ key, href, label, value, Icon, external }) => (
                <a
                  key={key}
                  href={href}
                  {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 transition ${
                    key === "whatsapp"
                      ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                      : key === "call"
                      ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                      : "border border-gray-200 dark:border-purple-500/30 text-gray-800 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-xs font-bold">{label}</span>
                  <span dir="ltr" className="text-[11px] opacity-85 ms-auto truncate">
                    {value}
                  </span>
                </a>
              ))}
            </div>
          )}
        </section>
      </aside>
    </div>
  );
}
