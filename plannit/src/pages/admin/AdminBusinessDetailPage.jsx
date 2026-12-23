import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useLanguage } from "../../context/LanguageContext";
import { useAppData } from "../../context/AppDataContext";
import AdminLayout from "../../components/admin/AdminLayout";
import { AdminAsync, BackLink, Badge, InfoRow, RefreshButton, cardClass, headingClass, useAdminLoad } from "../../components/admin/AdminUi";
import { ConsentDialog, EditBusinessDialog, EditListingDialog, TransferDialog } from "../../components/admin/BusinessForms";
import { adminApi } from "../../services/adminApi";
import { categoriesApi } from "../../services/categoriesApi";
import { categoryName, listingAddress, listingPrice, listingTitle } from "../../i18n/providerMessages";
import { blockerLabel, businessText, getBusinessError } from "../../i18n/adminBusinessMessages";
import { STATUS_BADGE } from "./AdminListingsPage";

function formatDateTime(iso, language) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

const buttonClass =
  "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold disabled:opacity-50";
const primaryClass =
  "inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic disabled:opacity-50";

// /admin/businesses/:businessId — one admin-managed business: details, the owner's
// permission, review flags, its listing, history and the transfer to the owner.
export default function AdminBusinessDetailPage() {
  const { businessId } = useParams();
  const { language } = useLanguage();
  const text = businessText(language);
  const { pushToast } = useAppData();
  const [dialog, setDialog] = useState(null); // null | "business" | "consent" | "transfer" | { listing }
  const [categories, setCategories] = useState([]);
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useAdminLoad(() => adminApi.getBusiness(businessId), [businessId]);
  useEffect(() => {
    let active = true;
    categoriesApi
      .list()
      .then((data) => active && setCategories(data.categories || []))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Runs a change; on success shows the new state, on a version conflict reloads silently
  const change = (toast) => async (request) => {
    try {
      const { business } = await request();
      load.setData({ business });
      setDialog(null);
      pushToast(toast, "success");
    } catch (err) {
      if (getBusinessError(err, language).kind === "stale") load.reload({ silent: true });
      throw err;
    }
  };

  const submitListing = async (business, listing) => {
    setSubmitting(true);
    setSubmitError("");
    try {
      await change(text.toastSubmitted)(() => adminApi.submitBusinessListing(business.id, listing.id, listing.updatedAt));
    } catch (err) {
      setSubmitError(getBusinessError(err, language).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AdminLayout
      title={load.data ? load.data.business.businessName : text.title}
      subtitle={text.managedBadge}
      actions={<RefreshButton onClick={() => load.reload()} busy={load.state === "loading"} language={language} />}
    >
      <BackLink to="/admin/businesses" label={text.back} />
      <AdminAsync load={load} language={language} rows={4} height="h-32">
        {({ business }) => {
          const readOnly = business.isClaimed;
          return (
            <div className="space-y-5">
              {/* Status */}
              <div className="flex flex-wrap gap-2" data-testid="business-badges">
                <Badge className="bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">{text.managedBadge}</Badge>
                {readOnly && <Badge className="bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300">{text.claimedBadge}</Badge>}
              </div>
              {readOnly && (
                <p className={`${cardClass} p-4 text-xs font-semibold text-sky-700 dark:text-sky-300`}>
                  {text.claimedNote(business.claimedByName || "—", formatDateTime(business.claimedAt, language))}
                </p>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Business */}
                <section className={`${cardClass} p-5`} data-testid="business-details">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className={headingClass}>{text.detailsHeading}</h2>
                    {!readOnly && (
                      <button type="button" onClick={() => setDialog("business")} className={buttonClass} data-testid="business-edit">
                        {text.editBusiness}
                      </button>
                    )}
                  </div>
                  <dl>
                    <InfoRow label={text.businessName}>{business.businessName}</InfoRow>
                    <InfoRow label={text.city}>{text.cities[business.city] || business.city || "—"}</InfoRow>
                    <InfoRow label={text.phone}>
                      <span dir="ltr">{business.phone || "—"}</span>
                    </InfoRow>
                    <InfoRow label={text.address}>{business.address || "—"}</InfoRow>
                    {business.description && <InfoRow label={text.description}>{business.description}</InfoRow>}
                  </dl>
                  <h3 className={`${headingClass} mt-4`}>{text.sourceHeading}</h3>
                  <dl>
                    <InfoRow label={text.sourceName}>{business.sourceName || "—"}</InfoRow>
                    <InfoRow label={text.sourceUrl}>
                      {business.sourceUrl ? (
                        <a href={business.sourceUrl} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-[#8c3ddd] dark:text-fuchsia-300 hover:underline break-all">
                          {business.sourceUrl}
                        </a>
                      ) : (
                        "—"
                      )}
                    </InfoRow>
                  </dl>
                  <h3 className={`${headingClass} mt-4`}>{text.notesHeading}</h3>
                  <p dir="auto" className="text-xs text-gray-700 dark:text-purple-100 whitespace-pre-line">
                    {business.adminNotes || text.noNotes}
                  </p>
                </section>

                <div className="space-y-5">
                  {/* Consent */}
                  <section className={`${cardClass} p-5`} data-testid="business-consent">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className={headingClass}>{text.consentHeading}</h2>
                      {!readOnly && (
                        <button type="button" onClick={() => setDialog("consent")} className={buttonClass}>
                          {business.consentRecordedAt ? text.updateConsent : text.recordConsent}
                        </button>
                      )}
                    </div>
                    {business.consentRecordedAt ? (
                      <dl>
                        <InfoRow label={text.consentMethod}>{text.consentMethods[business.consentMethod]}</InfoRow>
                        <InfoRow label={text.consentDate}>
                          <span dir="ltr">{business.consentDate}</span>
                        </InfoRow>
                        {business.consentNote && <InfoRow label={text.consentNote}>{business.consentNote}</InfoRow>}
                        <InfoRow label={text.consentRecordedBy}>
                          {business.consentRecordedByName} · {formatDateTime(business.consentRecordedAt, language)}
                        </InfoRow>
                      </dl>
                    ) : (
                      <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">{text.consentMissing}</p>
                    )}
                  </section>

                  {/* Flags */}
                  <section className={`${cardClass} p-5`} data-testid="business-flags">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className={headingClass}>{text.flagsHeading}</h2>
                      {!readOnly && (
                        <button type="button" onClick={() => setDialog("business")} className={buttonClass}>
                          {text.editFlags}
                        </button>
                      )}
                    </div>
                    {business.adminFlags.length === 0 ? (
                      <p className="text-xs text-gray-500 dark:text-purple-300/70">{text.noFlags}</p>
                    ) : (
                      <ul className="space-y-1.5">
                        {business.adminFlags.map((flag) => (
                          <li key={flag} className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                            • {text.flags[flag] || flag}
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="text-[11px] text-gray-500 dark:text-purple-300/70 mt-2">{text.flagsNote}</p>
                  </section>
                </div>
              </div>

              {/* Listing(s) */}
              {business.listings.map((listing) => {
                const missing = listing.completeness?.missing || [];
                const canSubmit = !readOnly && (listing.status === "DRAFT" || listing.status === "REJECTED");
                return (
                  <section key={listing.id} className={`${cardClass} p-5`} data-testid="business-listing">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className={headingClass}>{text.listingHeading}</h2>
                        <p dir="auto" className="font-extrabold text-gray-900 dark:text-white">
                          {listingTitle(listing, language)}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-purple-200/70 mt-0.5">
                          {[categoryName(listing.category, language), listingAddress(listing, language), listingPrice(listing, language)]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          <Badge className={STATUS_BADGE[listing.status]}>{text.statuses[listing.status]}</Badge>
                          {listing.status === "APPROVED" && !listing.isAvailable && (
                            <Badge className="bg-gray-200 text-gray-700 dark:bg-white/10 dark:text-purple-100">{text.paused}</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {!readOnly && (
                          <button type="button" onClick={() => setDialog({ listing })} className={buttonClass} data-testid="listing-edit">
                            {text.editListing}
                          </button>
                        )}
                        {canSubmit && (
                          <button
                            type="button"
                            onClick={() => submitListing(business, listing)}
                            disabled={submitting || missing.length > 0}
                            className={primaryClass}
                            data-testid="listing-submit"
                          >
                            {text.submitListing}
                          </button>
                        )}
                        <Link to={`/admin/listings/${encodeURIComponent(listing.id)}`} className={buttonClass} data-testid="listing-review-link">
                          {text.openReview}
                        </Link>
                      </div>
                    </div>
                    <dl className="mt-3">
                      <InfoRow label={text.contactPhone}>
                        <span dir="ltr">{listing.contactPhone || "—"}</span>
                      </InfoRow>
                      <InfoRow label={text.website}>
                        {listing.websiteUrl ? (
                          <a href={listing.websiteUrl} target="_blank" rel="noopener noreferrer" dir="ltr" className="text-[#8c3ddd] dark:text-fuchsia-300 hover:underline break-all">
                            {listing.websiteUrl}
                          </a>
                        ) : (
                          "—"
                        )}
                      </InfoRow>
                    </dl>
                    {missing.length > 0 ? (
                      <div className="mt-3 rounded-xl px-3.5 py-3 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 text-xs" data-testid="listing-blockers">
                        <p className="font-bold">{text.blockersHeading}</p>
                        <p className="mt-0.5">{missing.map((f) => blockerLabel(f, language)).join(language === "ar" ? "، " : ", ")}</p>
                      </div>
                    ) : (
                      <p className="mt-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                        {listing.status === "APPROVED" ? text.publicNote : text.readyNote}
                      </p>
                    )}
                    {submitError && (
                      <p role="alert" className="mt-2 text-xs font-semibold text-red-500 dark:text-rose-400">
                        {submitError}
                      </p>
                    )}
                  </section>
                );
              })}

              {/* Transfer */}
              {!readOnly && (
                <section className={`${cardClass} p-5`}>
                  <h2 className={headingClass}>{text.transferHeading}</h2>
                  <p className="text-xs text-gray-600 dark:text-purple-200/80 mb-3 max-w-2xl">{text.transferIntro}</p>
                  <button type="button" onClick={() => setDialog("transfer")} className={buttonClass} data-testid="business-transfer">
                    {text.transfer}
                  </button>
                </section>
              )}

              {/* History */}
              <section className={`${cardClass} p-5`} data-testid="business-audit">
                <h2 className={headingClass}>{text.auditHeading}</h2>
                {business.auditLog.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-purple-300/70">{text.noAudit}</p>
                ) : (
                  <ul className="space-y-2">
                    {business.auditLog.map((entry) => (
                      <li key={entry.id} className="text-xs border-b last:border-0 border-gray-50 dark:border-purple-500/10 pb-2">
                        <p className="font-bold text-gray-900 dark:text-white">
                          {text.auditActions[entry.action] || entry.action}
                          <span className="font-normal text-gray-500 dark:text-purple-300/70"> · {entry.actorName} · {formatDateTime(entry.createdAt, language)}</span>
                        </p>
                        <p dir="auto" className="text-gray-600 dark:text-purple-200/80 mt-0.5">
                          {entry.reason}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {dialog === "business" && (
                <EditBusinessDialog
                  language={language}
                  business={business}
                  onClose={() => setDialog(null)}
                  onSave={(body) => change(text.toastSaved)(() => adminApi.updateBusiness(business.id, body))}
                />
              )}
              {dialog === "consent" && (
                <ConsentDialog
                  language={language}
                  business={business}
                  onClose={() => setDialog(null)}
                  onSave={(body) => change(text.toastConsent)(() => adminApi.recordBusinessConsent(business.id, body))}
                />
              )}
              {dialog === "transfer" && (
                <TransferDialog
                  language={language}
                  business={business}
                  onClose={() => setDialog(null)}
                  onSave={(body) => change(text.toastTransferred)(() => adminApi.transferBusiness(business.id, body))}
                />
              )}
              {dialog?.listing && (
                <EditListingDialog
                  language={language}
                  listing={dialog.listing}
                  categories={categories}
                  onClose={() => setDialog(null)}
                  onSave={(body) => change(text.toastSaved)(() => adminApi.updateBusinessListing(business.id, dialog.listing.id, body))}
                />
              )}
            </div>
          );
        }}
      </AdminAsync>
    </AdminLayout>
  );
}
