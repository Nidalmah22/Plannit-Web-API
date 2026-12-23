// src/components/admin/BusinessForms.jsx
// Dialogs for admin-managed businesses: create, edit business, edit listing, record the
// owner's permission, and transfer to the owner's provider account.
// Every dialog only sends what the admin typed; empty optional fields are sent as "" (the
// backend stores null). The backend validates everything again.

import { useEffect, useState } from "react";
import { XIcon } from "../Icons";
import { categoryName } from "../../i18n/providerMessages";
import {
  BUSINESS_FLAGS,
  CONSENT_METHODS,
  DIRECTORY_CITIES,
  businessText,
  getBusinessError,
  todayIso,
} from "../../i18n/adminBusinessMessages";

const overlayClass =
  "fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in";
const panelClass =
  "w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-4";
export const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd] disabled:opacity-60";
const labelClass = "block text-[11px] font-bold text-gray-600 dark:text-purple-200/80 mb-1";
const PRICING_TYPES = ["CUSTOM_QUOTE", "FIXED", "STARTING_FROM", "PER_HOUR", "PER_PERSON"];

function Modal({ title, intro, language, busy, error, submitLabel, onSubmit, onClose, children, testId }) {
  const text = businessText(language);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);
  return (
    <div className={overlayClass} onClick={() => !busy && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
        noValidate
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) onSubmit();
        }}
        className={panelClass}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-gray-900 dark:text-white">{title}</h2>
            {intro && <p className="text-xs text-gray-500 dark:text-purple-200/75 mt-1">{intro}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={text.cancel}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
        {children}
        {error && (
          <p role="alert" className="text-xs font-semibold text-red-500 dark:text-rose-400">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-600 dark:text-purple-200 hover:bg-gray-100 dark:hover:bg-white/5"
          >
            {text.cancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            aria-busy={busy}
            data-testid="business-form-submit"
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic disabled:opacity-60"
          >
            {busy ? text.saving : submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}

function Field({ id, label, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && <p className="text-[10px] text-gray-400 dark:text-purple-300/60 mt-1">{hint}</p>}
    </div>
  );
}

const TextInput = ({ id, value, onChange, dir = "auto", type = "text", ...rest }) => (
  <input id={id} type={type} dir={dir} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={inputClass} {...rest} />
);
const TextArea = ({ id, value, onChange, rows = 3 }) => (
  <textarea id={id} dir="auto" rows={rows} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={inputClass} />
);
function Select({ id, value, onChange, options }) {
  return (
    <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={inputClass}>
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

const cityOptions = (text) => DIRECTORY_CITIES.map((c) => ({ value: c, label: text.cities[c] }));
const categoryOptions = (categories, language, text) => [
  { value: "", label: text.chooseCategory, disabled: true },
  ...categories.map((c) => ({ value: c.id, label: categoryName(c, language) })),
];
const pricingOptions = (text) => PRICING_TYPES.map((p) => ({ value: p, label: text.pricingTypes[p] }));
const consentOptions = (text) => CONSENT_METHODS.map((m) => ({ value: m, label: text.consentMethods[m] }));

function useSubmit(language, onDone) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (fn) => {
    setBusy(true);
    setError("");
    try {
      const result = await fn();
      setBusy(false);
      onDone(result);
    } catch (err) {
      setBusy(false);
      setError(getBusinessError(err, language).message);
      return err;
    }
    return null;
  };
  return { busy, error, setError, run };
}

const blankToNull = (value) => (value === "" || value == null ? "" : value);
const numberOrNull = (value) => (value === "" || value == null ? null : Number(value));

// ---------------------------------------------------------------------------

/** Create a business with its first listing (saved as a draft) and the owner's permission */
export function CreateBusinessDialog({ language, categories, onCreate, onClose }) {
  const text = businessText(language);
  const [form, setForm] = useState({
    businessName: "",
    city: "Amman",
    phone: "",
    address: "",
    categoryId: "",
    titleEn: "",
    titleAr: "",
    locationAr: "",
    locationEn: "",
    contactPhone: "",
    websiteUrl: "",
    pricingType: "CUSTOM_QUOTE",
    consentMethod: "IN_PERSON",
    consentDate: todayIso(),
    consentNote: "",
    adminNotes: "",
  });
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const { busy, error, setError, run } = useSubmit(language, () => {});

  const submit = () => {
    if (!form.titleEn.trim() && !form.titleAr.trim()) return setError(text.errName);
    if (!form.categoryId) return setError(text.errCategory);
    if (!form.consentDate || form.consentDate > todayIso()) return setError(text.errDate);
    return run(() =>
      onCreate({
        businessName: form.businessName.trim() || form.titleEn.trim() || form.titleAr.trim(),
        city: form.city,
        phone: form.phone,
        address: form.address,
        adminNotes: form.adminNotes,
        consent: { method: form.consentMethod, date: form.consentDate, note: form.consentNote },
        listing: {
          categoryId: form.categoryId,
          city: form.city,
          titleEn: form.titleEn,
          titleAr: form.titleAr,
          locationAr: form.locationAr,
          locationEn: form.locationEn,
          contactPhone: form.contactPhone,
          websiteUrl: form.websiteUrl,
          pricingType: form.pricingType,
        },
      })
    );
  };

  return (
    <Modal
      title={text.createTitle}
      intro={text.createIntro}
      language={language}
      busy={busy}
      error={error}
      submitLabel={text.create}
      onSubmit={submit}
      onClose={onClose}
      testId="business-create-dialog"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field id="bc-titleEn" label={text.titleEn}>
          <TextInput id="bc-titleEn" value={form.titleEn} onChange={set("titleEn")} dir="ltr" />
        </Field>
        <Field id="bc-titleAr" label={text.titleAr}>
          <TextInput id="bc-titleAr" value={form.titleAr} onChange={set("titleAr")} dir="rtl" />
        </Field>
        <Field id="bc-businessName" label={text.businessName}>
          <TextInput id="bc-businessName" value={form.businessName} onChange={set("businessName")} />
        </Field>
        <Field id="bc-category" label={`${text.category} *`}>
          <Select id="bc-category" value={form.categoryId} onChange={set("categoryId")} options={categoryOptions(categories, language, text)} />
        </Field>
        <Field id="bc-city" label={`${text.city} *`}>
          <Select id="bc-city" value={form.city} onChange={set("city")} options={cityOptions(text)} />
        </Field>
        <Field id="bc-pricing" label={text.pricingType}>
          <Select id="bc-pricing" value={form.pricingType} onChange={set("pricingType")} options={pricingOptions(text).slice(0, 1)} />
        </Field>
        <Field id="bc-locationAr" label={text.locationAr}>
          <TextInput id="bc-locationAr" value={form.locationAr} onChange={set("locationAr")} dir="rtl" />
        </Field>
        <Field id="bc-locationEn" label={text.locationEn}>
          <TextInput id="bc-locationEn" value={form.locationEn} onChange={set("locationEn")} dir="ltr" />
        </Field>
        <Field id="bc-contactPhone" label={text.contactPhone}>
          <TextInput id="bc-contactPhone" value={form.contactPhone} onChange={set("contactPhone")} dir="ltr" inputMode="tel" />
        </Field>
        <Field id="bc-phone" label={text.phone}>
          <TextInput id="bc-phone" value={form.phone} onChange={set("phone")} dir="ltr" inputMode="tel" />
        </Field>
        <Field id="bc-website" label={text.websiteUrl}>
          <TextInput id="bc-website" value={form.websiteUrl} onChange={set("websiteUrl")} dir="ltr" type="url" />
        </Field>
        <Field id="bc-address" label={text.address}>
          <TextInput id="bc-address" value={form.address} onChange={set("address")} />
        </Field>
      </div>
      <fieldset className="rounded-2xl border border-gray-100 dark:border-purple-500/20 p-4 space-y-3">
        <legend className="px-1 text-xs font-extrabold text-gray-700 dark:text-purple-100">{text.consentTitle} *</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field id="bc-consentMethod" label={text.consentMethod}>
            <Select id="bc-consentMethod" value={form.consentMethod} onChange={set("consentMethod")} options={consentOptions(text)} />
          </Field>
          <Field id="bc-consentDate" label={text.consentDate}>
            <TextInput id="bc-consentDate" type="date" value={form.consentDate} onChange={set("consentDate")} max={todayIso()} dir="ltr" />
          </Field>
        </div>
        <Field id="bc-consentNote" label={text.consentNote}>
          <TextInput id="bc-consentNote" value={form.consentNote} onChange={set("consentNote")} placeholder={text.consentNotePlaceholder} />
        </Field>
      </fieldset>
      <Field id="bc-notes" label={text.notesHeading}>
        <TextArea id="bc-notes" value={form.adminNotes} onChange={set("adminNotes")} rows={2} />
      </Field>
    </Modal>
  );
}

/** Edit the business record: details, internal source and notes, and review flags */
export function EditBusinessDialog({ language, business, onSave, onClose }) {
  const text = businessText(language);
  const [form, setForm] = useState(() => ({
    businessName: business.businessName || "",
    city: business.city || "Amman",
    phone: business.phone || "",
    address: business.address || "",
    description: business.description || "",
    sourceName: business.sourceName || "",
    sourceUrl: business.sourceUrl || "",
    adminNotes: business.adminNotes || "",
    adminFlags: business.adminFlags || [],
  }));
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const toggleFlag = (flag) =>
    setForm((f) => ({ ...f, adminFlags: f.adminFlags.includes(flag) ? f.adminFlags.filter((x) => x !== flag) : [...f.adminFlags, flag] }));
  const { busy, error, run } = useSubmit(language, () => {});

  const submit = () => {
    const changes = {};
    for (const key of ["businessName", "city", "phone", "address", "description", "sourceName", "sourceUrl", "adminNotes"]) {
      if ((form[key] || "") !== (business[key] || "")) changes[key] = blankToNull(form[key]);
    }
    if ([...form.adminFlags].sort().join() !== [...(business.adminFlags || [])].sort().join()) changes.adminFlags = form.adminFlags;
    if (Object.keys(changes).length === 0) return onClose();
    return run(() => onSave({ ...changes, expectedUpdatedAt: business.updatedAt }));
  };

  return (
    <Modal
      title={text.editBusinessTitle}
      language={language}
      busy={busy}
      error={error}
      submitLabel={text.save}
      onSubmit={submit}
      onClose={onClose}
      testId="business-edit-dialog"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field id="be-name" label={`${text.businessName} *`}>
          <TextInput id="be-name" value={form.businessName} onChange={set("businessName")} />
        </Field>
        <Field id="be-city" label={`${text.city} *`}>
          <Select id="be-city" value={form.city} onChange={set("city")} options={cityOptions(text)} />
        </Field>
        <Field id="be-phone" label={text.phone}>
          <TextInput id="be-phone" value={form.phone} onChange={set("phone")} dir="ltr" />
        </Field>
        <Field id="be-address" label={text.address}>
          <TextInput id="be-address" value={form.address} onChange={set("address")} />
        </Field>
        <Field id="be-sourceName" label={text.sourceName}>
          <TextInput id="be-sourceName" value={form.sourceName} onChange={set("sourceName")} />
        </Field>
        <Field id="be-sourceUrl" label={text.sourceUrl}>
          <TextInput id="be-sourceUrl" value={form.sourceUrl} onChange={set("sourceUrl")} dir="ltr" type="url" />
        </Field>
      </div>
      <Field id="be-description" label={text.description}>
        <TextArea id="be-description" value={form.description} onChange={set("description")} rows={2} />
      </Field>
      <Field id="be-notes" label={text.notesHeading}>
        <TextArea id="be-notes" value={form.adminNotes} onChange={set("adminNotes")} rows={4} />
      </Field>
      <fieldset className="rounded-2xl border border-gray-100 dark:border-purple-500/20 p-4">
        <legend className="px-1 text-xs font-extrabold text-gray-700 dark:text-purple-100">{text.flagsHeading}</legend>
        <p className="text-[11px] text-gray-500 dark:text-purple-300/70 mb-2">{text.flagsNote}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {BUSINESS_FLAGS.map((flag) => (
            <label key={flag} className="flex items-center gap-2 text-xs font-semibold text-gray-700 dark:text-purple-100">
              <input
                type="checkbox"
                data-testid={`flag-${flag}`}
                checked={form.adminFlags.includes(flag)}
                onChange={() => toggleFlag(flag)}
                className="w-4 h-4 accent-[#8c3ddd]"
              />
              {text.flags[flag]}
            </label>
          ))}
        </div>
      </fieldset>
    </Modal>
  );
}

const LISTING_KEYS = [
  "categoryId",
  "titleEn",
  "titleAr",
  "descriptionEn",
  "descriptionAr",
  "city",
  "area",
  "locationEn",
  "locationAr",
  "pricingType",
  "priceAmount",
  "capacity",
  "contactPhone",
  "whatsappPhone",
  "contactEmail",
  "websiteUrl",
];

/** Edit the business's listing (no images: third-party photos are never copied) */
export function EditListingDialog({ language, listing, categories, onSave, onClose }) {
  const text = businessText(language);
  const initial = () => {
    const values = {};
    for (const key of LISTING_KEYS) values[key] = key === "categoryId" ? listing.category?.id || "" : listing[key] ?? "";
    values.capacity = listing.capacity == null ? "" : String(listing.capacity);
    return values;
  };
  const [form, setForm] = useState(initial);
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const { busy, error, setError, run } = useSubmit(language, () => {});
  const original = initial();

  const submit = () => {
    if (!form.titleEn.trim() && !form.titleAr.trim()) return setError(text.errName);
    const changes = {};
    for (const key of LISTING_KEYS) {
      if (String(form[key] ?? "") === String(original[key] ?? "")) continue;
      if (key === "capacity") changes.capacity = numberOrNull(form.capacity);
      else if (key === "priceAmount") changes.priceAmount = form.priceAmount === "" ? null : form.priceAmount;
      else if (key === "pricingType" || key === "categoryId") changes[key] = form[key] || null;
      else changes[key] = blankToNull(form[key]);
    }
    if (changes.pricingType === "CUSTOM_QUOTE" && form.priceAmount !== "") changes.priceAmount = null;
    if (Object.keys(changes).length === 0) return onClose();
    return run(() => onSave({ ...changes, expectedUpdatedAt: listing.updatedAt }));
  };

  return (
    <Modal
      title={text.editListingTitle}
      language={language}
      busy={busy}
      error={error}
      submitLabel={text.save}
      onSubmit={submit}
      onClose={onClose}
      testId="listing-edit-dialog"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field id="le-titleEn" label={text.titleEn}>
          <TextInput id="le-titleEn" value={form.titleEn} onChange={set("titleEn")} dir="ltr" />
        </Field>
        <Field id="le-titleAr" label={text.titleAr}>
          <TextInput id="le-titleAr" value={form.titleAr} onChange={set("titleAr")} dir="rtl" />
        </Field>
        <Field id="le-category" label={`${text.category} *`}>
          <Select id="le-category" value={form.categoryId} onChange={set("categoryId")} options={categoryOptions(categories, language, text)} />
        </Field>
        <Field id="le-city" label={`${text.city} *`}>
          <Select id="le-city" value={form.city} onChange={set("city")} options={cityOptions(text)} />
        </Field>
        <Field id="le-area" label={text.area}>
          <TextInput id="le-area" value={form.area} onChange={set("area")} />
        </Field>
        <Field id="le-locationAr" label={text.locationAr}>
          <TextInput id="le-locationAr" value={form.locationAr} onChange={set("locationAr")} dir="rtl" />
        </Field>
        <Field id="le-locationEn" label={text.locationEn}>
          <TextInput id="le-locationEn" value={form.locationEn} onChange={set("locationEn")} dir="ltr" />
        </Field>
        <Field id="le-pricing" label={text.pricingType}>
          <Select id="le-pricing" value={form.pricingType} onChange={set("pricingType")} options={pricingOptions(text)} />
        </Field>
        {form.pricingType !== "CUSTOM_QUOTE" && (
          <Field id="le-price" label={text.priceAmount} hint={text.priceNote}>
            <TextInput id="le-price" value={form.priceAmount} onChange={set("priceAmount")} dir="ltr" inputMode="decimal" />
          </Field>
        )}
        <Field id="le-capacity" label={text.capacity} hint={text.capacityNote}>
          <TextInput id="le-capacity" value={form.capacity} onChange={set("capacity")} dir="ltr" inputMode="numeric" />
        </Field>
        <Field id="le-contactPhone" label={text.contactPhone}>
          <TextInput id="le-contactPhone" value={form.contactPhone} onChange={set("contactPhone")} dir="ltr" inputMode="tel" />
        </Field>
        <Field id="le-whatsapp" label={text.whatsappPhone}>
          <TextInput id="le-whatsapp" value={form.whatsappPhone} onChange={set("whatsappPhone")} dir="ltr" inputMode="tel" />
        </Field>
        <Field id="le-email" label={text.contactEmail}>
          <TextInput id="le-email" value={form.contactEmail} onChange={set("contactEmail")} dir="ltr" type="email" />
        </Field>
        <Field id="le-website" label={text.websiteUrl}>
          <TextInput id="le-website" value={form.websiteUrl} onChange={set("websiteUrl")} dir="ltr" type="url" />
        </Field>
      </div>
      <Field id="le-descriptionEn" label={text.descriptionEn}>
        <TextArea id="le-descriptionEn" value={form.descriptionEn} onChange={set("descriptionEn")} />
      </Field>
      <Field id="le-descriptionAr" label={text.descriptionAr}>
        <TextArea id="le-descriptionAr" value={form.descriptionAr} onChange={set("descriptionAr")} />
      </Field>
    </Modal>
  );
}

/** Record (or correct) how and when the owner gave permission */
export function ConsentDialog({ language, business, onSave, onClose }) {
  const text = businessText(language);
  const [form, setForm] = useState({
    method: business.consentMethod || "IN_PERSON",
    date: business.consentDate || todayIso(),
    note: business.consentNote || "",
  });
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const { busy, error, setError, run } = useSubmit(language, () => {});
  const submit = () => {
    if (!form.date || form.date > todayIso()) return setError(text.errDate);
    return run(() => onSave({ ...form, expectedUpdatedAt: business.updatedAt }));
  };
  return (
    <Modal
      title={text.consentTitle}
      language={language}
      busy={busy}
      error={error}
      submitLabel={text.save}
      onSubmit={submit}
      onClose={onClose}
      testId="consent-dialog"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field id="cd-method" label={text.consentMethod}>
          <Select id="cd-method" value={form.method} onChange={set("method")} options={consentOptions(text)} />
        </Field>
        <Field id="cd-date" label={text.consentDate}>
          <TextInput id="cd-date" type="date" value={form.date} onChange={set("date")} max={todayIso()} dir="ltr" />
        </Field>
      </div>
      <Field id="cd-note" label={text.consentNote}>
        <TextInput id="cd-note" value={form.note} onChange={set("note")} placeholder={text.consentNotePlaceholder} />
      </Field>
    </Modal>
  );
}

/** Move the business's listings to the owner's own provider account */
export function TransferDialog({ language, business, onSave, onClose }) {
  const text = businessText(language);
  const [form, setForm] = useState({ providerEmail: "", reason: "" });
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));
  const { busy, error, setError, run } = useSubmit(language, () => {});
  const submit = () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.providerEmail.trim())) return setError(text.errEmail);
    if (form.reason.trim().length < 5) return setError(text.errReason);
    return run(() => onSave({ providerEmail: form.providerEmail.trim(), reason: form.reason.trim(), expectedUpdatedAt: business.updatedAt }));
  };
  return (
    <Modal
      title={text.transferTitle}
      intro={text.transferIntro}
      language={language}
      busy={busy}
      error={error}
      submitLabel={text.transfer}
      onSubmit={submit}
      onClose={onClose}
      testId="transfer-dialog"
    >
      <Field id="td-email" label={`${text.providerEmail} *`}>
        <TextInput id="td-email" type="email" value={form.providerEmail} onChange={set("providerEmail")} dir="ltr" />
      </Field>
      <Field id="td-reason" label={`${text.reason} *`}>
        <TextArea id="td-reason" value={form.reason} onChange={set("reason")} rows={2} />
      </Field>
    </Modal>
  );
}
