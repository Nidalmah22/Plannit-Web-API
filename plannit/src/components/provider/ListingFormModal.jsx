import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { providerApi } from "../../services/providerApi";
import {
  GOVERNORATES,
  LIMITS,
  LISTING_CURRENCIES,
  LISTING_FIELD_ORDER,
  PRICING_TYPES,
  categoryName,
  categoryRequirements,
  getProviderError,
  listingToForm,
  providerText,
  validateListingForm,
} from "../../i18n/providerMessages";
import {
  coordinatesFromMapUrl,
  googleMapsEmbedUrl,
  googleMapsOpenUrl,
  isValidLatitude,
  isValidLongitude,
} from "../../utils/listingLinks";
import { handleImgError } from "../../utils/images";
import { ImageIcon, PinIcon, PlusIcon, TrashIcon, XIcon } from "../Icons";

const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd] disabled:opacity-60";
const okBorder = "border-gray-200 dark:border-purple-500/25";
const errBorder = "border-red-400 dark:border-rose-400/70";
const hintClass = "text-[11px] text-gray-500 dark:text-purple-300/70 mt-1";
const errorTextClass = "text-[11px] text-red-500 dark:text-rose-400 font-semibold mt-1";
const linkButtonClass =
  "inline-flex items-center gap-1.5 text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300 hover:underline disabled:opacity-50 disabled:no-underline";

// ---- Small layout pieces (module level so inputs never remount while typing) ----

function Section({ title, description, children }) {
  return (
    <fieldset className="rounded-2xl border border-gray-100 dark:border-purple-500/20 p-4 sm:p-5 space-y-3.5">
      <legend className="px-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#8c3ddd] dark:text-fuchsia-300">
        {title}
      </legend>
      {description && <p className="text-[11px] text-gray-500 dark:text-purple-300/70 -mt-1">{description}</p>}
      {children}
    </fieldset>
  );
}

function Label({ htmlFor, children, required, optionalText }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
      {children}
      {required ? (
        <span className="text-rose-500 ms-0.5" aria-hidden="true">
          *
        </span>
      ) : (
        optionalText && <span className="text-[11px] text-gray-400 dark:text-purple-300/60 font-normal ms-1">{optionalText}</span>
      )}
    </label>
  );
}

function FieldError({ name, message }) {
  return message ? (
    <p id={`listing-${name}-error`} className={errorTextClass}>
      {message}
    </p>
  ) : null;
}

// Element to focus for a field with an error
const focusTargetId = (field) =>
  field === "contact" ? "listing-contactPhone" : field === "images" ? "listing-image-0" : field === "pricingType" ? "listing-pricingType-0" : `listing-${field}`;

/**
 * Create / edit a marketplace listing (Provider Studio).
 * Props:
 * - open: boolean
 * - listing: the listing to edit, or null to create one
 * - categories: active categories from GET /api/categories (with .requirements)
 * - categoriesLoading, categoriesError: state of that request
 * - onClose()
 * - onSaved(listing, { submitted, submitFailed, backToReview })
 *
 * Workflow: "Save as draft" accepts an incomplete listing (only a category and a name);
 * "Save & submit" and edits of listings already in review require every mandatory field.
 * The backend applies the same rules.
 */
