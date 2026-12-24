import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { listingPrice, listingTitle } from "../../i18n/providerMessages";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { FALLBACK_IMG, handleImgError } from "../../utils/images";
import BookingRequestModal from "../bookings/BookingRequestModal";

// Listing cities are free text; the common English spellings are shown in Arabic
const CITY_AR = {
  amman: "عمّان", irbid: "إربد", zarqa: "الزرقاء", salt: "السلط", balqa: "البلقاء", madaba: "مادبا", karak: "الكرك",
  tafilah: "الطفيلة", maan: "معان", aqaba: "العقبة", jerash: "جرش", ajloun: "عجلون", mafraq: "المفرق",
};

/** The real listings under an answer. Booking opens the usual request form, filled in. */
export default function ChatSuggestions({ groups, details, onBooked }) {
  const { language: appLanguage } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [booking, setBooking] = useState(null);

  return (
    <div className="mt-2 ms-10 w-[calc(100%-2.5rem)] max-w-md space-y-3">
      {groups.map((group) => {
        // Cards speak the language of the answer they sit under, not of the app's buttons
        const ar = /[\u0600-\u06FF]/.test(group.note);
        const language = ar ? "ar" : "en";
        return (
        <section key={group.category} dir={ar ? "rtl" : "ltr"} className="space-y-2">
          <p dir="auto" className="whitespace-pre-line text-xs font-bold text-gray-600 dark:text-purple-200">{group.note}</p>
          {group.listings.map((listing) => {
            const title = listingTitle(listing, language);
            return (
              <article
                key={listing.id}
                className="flex items-center gap-3 p-2 rounded-2xl bg-white dark:bg-[#1b1038] border border-gray-200/80 dark:border-purple-500/25 shadow-sm"
              >
                <button type="button" onClick={() => navigate(`/listings/${listing.id}`)} className="flex flex-1 min-w-0 items-center gap-3 text-start">
                  <img src={listing.coverImage || FALLBACK_IMG} alt="" onError={handleImgError} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-gray-900 dark:text-white truncate">{title}</span>
                    <span className="block text-xs font-semibold text-[#8c3ddd] dark:text-fuchsia-300">
                      {listingPrice(listing, language)}
                      {listing.over ? (ar ? ` (أعلى بـ ${listing.over})` : ` (+${listing.over})`) : ""}
                    </span>
                    <span className="block text-[11px] text-gray-500 dark:text-purple-300/70 truncate">
                      {[(ar && CITY_AR[listing.city?.trim().toLowerCase()]) || listing.city, listing.capacity && (ar ? `بتساع ${listing.capacity}` : `up to ${listing.capacity}`)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
                {listing.bookable && user?.role === "customer" && (
                  <button
                    type="button"
                    onClick={() => setBooking(listing)}
                    className="shrink-0 px-3 py-2 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold"
                  >
                    {ar ? "احجز" : "Book"}
                  </button>
                )}
              </article>
            );
          })}
        </section>
        );
      })}

      <BookingRequestModal
        open={Boolean(booking)}
        listing={booking}
        listingTitleText={booking ? listingTitle(booking, appLanguage) : ""}
        language={appLanguage}
        initial={{
          eventDate: details.date || "",
          guestCount: details.guests ? String(details.guests) : "",
          message: appLanguage === "ar" ? "مرحبا، حابب أحجز لمناسبتي." : "Hello, I would like to book for my event.",
        }}
        onClose={() => setBooking(null)}
        onSent={(sent) => {
          const title = listingTitle(booking, appLanguage);
          setBooking(null);
          onBooked(sent, title);
        }}
      />
    </div>
  );
}
