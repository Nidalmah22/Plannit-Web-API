import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAppData } from "../../context/AppDataContext";
import { useLanguage } from "../../context/LanguageContext";
import AdminLayout from "../../components/admin/AdminLayout";
import { ApproveDialog, RejectDialog } from "../../components/admin/ReviewDialogs";
import ListingDetails from "../../components/provider/ListingDetails";
import { BackIcon, CheckIcon, RefreshIcon, XIcon } from "../../components/Icons";
import { adminApi } from "../../services/adminApi";
import { adminText, getAdminError } from "../../i18n/adminMessages";
import { categoryName, listingTitle } from "../../i18n/providerMessages";
import { STATUS_BADGE } from "./AdminListingsPage";
import ConfirmDialog from "../../components/events/ConfirmDialog";
import { getManageError, manageText } from "../../i18n/adminManageMessages";
import { blockerLabel, businessText } from "../../i18n/adminBusinessMessages";

const cardClass =
  "bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 shadow-sm";
const headingClass = "text-xs font-extrabold uppercase tracking-wider text-[#8c3ddd] dark:text-fuchsia-300 mb-3";

function formatDateTime(iso, language) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function InfoRow({ label, children }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-2 border-b last:border-b-0 border-gray-100 dark:border-purple-500/15">
      <dt className="text-xs text-gray-500 dark:text-purple-300/70">{label}</dt>
      <dd dir="auto" className="text-xs font-bold text-gray-900 dark:text-white text-end">
        {children}
      </dd>
    </div>
  );
}

