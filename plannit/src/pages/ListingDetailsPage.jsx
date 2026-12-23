import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../context/AppDataContext";
import AppShell from "../components/AppShell";
import ListingDetails from "../components/provider/ListingDetails";
import BookingRequestModal from "../components/bookings/BookingRequestModal";
import { BackIcon, CalendarIcon, CheckIcon, RefreshIcon } from "../components/Icons";
import { listingsApi } from "../services/listingsApi";
import { getProviderError, listingTitle, providerText } from "../i18n/providerMessages";
import { bookingText } from "../i18n/bookingMessages";
import { businessText } from "../i18n/adminBusinessMessages";

// Public details of an approved marketplace listing (/listings/:listingId)
export default function ListingDetailsPage() {
  const { listingId } = useParams();
  const navigate = useNavigate();
  const { language } = useLanguage();
  const text = providerText(language);
  const bText = bookingText(language);
  const { user } = useAuth();
  const { pushToast } = useAppData();
  // Only customers send booking requests (the backend enforces the role as well)
  const isCustomer = user?.role === "customer";
  const directory = businessText(language);
  const [bookingOpen, setBookingOpen] = useState(false);
  const [sentBooking, setSentBooking] = useState(null);

  const [listing, setListing] = useState(null);
  const [status, setStatus] = useState("loading"); // loading | ready | notFound | error
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setStatus("loading");
    try {
      const data = await listingsApi.get(listingId);
      setListing(data.listing);
      setSentBooking(null);
      setStatus("ready");
    } catch (err) {
      if (err?.code === "NOT_FOUND" || err?.code === "VALIDATION_ERROR") {
        setStatus("notFound");
      } else {
        setError(getProviderError(err, language).message);
        setStatus("error");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  useEffect(() => {
    load();
  }, [load]);

  const backButton = (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/explore"))}
      className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-purple-200/80 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 mb-4"
    >
      <BackIcon className="w-4 h-4 rtl:rotate-180" />
      {text.back}
    </button>
  );

  return (
    <AppShell title={status === "ready" ? listingTitle(listing, language) : text.loading}>
      {backButton}
      {status === "loading" && (
        <div role="status" aria-label={text.loading} className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-5">
          <div className="aspect-[16/9] rounded-2xl bg-gray-100 dark:bg-white/10 animate-pulse" />
          <div className="h-48 rounded-2xl bg-gray-100 dark:bg-white/10 animate-pulse" />
        </div>
      )}
      {status === "notFound" && (
        <div className="bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 p-8 text-center space-y-2">
          <h2 className="font-extrabold text-gray-900 dark:text-white">{text.listingNotFound}</h2>
          <p className="text-xs text-gray-500 dark:text-purple-200/75">{text.listingNotFoundBody}</p>
        </div>
      )}
      {status === "error" && (
        <div className="bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 p-6 text-center space-y-3">
          <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400">
            {error}
          </p>
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
          >
            <RefreshIcon className="w-4 h-4" />
            {text.retry}
          </button>
        </div>
      )}
      {status === "ready" && (
        <ListingDetails
          listing={listing}
          language={language}
          actions={
            // Businesses listed by PLANNIT with the owner's permission take no booking requests
            // yet (the backend refuses them too): customers contact them directly.
            listing.bookable === false ? (
              <section
                data-testid="contact-directly"
                className="bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 shadow-sm p-5 space-y-1.5"
              >
                <h2 className="text-sm font-extrabold text-gray-900 dark:text-white">{directory.contactDirectlyTitle}</h2>
                <p className="text-xs text-gray-500 dark:text-purple-200/75">{directory.contactDirectlyBody}</p>
              </section>
            ) : isCustomer ? (
              <section className="bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 shadow-sm p-5 space-y-3">
                {sentBooking ? (
                  <div role="status" className="flex items-start gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 px-3 py-2.5">
                    <CheckIcon className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-300" />
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-200">{bText.requestSent}</p>
                  </div>
                ) : (
                  <p className="text-xs text-gray-500 dark:text-purple-200/75">{bText.requestIntro}</p>
                )}
                <button
                  type="button"
                  onClick={() => setBookingOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-sm font-bold shadow-cosmic hover:opacity-95 transition"
                >
                  <CalendarIcon className="w-4 h-4" />
                  {bText.requestBooking}
                </button>
                {sentBooking && (
                  <Link
                    to="/bookings"
                    className="block text-center text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline"
                  >
                    {bText.viewMyBookings}
                  </Link>
                )}
              </section>
            ) : (
              <p className="text-[11px] font-semibold rounded-xl px-3.5 py-2.5 bg-purple-50 text-[#8c3ddd] dark:bg-purple-500/15 dark:text-fuchsia-200">
                {bText.customersOnly}
              </p>
            )
          }
        />
      )}
      {isCustomer && status === "ready" && listing.bookable !== false && (
        <BookingRequestModal
          open={bookingOpen}
          listing={listing}
          listingTitleText={listingTitle(listing, language)}
          language={language}
          onClose={() => setBookingOpen(false)}
          onSent={(booking) => {
            // Reached only after the backend confirmed the request (201)
            setBookingOpen(false);
            setSentBooking(booking);
            pushToast(bText.requestSent, "success");
          }}
        />
      )}
    </AppShell>
  );
}