export default function ListingFormModal({
  open,
  listing = null,
  categories = [],
  categoriesLoading = false,
  categoriesError = "",
  onClose,
  onSaved,
}) {
  const { language } = useLanguage();
  const text = providerText(language);
  const isEdit = Boolean(listing);
  const status = listing?.status || "DRAFT";
  const canSubmit = status === "DRAFT" || status === "REJECTED";
  // PENDING / APPROVED listings must stay complete, so saving them uses the review rules
  const saveMode = canSubmit ? "draft" : "review";

  const [form, setForm] = useState(() => listingToForm(listing));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busyAction, setBusyAction] = useState(null); // null | "save" | "submit"
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState("");
  const isBusy = busyAction !== null;

  const categoryIds = useMemo(() => categories.map((c) => c.id), [categories]);
  const selectedCategory = categories.find((c) => c.id === form.categoryId) || (listing?.category?.id === form.categoryId ? listing.category : null);
  const capacityRequired = categoryRequirements(selectedCategory).capacity;

  // Reset every time the modal opens
  useEffect(() => {
    if (open) {
      setForm(listingToForm(listing));
      setErrors({});
      setFormError("");
      setBusyAction(null);
      setLocating(false);
      setLocationNote("");
    }
  }, [open, listing]);

  // Close with Escape (unless saving)
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !isBusy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isBusy, onClose]);

  if (!open) return null;

  const clearError = (...fields) =>
    setErrors((e) => (fields.some((f) => e[f]) ? { ...e, ...Object.fromEntries(fields.map((f) => [f, undefined])) } : e));

  const setField = (field, value) => {
    setForm((f) => ({ ...f, [field]: value }));
    clearError(field, ...(["contactPhone", "whatsappPhone", "contactEmail"].includes(field) ? ["contact"] : []));
  };
  const onInput = (field) => (e) => setField(field, e.target.value);

  const setImage = (index, value) => {
    setForm((f) => ({ ...f, images: f.images.map((url, i) => (i === index ? value : url)) }));
    clearError("images");
  };
  const addImage = () =>
    setForm((f) => (f.images.length >= LIMITS.IMAGES_MAX ? f : { ...f, images: [...f.images, ""] }));
  const removeImage = (index) =>
    setForm((f) => {
      const images = f.images.filter((_, i) => i !== index);
      return { ...f, images: images.length ? images : [""] };
    });

  // ---- Location helpers ----

  const useLinkCoordinates = () => {
    const coords = coordinatesFromMapUrl(form.mapUrl);
    if (!coords) {
      setLocationNote(text.noCoordsInLink);
      return;
    }
    setLocationNote("");
    setForm((f) => ({ ...f, latitude: String(coords.latitude), longitude: String(coords.longitude) }));
    clearError("latitude", "longitude");
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setLocationNote(text.locationFailed);
      return;
    }
    setLocating(true);
    setLocationNote("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const round = (v) => String(Math.round(v * 1e6) / 1e6);
        setForm((f) => ({ ...f, latitude: round(position.coords.latitude), longitude: round(position.coords.longitude) }));
        clearError("latitude", "longitude");
        setLocating(false);
      },
      () => {
        setLocationNote(text.locationFailed);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  // ---- Errors ----

  const showErrors = (fieldMessages, message) => {
    setErrors(fieldMessages);
    setFormError(message);
    const first = LISTING_FIELD_ORDER.find((f) => fieldMessages[f]);
    if (first) {
      // Wait for the error styles to render, then bring the first problem into view
      requestAnimationFrame(() => {
        const el = document.getElementById(focusTargetId(first));
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    }
  };

  // ---- Save ----

  const save = async (submitAfter) => {
    if (isBusy) return;
    const mode = submitAfter ? "review" : saveMode;
    const { errors: found, payload } = validateListingForm(form, { categories, mode });
    if (!payload) {
      const fieldMessages = Object.fromEntries(Object.entries(found).map(([field, key]) => [field, text[key]]));
      const first = LISTING_FIELD_ORDER.find((f) => found[f]);
      const message =
        mode === "review" && Object.keys(found).length > 1
          ? canSubmit
            ? text.errReviewIncomplete
            : text.errStayComplete
          : fieldMessages[first];
      showErrors(fieldMessages, message);
      return;
    }

    setErrors({});
    setFormError("");
    setBusyAction(submitAfter ? "submit" : "save");

    let saved;
    try {
      const data = isEdit
        ? await providerApi.updateListing(listing.id, payload)
        : await providerApi.createListing(payload);
      saved = data.listing;
    } catch (err) {
      const { message, fields } = getProviderError(err, language);
      showErrors(fields, message);
      setBusyAction(null);
      return;
    }

    const backToReview = isEdit && status === "APPROVED" && saved.status === "PENDING";
    if (!submitAfter || !(saved.status === "DRAFT" || saved.status === "REJECTED")) {
      onSaved(saved, { submitted: false, submitFailed: false, backToReview });
      return;
    }

    try {
      const data = await providerApi.submitListing(saved.id);
      onSaved(data.listing, { submitted: true, submitFailed: false, backToReview: false });
    } catch {
      // The listing itself was saved: report the partial success to the dashboard
      onSaved(saved, { submitted: false, submitFailed: true, backToReview: false });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    save(false);
  };

  // Common props of an input bound to a form field
  const field = (name, extraClass = "") => ({
    id: `listing-${name}`,
    name,
    value: form[name],
    onChange: onInput(name),
    disabled: isBusy,
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `listing-${name}-error` : undefined,
    className: `${inputClass} ${errors[name] ? errBorder : okBorder} ${extraClass}`,
  });

  const editNote = isEdit
    ? status === "APPROVED"
      ? text.approvedEditNote
      : status === "PENDING"
      ? text.pendingEditNote
      : status === "REJECTED"
      ? text.rejectedEditNote
      : ""
    : "";

  const cityInList = GOVERNORATES.some((g) => g.value === form.city);
  // Map preview / test link only for coordinates that are actually valid
  const lat = form.latitude.trim() === "" ? NaN : Number(form.latitude);
  const lng = form.longitude.trim() === "" ? NaN : Number(form.longitude);
  const coords = isValidLatitude(lat) && isValidLongitude(lng) ? { latitude: lat, longitude: lng } : {};
  const previewEmbed = googleMapsEmbedUrl(coords, language);
  const mapsTestLink = googleMapsOpenUrl(
    { ...coords, mapUrl: form.mapUrl.trim() },
    [form.locationEn, form.area, form.city].filter((v) => v.trim()).join(", ")
  );

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={() => !isBusy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="listing-form-title"
        className="w-full sm:max-w-3xl bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[94dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 sm:px-7 pt-5 pb-3 border-b border-gray-100 dark:border-purple-500/20">
          <div>
            <h3 id="listing-form-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
              {isEdit ? text.editTitle : text.createTitle}
            </h3>
            <p className="text-[11px] text-gray-500 dark:text-purple-300/70 mt-0.5">{text.requiredLegend}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 disabled:opacity-50 shrink-0"
            aria-label={text.close}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col min-h-0 flex-1">
          <div className="overflow-y-auto px-5 sm:px-7 py-5 space-y-5 flex-1">
            {editNote && (
              <p className="text-xs font-semibold rounded-xl px-3.5 py-2.5 bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                {editNote}
              </p>
            )}
            {status === "REJECTED" && listing?.rejectionReason && (
              <div role="note" className="rounded-xl px-3.5 py-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/25">
                <p className="text-[11px] font-bold text-rose-700 dark:text-rose-300">{text.rejectionReasonLabel}</p>
                <p dir="auto" className="text-xs text-gray-800 dark:text-purple-100 mt-0.5 whitespace-pre-line break-words">
                  {listing.rejectionReason}
                </p>
              </div>
            )}

            {/* ---- Basics ---- */}
            <Section title={text.sectionBasics}>
              <div>
                <Label htmlFor="listing-categoryId" required>
                  {text.category}
                </Label>
                <select
                  {...field("categoryId")}
                  onChange={(e) => {
                    setField("categoryId", e.target.value);
                    clearError("capacity");
                  }}
                  disabled={isBusy || categoriesLoading || (categories.length === 0 && !form.categoryId)}
                >
                  <option value="" disabled>
                    {categoriesLoading ? text.categoriesLoading : text.categoryPlace}
                  </option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {categoryName(category, language)}
                    </option>
                  ))}
                  {/* Keep showing the current category if it is no longer active */}
                  {form.categoryId && !categoryIds.includes(form.categoryId) && listing?.category && (
                    <option value={listing.category.id} disabled>
                      {categoryName(listing.category, language)}
                    </option>
                  )}
                </select>
                {categoriesError && <p className={errorTextClass}>{categoriesError}</p>}
                <FieldError name="categoryId" message={errors.categoryId} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="listing-titleEn" required>
                    {text.titleEn}
                  </Label>
                  <input {...field("titleEn")} type="text" dir="ltr" lang="en" autoComplete="off" maxLength={LIMITS.TITLE_MAX} />
                  <FieldError name="titleEn" message={errors.titleEn} />
                </div>
                <div>
                  <Label htmlFor="listing-titleAr" required>
                    {text.titleAr}
                  </Label>
                  <input {...field("titleAr")} type="text" dir="rtl" lang="ar" autoComplete="off" maxLength={LIMITS.TITLE_MAX} />
                  <FieldError name="titleAr" message={errors.titleAr} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ["descriptionEn", "ltr", "en"],
                  ["descriptionAr", "rtl", "ar"],
                ].map(([name, dir, lang]) => (
                  <div key={name}>
                    <Label htmlFor={`listing-${name}`} required>
                      {text[name]}
                    </Label>
                    <textarea {...field(name, "resize-y min-h-[96px]")} rows={4} dir={dir} lang={lang} maxLength={LIMITS.DESCRIPTION_MAX} />
                    <div className="flex justify-between gap-2">
                      {errors[name] ? <FieldError name={name} message={errors[name]} /> : <p className={hintClass}>{text.descriptionHint}</p>}
                      <span
                        className={`text-[10px] mt-1 tabular-nums shrink-0 ${
                          form[name].trim().length < LIMITS.DESCRIPTION_MIN ? "text-gray-400 dark:text-purple-300/50" : "text-emerald-600 dark:text-emerald-400"
                        }`}
                        dir="ltr"
                      >
                        {form[name].trim().length}/{LIMITS.DESCRIPTION_MAX}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            {/* ---- Location ---- */}
            <Section title={text.sectionLocation}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="listing-city" required>
                    {text.city}
                  </Label>
                  <select {...field("city")} autoComplete="address-level1">
                    <option value="">{text.cityPlace}</option>
                    {GOVERNORATES.map((g) => (
                      <option key={g.value} value={g.value}>
                        {language === "ar" ? g.ar : g.value}
                      </option>
                    ))}
                    {/* A city saved before the governorate list keeps its value */}
                    {form.city && !cityInList && <option value={form.city}>{form.city}</option>}
                  </select>
                  <FieldError name="city" message={errors.city} />
                </div>
                <div>
                  <Label htmlFor="listing-area" required>
                    {text.area}
                  </Label>
                  <input {...field("area")} type="text" dir="auto" autoComplete="address-level2" maxLength={LIMITS.AREA_MAX} placeholder={text.areaPlace} />
                  <FieldError name="area" message={errors.area} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="listing-locationEn" optionalText={text.optional}>
                    {text.streetEn}
                  </Label>
                  <input {...field("locationEn")} type="text" dir="ltr" lang="en" autoComplete="street-address" maxLength={LIMITS.LOCATION_MAX} />
                  <FieldError name="locationEn" message={errors.locationEn} />
                </div>
                <div>
                  <Label htmlFor="listing-locationAr" optionalText={text.optional}>
                    {text.streetAr}
                  </Label>
                  <input {...field("locationAr")} type="text" dir="rtl" lang="ar" maxLength={LIMITS.LOCATION_MAX} />
                  <FieldError name="locationAr" message={errors.locationAr} />
                </div>
              </div>

              <div>
                <Label htmlFor="listing-landmark" optionalText={text.optional}>
                  {text.landmark}
                </Label>
                <input {...field("landmark")} type="text" dir="auto" maxLength={LIMITS.LANDMARK_MAX} placeholder={text.landmarkPlace} />
                <FieldError name="landmark" message={errors.landmark} />
              </div>

              <div>
                <Label htmlFor="listing-mapUrl" optionalText={text.optional}>
                  {text.mapUrl}
                </Label>
                <input
                  {...field("mapUrl")}
                  type="url"
                  dir="ltr"
                  inputMode="url"
                  maxLength={LIMITS.MAP_URL_MAX}
                  placeholder="https://maps.app.goo.gl/…"
                />
                {errors.mapUrl ? <FieldError name="mapUrl" message={errors.mapUrl} /> : <p className={hintClass}>{text.mapUrlHint}</p>}
              </div>

              <div className="grid grid-cols-2 gap-3">
                {["latitude", "longitude"].map((name) => (
                  <div key={name}>
                    <Label htmlFor={`listing-${name}`} optionalText={text.optional}>
                      {text[name]}
                    </Label>
                    <input {...field(name)} type="text" inputMode="decimal" dir="ltr" placeholder={name === "latitude" ? "31.9539" : "35.9106"} />
                    <FieldError name={name} message={errors[name]} />
                  </div>
                ))}
              </div>
              <p className={`${hintClass} !mt-1`}>{text.coordinatesHint}</p>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                <button type="button" onClick={useLinkCoordinates} disabled={isBusy || !form.mapUrl.trim()} className={linkButtonClass}>
                  <PinIcon className="w-3.5 h-3.5" />
                  {text.useLinkCoords}
                </button>
                <button type="button" onClick={useMyLocation} disabled={isBusy || locating} className={linkButtonClass}>
                  <PinIcon className="w-3.5 h-3.5" />
                  {locating ? text.locating : text.useMyLocation}
                </button>
                {mapsTestLink && (
                  <a href={mapsTestLink} target="_blank" rel="noopener noreferrer" className={linkButtonClass}>
                    {text.openInMaps} ↗
                  </a>
                )}
              </div>
              {locationNote && (
                <p role="status" className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  {locationNote}
                </p>
              )}
              {previewEmbed && (
                <iframe
                  title={text.mapPreview}
                  src={previewEmbed}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="w-full h-44 rounded-xl border border-gray-200 dark:border-purple-500/25"
                />
              )}
            </Section>

            {/* ---- Pricing ---- */}
            <Section title={text.sectionPricing}>
              <div>
                <p id="listing-pricingType-label" className="text-xs font-bold text-gray-700 dark:text-purple-200 mb-1.5">
                  {text.pricingType}
                  <span className="text-rose-500 ms-0.5" aria-hidden="true">
                    *
                  </span>
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="listing-pricingType-label"
                  aria-invalid={errors.pricingType ? true : undefined}
                  aria-describedby={errors.pricingType ? "listing-pricingType-error" : undefined}
                  className="grid grid-cols-2 sm:grid-cols-3 gap-2"
                >
                  {PRICING_TYPES.map((type, index) => {
                    const checked = form.pricingType === type;
                    return (
                      <button
                        key={type}
                        id={`listing-pricingType-${index}`}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        disabled={isBusy}
                        onClick={() => {
                          setField("pricingType", type);
                          if (type === "CUSTOM_QUOTE") clearError("priceAmount");
                        }}
                        className={`px-3 py-2.5 rounded-xl text-xs text-start border transition ${
                          checked
                            ? "border-[#8c3ddd] bg-purple-50 text-[#6b21c8] font-bold dark:bg-[#8c3ddd]/25 dark:text-white dark:border-fuchsia-400/60"
                            : `${errors.pricingType ? errBorder : okBorder} bg-gray-50 dark:bg-[#1e1240] text-gray-600 dark:text-purple-200/80 font-semibold hover:border-[#8c3ddd]/50`
                        }`}
                      >
                        {text.pricingTypes[type]}
                      </button>
                    );
                  })}
                </div>
                {errors.pricingType ? (
                  <FieldError name="pricingType" message={errors.pricingType} />
                ) : (
                  form.pricingType && <p className={hintClass}>{text.pricingTypeHints[form.pricingType]}</p>
                )}
              </div>

              {form.pricingType !== "CUSTOM_QUOTE" && (
                <div className="grid grid-cols-[1fr_auto] gap-3">
                  <div>
                    <Label htmlFor="listing-priceAmount" required>
                      {text.priceAmount}
                    </Label>
                    <input {...field("priceAmount")} type="text" inputMode="decimal" dir="ltr" placeholder="0.00" />
                    <FieldError name="priceAmount" message={errors.priceAmount} />
                  </div>
                  <div className="w-28">
                    <Label htmlFor="listing-currency">{text.currency}</Label>
                    <select {...field("currency")} dir="ltr">
                      {LISTING_CURRENCIES.map((currency) => (
                        <option key={currency} value={currency}>
                          {currency}
                        </option>
                      ))}
                    </select>
                    <FieldError name="currency" message={errors.currency} />
                  </div>
                </div>
              )}
            </Section>

            {/* ---- Capacity ---- */}
            <Section title={text.sectionCapacity}>
              <div className="sm:max-w-xs">
                <Label htmlFor="listing-capacity" required={capacityRequired} optionalText={text.optional}>
                  {capacityRequired ? text.capacity : text.capacityOptional}
                </Label>
                <input {...field("capacity")} type="text" inputMode="numeric" dir="ltr" placeholder="300" />
                {errors.capacity ? (
                  <FieldError name="capacity" message={errors.capacity} />
                ) : (
                  capacityRequired && <p className={hintClass}>{text.capacityVenueHint}</p>
                )}
              </div>
            </Section>

            {/* ---- Contact ---- */}
            <Section title={`${text.sectionContact} *`} description={text.contactHint}>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="listing-contactPhone">{text.contactPhone}</Label>
                  <input {...field("contactPhone")} type="tel" dir="ltr" autoComplete="tel" maxLength={LIMITS.PHONE_MAX} />
                  <FieldError name="contactPhone" message={errors.contactPhone} />
                </div>
                <div>
                  <Label htmlFor="listing-whatsappPhone">{text.whatsappPhone}</Label>
                  <input {...field("whatsappPhone")} type="tel" dir="ltr" maxLength={LIMITS.PHONE_MAX} placeholder={text.whatsappPlace} />
                  <FieldError name="whatsappPhone" message={errors.whatsappPhone} />
                </div>
                <div>
                  <Label htmlFor="listing-contactEmail">{text.contactEmail}</Label>
                  <input {...field("contactEmail")} type="email" dir="ltr" autoComplete="email" maxLength={LIMITS.EMAIL_MAX} />
                  <FieldError name="contactEmail" message={errors.contactEmail} />
                </div>
              </div>
              {errors.contact && (
                <p id="listing-contact-error" role="alert" className={errorTextClass}>
                  {errors.contact}
                </p>
              )}
            </Section>

            {/* ---- Images (URLs only, no uploads) ---- */}
            <Section title={`${text.sectionImages} *`} description={text.imagesHint}>
              <div className="space-y-2">
                {form.images.map((url, index) => {
                  const trimmed = url.trim();
                  const showThumb = /^https:\/\/\S+$/.test(trimmed);
                  return (
                    <div key={index} className="flex items-center gap-2">
                      <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-gradient-to-br from-[#190a40] via-[#5b21e6] to-[#a21caf] flex items-center justify-center text-white/60 relative">
                        {showThumb ? (
                          <img src={trimmed} alt="" onError={handleImgError} className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon className="w-4 h-4" />
                        )}
                        {index === 0 && (
                          <span className="absolute bottom-0 inset-x-0 text-[8px] font-bold text-center bg-black/55 text-white leading-3 py-px">
                            {text.coverImage}
                          </span>
                        )}
                      </div>
                      <input
                        id={`listing-image-${index}`}
                        type="url"
                        dir="ltr"
                        inputMode="url"
                        aria-label={`${text.sectionImages} ${index + 1}`}
                        aria-invalid={errors.images ? true : undefined}
                        aria-describedby={errors.images ? "listing-images-error" : undefined}
                        maxLength={LIMITS.IMAGE_URL_MAX}
                        placeholder={text.imagePlace}
                        value={url}
                        disabled={isBusy}
                        onChange={(e) => setImage(index, e.target.value)}
                        className={`${inputClass} ${errors.images ? errBorder : okBorder}`}
                      />
                      <button
                        type="button"
                        onClick={() => removeImage(index)}
                        disabled={isBusy}
                        className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 transition shrink-0 disabled:opacity-50"
                        aria-label={`${text.removeImage} ${index + 1}`}
                      >
                        <TrashIcon className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
                <FieldError name="images" message={errors.images} />
                <button
                  type="button"
                  onClick={addImage}
                  disabled={isBusy || form.images.length >= LIMITS.IMAGES_MAX}
                  className={linkButtonClass}
                >
                  <PlusIcon className="w-3.5 h-3.5" />
                  {text.addImage} ({form.images.filter((u) => u.trim()).length}/{LIMITS.IMAGES_MAX})
                </button>
              </div>
            </Section>

            {/* ---- Availability ---- */}
            <label className="flex items-center gap-2.5 cursor-pointer select-none px-1">
              <input
                type="checkbox"
                checked={form.isAvailable}
                disabled={isBusy}
                onChange={(e) => setField("isAvailable", e.target.checked)}
                className="w-4 h-4 accent-[#8c3ddd]"
              />
              <span className="text-xs font-bold text-gray-700 dark:text-purple-200">{text.availableToggle}</span>
            </label>
          </div>

          {/* Footer (always visible) */}
          <div className="px-5 sm:px-7 py-4 border-t border-gray-100 dark:border-purple-500/20 space-y-2.5">
            {formError && (
              <p role="alert" className="text-xs text-red-500 dark:text-rose-400 font-semibold">
                {formError}
              </p>
            )}
            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="sm:flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
              >
                {text.cancel}
              </button>
              <button
                type="submit"
                disabled={isBusy}
                aria-busy={busyAction === "save"}
                className={`sm:flex-1 py-3 rounded-xl text-xs font-bold disabled:opacity-60 disabled:cursor-not-allowed ${
                  canSubmit
                    ? "border border-[#8c3ddd]/40 dark:border-fuchsia-400/40 text-[#8c3ddd] dark:text-fuchsia-200 hover:bg-purple-50 dark:hover:bg-purple-500/15"
                    : "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                }`}
              >
                {busyAction === "save" ? text.saving : isEdit && !canSubmit ? text.saveChanges : text.saveDraft}
              </button>
              {canSubmit && (
                <button
                  type="button"
                  onClick={() => save(true)}
                  disabled={isBusy}
                  aria-busy={busyAction === "submit"}
                  className="sm:flex-1 py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {busyAction === "submit" ? text.submitting : text.saveAndSubmit}
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