// /admin/listings/:listingId — review one listing (real data from GET /api/admin/listings/:id)
export default function AdminListingDetailPage() {
  const { listingId } = useParams();
  const { language } = useLanguage();
  const text = adminText(language);
  const { pushToast } = useAppData();

  const [listing, setListing] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | notFound | error
  // Errors are kept as ApiErrors and translated when rendered (so they follow language switches)
  const [loadError, setLoadError] = useState(null);
  const [banner, setBanner] = useState(null); // failed decision (already reviewed, changed, ...)

  const [dialog, setDialog] = useState(null); // null | "approve" | "reject"
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null); // ApiError of the last failed decision
  // Pause / resume (APPROVED listings): the value to set, or null when the dialog is closed
  const [availabilityTarget, setAvailabilityTarget] = useState(null);
  const [availabilityError, setAvailabilityError] = useState(null);
  const manage = manageText(language);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setState("loading");
      try {
        const data = await adminApi.getListing(listingId);
        if (!mounted.current) return;
        setListing(data.listing);
        setState("ready");
      } catch (err) {
        if (!mounted.current) return;
        const { kind } = getAdminError(err, language);
        if (kind === "notFound" || err?.code === "VALIDATION_ERROR") {
          setState("notFound");
        } else if (!silent) {
          setLoadError(err);
          setState("error");
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [listingId]
  );

  useEffect(() => {
    setBanner(null);
    load();
  }, [load]);

  const closeDialog = useCallback(() => {
    if (busy) return;
    setDialog(null);
    setActionError(null);
  }, [busy]);

  const openDialog = (kind) => {
    setBanner(null);
    setActionError(null);
    setDialog(kind);
  };

  const decide = async (kind, reason) => {
    if (busy) return;
    setBusy(true);
    setActionError(null);
    // The version on screen: the backend refuses the decision if the listing changed since
    const reviewedVersion = listing.updatedAt;
    try {
      const data =
        kind === "approve"
          ? await adminApi.approveListing(listing.id, reviewedVersion)
          : await adminApi.rejectListing(listing.id, reason, reviewedVersion);
      if (!mounted.current) return;
      setListing(data.listing);
      setDialog(null);
      pushToast(kind === "approve" ? text.approvedToast : text.rejectedToast, "success");
    } catch (err) {
      if (!mounted.current) return;
      const error = getAdminError(err, language);
      if (["notPending", "changed", "incomplete", "notFound"].includes(error.kind)) {
        // The listing is not what the admin was looking at any more: show it as it is now
        // (for a stale version this loads the provider's latest changes for a fresh review)
        setDialog(null);
        setBanner(err);
        if (error.kind === "notFound") setState("notFound");
        else await load({ silent: true });
      } else {
        // Stay in the dialog (e.g. invalid reason, network error) so nothing typed is lost
        setActionError(err);
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const changeAvailability = async () => {
    if (busy || availabilityTarget === null) return;
    setBusy(true);
    setAvailabilityError(null);
    try {
      // Carries the version on screen, like review decisions
      const data = await adminApi.setListingAvailability(listing.id, availabilityTarget, listing.updatedAt);
      if (!mounted.current) return;
      setListing(data.listing);
      setAvailabilityTarget(null);
      pushToast(data.listing.isAvailable ? manage.resumedToast : manage.pausedToast, "success");
    } catch (err) {
      if (!mounted.current) return;
      const { kind } = getManageError(err, language);
      if (["changed", "notApproved", "notFound"].includes(kind)) {
        setAvailabilityTarget(null);
        setBanner(null);
        setAvailabilityError(err);
        if (kind === "notFound") setState("notFound");
        else await load({ silent: true });
      } else {
        setAvailabilityError(err); // stay in the dialog (e.g. network error)
      }
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const backLink = (
    <Link
      to="/admin/listings"
      className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-500 dark:text-purple-200/80 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 mb-4"
    >
      <BackIcon className="w-4 h-4 rtl:rotate-180" />
      {text.backToQueue}
    </Link>
  );

  const title = listing ? listingTitle(listing, language) : text.loading;
  const isPending = listing?.status === "PENDING";
  const missing = listing?.completeness?.missing || [];

  return (
    <AdminLayout title={state === "ready" ? title : text.queueTitle}>
      {backLink}

      {state === "loading" && (
        <div role="status" aria-label={text.loading} className="space-y-4">
          <div className={`${cardClass} h-40 animate-pulse`} />
          <div className={`${cardClass} h-72 animate-pulse`} />
        </div>
      )}

      {state === "notFound" && (
        <div className={`${cardClass} p-8 text-center space-y-2`}>
          <h2 className="font-extrabold text-gray-900 dark:text-white">{text.errNotFound}</h2>
          {banner && <p className="text-xs text-gray-500 dark:text-purple-200/75">{getAdminError(banner, language).message}</p>}
        </div>
      )}

      {state === "error" && (
        <div className={`${cardClass} p-6 text-center space-y-3`}>
          <p role="alert" className="text-sm font-semibold text-red-500 dark:text-rose-400">
            {loadError ? getAdminError(loadError, language).message : text.loadError}
          </p>
          <button
            type="button"
            onClick={() => load()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold"
          >
            <RefreshIcon className="w-4 h-4" />
            {text.retry}
          </button>
        </div>
      )}

      {state === "ready" && listing && (
        <div className="space-y-5">
          {banner && (
            <p role="alert" className="text-xs font-semibold rounded-xl px-3.5 py-2.5 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
              {getAdminError(banner, language).message}
            </p>
          )}

          {availabilityError && availabilityTarget === null && (
            <p role="alert" className="text-xs font-semibold rounded-xl px-3.5 py-2.5 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
              {getManageError(availabilityError, language).message}
            </p>
          )}

          {/* Review panel */}
          <section className={`${cardClass} p-5`} aria-labelledby="review-heading">
            <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`text-xs font-bold px-3 py-1 rounded-full ${STATUS_BADGE[listing.status]}`}>
                    {text.status[listing.status]}
                  </span>
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full ${
                      listing.isAvailable
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-purple-200"
                    }`}
                  >
                    {listing.isAvailable ? text.available : text.paused}
                  </span>
                  <span className="text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300">
                    {categoryName(listing.category, language)}
                  </span>
                </div>
                <h2 id="review-heading" dir="auto" className="text-lg sm:text-xl font-extrabold text-gray-900 dark:text-white">
                  {title}
                </h2>
              </div>

              {isPending && (
                <div className="flex gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openDialog("reject")}
                    className="flex-1 lg:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-bold transition"
                  >
                    <XIcon className="w-4 h-4" />
                    {text.reject}
                  </button>
                  <button
                    type="button"
                    onClick={() => openDialog("approve")}
                    disabled={missing.length > 0}
                    title={missing.length > 0 ? text.errIncomplete : undefined}
                    className="flex-1 lg:flex-none inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CheckIcon className="w-4 h-4" />
                    {text.approve}
                  </button>
                </div>
              )}
            </div>

            {isPending && missing.length > 0 && (
              <div className="mt-4 rounded-xl px-3.5 py-3 bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200 text-xs">
                <p className="font-bold">{text.missingHeading}</p>
                <p className="mt-0.5">{missing.map((f) => blockerLabel(f, language)).join(language === "ar" ? "، " : ", ")}</p>
                <p className="mt-1 opacity-90">{text.missingNote}</p>
              </div>
            )}
            {!isPending && (
              <p className="mt-4 text-xs text-gray-500 dark:text-purple-300/70">{text.notPendingNote(text.status[listing.status])}</p>
            )}
            {listing.status === "APPROVED" && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setAvailabilityError(null);
                    setAvailabilityTarget(!listing.isAvailable);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                    listing.isAvailable
                      ? "border border-gray-200 dark:border-purple-500/30 text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-white/5"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white"
                  }`}
                >
                  {listing.isAvailable ? manage.pause : manage.resume}
                </button>
                <p className="text-[11px] text-gray-500 dark:text-purple-300/70">{manage.pauseNote}</p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 mt-5">
              <div>
                <h3 className={headingClass}>{text.providerHeading}</h3>
                <dl>
                  <InfoRow label={text.businessName}>{listing.provider?.businessName || "—"}</InfoRow>
                  {listing.provider?.managementType === "ADMIN_MANAGED" ? (
                    <InfoRow label={text.accountName}>
                      <Link
                        to={`/admin/businesses/${encodeURIComponent(listing.provider.profileId)}`}
                        data-testid="managed-business-link"
                        className="text-[#8c3ddd] dark:text-fuchsia-300 hover:underline"
                      >
                        {businessText(language).managedBadge}
                      </Link>
                    </InfoRow>
                  ) : (
                    <InfoRow label={text.accountName}>{listing.provider?.accountName || "—"}</InfoRow>
                  )}
                  <InfoRow label={text.createdAt}>{formatDateTime(listing.createdAt, language)}</InfoRow>
                  <InfoRow label={text.submittedAt}>{formatDateTime(listing.updatedAt, language)}</InfoRow>
                </dl>
              </div>
              <div>
                <h3 className={headingClass}>{text.reviewHeading}</h3>
                <dl>
                  <InfoRow label={text.reviewedAt}>
                    {listing.reviewedAt ? formatDateTime(listing.reviewedAt, language) : text.notReviewed}
                  </InfoRow>
                  {listing.reviewedBy && <InfoRow label={text.reviewedBy}>{listing.reviewedBy.name}</InfoRow>}
                </dl>
                {listing.rejectionReason && (
                  <div className="mt-3 rounded-xl px-3.5 py-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/20">
                    <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                      {listing.status === "REJECTED" ? text.rejectionReason : text.previousRejection}
                    </p>
                    <p dir="auto" className="text-xs text-gray-800 dark:text-purple-100 mt-1 whitespace-pre-line">
                      {listing.rejectionReason}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Both languages side by side (customers only see one) */}
          <section className={`${cardClass} p-5`}>
            <h3 className={headingClass}>{text.bothLanguages}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                ["en", "ltr", text.english, listing.titleEn, listing.descriptionEn, listing.locationEn],
                ["ar", "rtl", text.arabic, listing.titleAr, listing.descriptionAr, listing.locationAr],
              ].map(([lang, dir, label, t, description, street]) => (
                <div key={lang} lang={lang} dir={dir} className="space-y-1.5">
                  <p className="text-[11px] font-bold text-gray-400 dark:text-purple-300/60" dir="auto">
                    {label}
                  </p>
                  <p className="text-sm font-extrabold text-gray-900 dark:text-white">{t || "—"}</p>
                  <p className="text-xs leading-relaxed text-gray-700 dark:text-purple-100/90 whitespace-pre-line">{description || "—"}</p>
                  {street && <p className="text-xs text-gray-500 dark:text-purple-200/70">{street}</p>}
                </div>
              ))}
            </div>
          </section>

          {/* Customer view: images, price, location, contact */}
          <section>
            <h3 className={`${headingClass} px-1`}>{text.customerView}</h3>
            <ListingDetails listing={{ ...listing, providerName: listing.provider?.businessName }} language={language} />
          </section>
        </div>
      )}

      <ApproveDialog
        open={dialog === "approve"}
        listingTitle={title}
        language={language}
        busy={busy}
        error={actionError ? getAdminError(actionError, language).message : ""}
        onConfirm={() => decide("approve")}
        onCancel={closeDialog}
      />
      <ConfirmDialog
        open={availabilityTarget !== null}
        title={availabilityTarget ? manage.resumeTitle : manage.pauseTitle}
        description={availabilityTarget ? manage.resumeBody : manage.pauseBody}
        confirmLabel={availabilityTarget ? manage.resume : manage.pause}
        cancelLabel={manage.cancel}
        busyLabel={availabilityTarget ? manage.resuming : manage.pausing}
        isBusy={busy}
        error={availabilityTarget !== null && availabilityError ? getManageError(availabilityError, language).message : ""}
        onConfirm={changeAvailability}
        onCancel={() => {
          if (busy) return;
          setAvailabilityTarget(null);
          setAvailabilityError(null);
        }}
      />
      <RejectDialog
        open={dialog === "reject"}
        language={language}
        busy={busy}
        serverError={actionError ? getAdminError(actionError, language) : null}
        onConfirm={(reason) => decide("reject", reason)}
        onCancel={closeDialog}
      />
    </AdminLayout>
  );
}
