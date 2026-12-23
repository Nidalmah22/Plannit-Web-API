import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import { OrbitalDecor } from "../components/CosmicBackdrop";
import ConfirmDialog from "../components/events/ConfirmDialog";
import ListingFormModal from "../components/provider/ListingFormModal";
import ListingDetails from "../components/provider/ListingDetails";
import ProviderProfileModal from "../components/provider/ProviderProfileModal";
import ProviderBookingsPanel from "../components/provider/ProviderBookingsPanel";
import {
  BriefcaseIcon,
  EyeIcon,
  ImageIcon,
  PhoneIcon,
  PinIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
  UsersIcon,
  XIcon,
} from "../components/Icons";
import { providerApi } from "../services/providerApi";
import { providerBookingsApi } from "../services/bookingsApi";
import { categoriesApi } from "../services/categoriesApi";
import {
  categoryName,
  getProviderError,
  listingLocation,
  listingPrice,
  listingTitle,
  missingFieldLabel,
  providerText,
} from "../i18n/providerMessages";
import { handleImgError } from "../utils/images";

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 shadow-sm";

const STATUS_BADGE = {
  DRAFT: "bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-purple-100",
  PENDING: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  APPROVED: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
  REJECTED: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

const EMPTY_SUMMARY = { total: 0, DRAFT: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 };

// The provider's own view of a listing as customers will see it after approval
function ListingPreviewModal({ listing, language, onClose }) {
  const text = providerText(language);
  useEffect(() => {
    if (!listing) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [listing, onClose]);
  if (!listing) return null;
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="listing-preview-title"
        className="w-full sm:max-w-5xl bg-gray-50 dark:bg-[#0f0824] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl max-h-[94dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-3 bg-white/95 dark:bg-[#150c2e]/95 backdrop-blur border-b border-gray-100 dark:border-purple-500/20">
          <div className="min-w-0">
            <h3 id="listing-preview-title" className="text-sm font-extrabold text-gray-900 dark:text-white">
              {text.previewTitle}
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-purple-300/70">{text.previewNote}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 shrink-0"
            aria-label={text.close}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4 sm:p-6">
          <ListingDetails listing={listing} language={language} />
        </div>
      </div>
    </div>
  );
}

export default function ProviderDashboard() {
  const { language, t } = useLanguage();
  const text = providerText(language);
  const { pushToast } = useAppData();

  const location = useLocation();
  // "?tab=requests" (e.g. from a booking notification) opens the Requests tab
  const tabFromUrl = new URLSearchParams(location.search).get("tab") === "requests" ? "requests" : null;
  const [tab, setTab] = useState(tabFromUrl || "services"); // "services" | "requests"
  useEffect(() => {
    if (tabFromUrl) setTab(tabFromUrl);
    // location.key: also when the same link is opened again while on this page
  }, [tabFromUrl, location.key]);
  // Per-status counts of real booking requests (GET /api/provider/bookings), for the tab label
  const [bookingCounts, setBookingCounts] = useState(null);

  // Business profile
  const [profile, setProfile] = useState(null);
  const [profileStatus, setProfileStatus] = useState("loading"); // loading | ready | error
  const [profileError, setProfileError] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);

  // Own listings
  const [listings, setListings] = useState([]);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [listStatus, setListStatus] = useState("loading"); // loading | ready | error
  const [listError, setListError] = useState("");
  const [busyIds, setBusyIds] = useState(() => new Set());

  // Categories (database)
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");

  // Form + delete dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [previewing, setPreviewing] = useState(null);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const loadProfile = useCallback(async () => {
    setProfileStatus("loading");
    try {
      const data = await providerApi.getProfile();
      if (!mounted.current) return;
      setProfile(data.profile);
      setProfileStatus("ready");
    } catch (err) {
      if (!mounted.current) return;
      setProfileError(getProviderError(err, language).message);
      setProfileStatus("error");
    }
  }, [language]);

  // silent: refresh without showing the loading skeleton (after a change)
  const loadListings = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setListStatus("loading");
      try {
        const data = await providerApi.listListings();
        if (!mounted.current) return;
        setListings(data.listings);
        setSummary({ ...EMPTY_SUMMARY, ...data.summary });
        setListStatus("ready");
      } catch (err) {
        if (!mounted.current) return;
        if (!silent) {
          setListError(getProviderError(err, language).message);
          setListStatus("error");
        }
      }
    },
    [language]
  );

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError("");
    try {
      const data = await categoriesApi.list();
      if (!mounted.current) return;
      setCategories(data.categories);
    } catch (err) {
      if (!mounted.current) return;
      setCategoriesError(providerText(language).categoriesError);
    } finally {
      if (mounted.current) setCategoriesLoading(false);
    }
  }, [language]);

  // Load once on open (language changes only re-render the texts)
  useEffect(() => {
    loadProfile();
    loadListings();
    loadCategories();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setBusy = (id, on) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const reportError = (err) => {
    const { message } = getProviderError(err, language);
    pushToast(message, "error");
    if (err?.code === "NOT_FOUND") loadListings({ silent: true });
  };

  // ---- Actions ----

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
    if (categories.length === 0 && !categoriesLoading) loadCategories();
  };

  const openEdit = (listing) => {
    setEditing(listing);
    setFormOpen(true);
    if (categories.length === 0 && !categoriesLoading) loadCategories();
  };

  const closeForm = useCallback(() => {
    setFormOpen(false);
    setEditing(null);
  }, []);

  const handleSaved = (listing, { submitted, submitFailed, backToReview }) => {
    const wasEdit = Boolean(editing);
    closeForm();
    if (submitFailed) pushToast(text.submitAfterSaveFailed, "error");
    else if (submitted) pushToast(text.submitted, "success");
    else if (backToReview) pushToast(text.savedBackToReview, "info");
    else pushToast(wasEdit ? text.saved : text.draftSaved, "success");
    loadListings({ silent: true });
  };

  const handleSubmitForReview = async (listing) => {
    if (busyIds.has(listing.id)) return;
    setBusy(listing.id, true);
    try {
      await providerApi.submitListing(listing.id);
      pushToast(text.submitted, "success");
      await loadListings({ silent: true });
    } catch (err) {
      reportError(err);
      // Missing required fields: open the form so the provider can complete them
      if (err?.code === "VALIDATION_ERROR") openEdit(listing);
    } finally {
      if (mounted.current) setBusy(listing.id, false);
    }
  };

  const handleToggleAvailability = async (listing) => {
    if (busyIds.has(listing.id)) return;
    setBusy(listing.id, true);
    try {
      await providerApi.updateListing(listing.id, { isAvailable: !listing.isAvailable });
      pushToast(listing.isAvailable ? text.pausedToast : text.activatedToast, "success");
      await loadListings({ silent: true });
    } catch (err) {
      reportError(err);
    } finally {
      if (mounted.current) setBusy(listing.id, false);
    }
  };

  const closePreview = useCallback(() => setPreviewing(null), []);

  const closeDelete = useCallback(() => {
    setDeleteTarget(null);
    setDeleteError("");
  }, []);

  const confirmDelete = async () => {
    if (!deleteTarget || deleteBusy) return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      await providerApi.deleteListing(deleteTarget.id);
      pushToast(text.deleted, "success");
      closeDelete();
      await loadListings({ silent: true });
    } catch (err) {
      if (err?.code === "NOT_FOUND") {
        closeDelete();
        reportError(err);
      } else {
        setDeleteError(getProviderError(err, language).message);
      }
    } finally {
      if (mounted.current) setDeleteBusy(false);
    }
  };

  // Pending booking requests count for the tab label (the panel keeps it up to date)
  useEffect(() => {
    let active = true;
    providerBookingsApi
      .list({ limit: 1 })
      .then(({ meta }) => active && meta?.counts && setBookingCounts(meta.counts))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <AppShell title={t.providerTitle} subtitle={t.providerWelcome}>
      {/* Studio Overview Banner */}
      <section className="relative rounded-3xl overflow-hidden cosmic-banner-gradient p-6 sm:p-7 text-white shadow-cosmic-lg border border-white/15 mb-6">
        <div className="pointer-events-none absolute inset-0 starfield-layer opacity-60" aria-hidden="true" />
        <OrbitalDecor className="w-72 text-fuchsia-200/60 absolute -top-10 -end-10" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-extrabold">{t.providerTitle}</h2>
            <p className="text-xs sm:text-sm text-purple-100/90 mt-1">
              {profile?.businessName ? (
                <span dir="auto" className="font-bold">
                  {profile.businessName}
                </span>
              ) : (
                t.providerWelcome
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 bg-white text-[#5b21e6] font-extrabold text-xs sm:text-sm px-5 py-3 rounded-full shadow-lg hover:bg-purple-50 transition shrink-0"
          >
            <PlusIcon className="w-4 h-4" />
            {t.addServiceBtn}
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-white/15">
          {[
            { value: summary.total, label: text.statTotal },
            { value: summary.PENDING, label: text.statPending },
            { value: summary.APPROVED, label: text.statApproved },
          ].map((stat) => (
            <div key={stat.label} className="bg-white/10 backdrop-blur-md rounded-2xl p-3 text-center">
              <p className="text-xl font-extrabold">{listStatus === "ready" ? stat.value : "–"}</p>
              <p className="text-[11px] text-purple-100/85 font-semibold">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Business profile */}
      <section className={`${cardClass} p-5 mb-6`} aria-labelledby="provider-profile-heading">
        {profileStatus === "loading" ? (
          <div role="status" aria-label={text.loading} className="space-y-2">
            <div className="h-4 w-40 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
            <div className="h-3 w-64 rounded bg-gray-100 dark:bg-white/10 animate-pulse" />
          </div>
        ) : profileStatus === "error" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p role="alert" className="text-xs font-semibold text-red-500 dark:text-rose-400">
              {profileError || text.profileLoadError}
            </p>
            <button type="button" onClick={loadProfile} className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline">
              {text.retry}
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-11 h-11 bg-fuchsia-50 dark:bg-fuchsia-500/20 rounded-2xl flex items-center justify-center text-fuchsia-600 dark:text-fuchsia-300 shrink-0">
                <BriefcaseIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p id="provider-profile-heading" className="text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-purple-300/60">
                  {text.profileHeading}
                </p>
                <h3 dir="auto" className="font-extrabold text-base text-gray-900 dark:text-white truncate">
                  {profile.businessName}
                </h3>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-gray-500 dark:text-purple-200/75">
                  {profile.city && (
                    <span className="inline-flex items-center gap-1" dir="auto">
                      <PinIcon className="w-3.5 h-3.5" />
                      {profile.address ? `${profile.address}, ${profile.city}` : profile.city}
                    </span>
                  )}
                  {profile.phone && (
                    <span className="inline-flex items-center gap-1">
                      <PhoneIcon className="w-3.5 h-3.5" />
                      <span dir="ltr">{profile.phone}</span>
                    </span>
                  )}
                </div>
                <p dir="auto" className="text-xs text-gray-500 dark:text-purple-200/75 mt-2 line-clamp-2">
                  {profile.description || (!profile.city && !profile.phone ? text.noProfileDetails : "")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="shrink-0 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold hover:bg-purple-100 dark:hover:bg-purple-500/25 transition"
            >
              {text.editProfile}
            </button>
          </div>
        )}
      </section>

      {/* Tabs */}
      <div className="flex gap-2 mb-6" role="tablist">
        {[
          { id: "services", label: `${text.listingsTab} (${listStatus === "ready" ? summary.total : "…"})` },
          { id: "requests", label: `${t.requestsTab} (${bookingCounts ? bookingCounts.PENDING : "…"})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition ${
              tab === item.id
                ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Services (own listings from the database) */}
      {tab === "services" ? (
        listStatus === "loading" ? (
          <div role="status" aria-label={text.loading} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[0, 1, 2].map((i) => (
              <div key={i} className={`${cardClass} h-72 animate-pulse`} />
            ))}
          </div>
        ) : listStatus === "error" ? (
          <div className={`${cardClass} p-6 text-center space-y-3`}>
            <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400">
              {listError || text.loadError}
            </p>
            <button
              type="button"
              onClick={() => loadListings()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
            >
              <RefreshIcon className="w-4 h-4" />
              {text.retry}
            </button>
          </div>
        ) : listings.length === 0 ? (
          <div className={`${cardClass} p-8 text-center space-y-3`}>
            <div className="w-12 h-12 mx-auto bg-purple-50 dark:bg-purple-500/15 rounded-2xl flex items-center justify-center text-[#8c3ddd] dark:text-fuchsia-300">
              <BriefcaseIcon className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-gray-900 dark:text-white">{text.emptyTitle}</h3>
            <p className="text-xs text-gray-500 dark:text-purple-200/75 max-w-sm mx-auto">{text.emptyBody}</p>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
            >
              <PlusIcon className="w-4 h-4" />
              {t.addServiceBtn}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((listing) => {
              const busy = busyIds.has(listing.id);
              const cover = listing.images[0]?.url;
              const canSubmit = listing.status === "DRAFT" || listing.status === "REJECTED";
              const missing = listing.completeness?.missing || [];
              const ready = missing.length === 0;
              const title = listingTitle(listing, language);
              return (
                <article key={listing.id} className={`${cardClass} overflow-hidden flex flex-col`} aria-busy={busy}>
                  <div className="h-36 relative bg-gradient-to-br from-[#190a40] via-[#5b21e6] to-[#a21caf]">
                    {cover ? (
                      <img
                        src={cover}
                        alt={title}
                        onError={handleImgError}
                        className={`w-full h-full object-cover ${!listing.isAvailable ? "opacity-50 grayscale" : ""}`}
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/60">
                        <ImageIcon className="w-8 h-8" />
                      </div>
                    )}
                    <span className={`absolute top-3 start-3 text-[11px] font-bold px-2.5 py-1 rounded-full ${STATUS_BADGE[listing.status]}`}>
                      {text.status[listing.status]}
                    </span>
                    <span
                      className={`absolute top-3 end-3 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                        listing.isAvailable ? "bg-emerald-500 text-white" : "bg-gray-700 text-gray-200"
                      }`}
                    >
                      {listing.isAvailable ? text.available : text.paused}
                    </span>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-bold text-[#8c3ddd] dark:text-fuchsia-300">
                        {categoryName(listing.category, language)}
                      </p>
                      <h3 dir="auto" className="font-extrabold text-sm text-gray-900 dark:text-white mt-0.5">
                        {title}
                      </h3>
                      <p dir="auto" className="text-xs text-gray-500 dark:text-purple-200/70 flex items-center gap-1 mt-1">
                        <PinIcon className="w-3.5 h-3.5 shrink-0" />
                        {listingLocation(listing, language)}
                      </p>
                      <p className="text-xs font-extrabold text-[#8c3ddd] dark:text-fuchsia-300 mt-2">
                        {listingPrice(listing, language)}
                      </p>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-500 dark:text-purple-300/70 mt-1">
                        {listing.capacity != null && (
                          <span className="inline-flex items-center gap-1">
                            <UsersIcon className="w-3.5 h-3.5" />
                            {text.upToGuests(listing.capacity)}
                          </span>
                        )}
                        {listing.images.length > 0 && <span>{text.imageCount(listing.images.length)}</span>}
                      </div>
                      <p className="text-[11px] text-gray-400 dark:text-purple-300/60 mt-2">
                        {text.statusHint[listing.status]}
                      </p>
                      {listing.status === "REJECTED" && listing.rejectionReason && (
                        <div
                          role="note"
                          className="mt-2 rounded-xl px-3 py-2.5 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/25"
                        >
                          <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">{text.rejectionReasonLabel}</p>
                          <p dir="auto" className="text-xs text-gray-800 dark:text-purple-100 mt-0.5 whitespace-pre-line break-words">
                            {listing.rejectionReason}
                          </p>
                        </div>
                      )}
                      {canSubmit && (
                        <div
                          className={`mt-2 rounded-xl px-3 py-2 text-[11px] font-semibold ${
                            ready
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200"
                          }`}
                        >
                          {ready ? (
                            text.readyForReview
                          ) : (
                            <>
                              <span className="font-bold">{text.incomplete}</span> · {text.missingCount(missing.length)}
                              <span className="block font-normal opacity-90 mt-0.5">
                                {missing.map((field) => missingFieldLabel(field, language)).join(language === "ar" ? "، " : ", ")}
                              </span>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 pt-3 border-t border-gray-100 dark:border-purple-500/15">
                      {canSubmit && (
                        <button
                          type="button"
                          onClick={() => (ready ? handleSubmitForReview(listing) : openEdit(listing))}
                          disabled={busy}
                          className="w-full py-2 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic disabled:opacity-60"
                        >
                          {busy
                            ? text.submitting
                            : !ready
                            ? text.completeIt
                            : listing.status === "REJECTED"
                            ? text.resubmit
                            : text.submit}
                        </button>
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(listing)}
                          disabled={busy}
                          className="flex-1 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold hover:bg-purple-100 dark:hover:bg-purple-500/25 transition disabled:opacity-60"
                        >
                          {text.edit}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewing(listing)}
                          disabled={busy}
                          className="p-2 rounded-xl border border-gray-200 dark:border-purple-500/30 text-gray-600 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 transition disabled:opacity-60"
                          aria-label={`${text.preview}: ${title}`}
                          title={text.preview}
                        >
                          <EyeIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleAvailability(listing)}
                          disabled={busy}
                          className="flex-1 py-2 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 transition disabled:opacity-60"
                        >
                          {listing.isAvailable ? text.pause : text.activate}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(listing)}
                          disabled={busy}
                          className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 transition disabled:opacity-60"
                          aria-label={`${text.delete}: ${title}`}
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        /* Client Requests Tab: real booking requests for this provider's listings */
        <ProviderBookingsPanel language={language} onCountsChange={setBookingCounts} />
      )}

      <ListingFormModal
        open={formOpen}
        listing={editing}
        categories={categories}
        categoriesLoading={categoriesLoading}
        categoriesError={categoriesError}
        onClose={closeForm}
        onSaved={handleSaved}
      />

      <ListingPreviewModal
        listing={previewing}
        language={language}
        onClose={closePreview}
      />

      <ProviderProfileModal
        open={profileOpen}
        profile={profile}
        onClose={() => setProfileOpen(false)}
        onSaved={(saved) => {
          setProfile(saved);
          setProfileOpen(false);
          pushToast(text.profileSaved, "success");
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={text.deleteTitle}
        description={deleteTarget ? text.deleteBody(listingTitle(deleteTarget, language)) : ""}
        confirmLabel={text.delete}
        cancelLabel={text.cancel}
        busyLabel={text.deleting}
        isBusy={deleteBusy}
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
      />
    </AppShell>
  );
}
