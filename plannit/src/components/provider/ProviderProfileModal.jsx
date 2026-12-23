import { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { providerApi } from "../../services/providerApi";
import {
  LIMITS,
  getProviderError,
  profileToForm,
  providerText,
  validateProfileForm,
} from "../../i18n/providerMessages";
import { XIcon } from "../Icons";

const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd]";
const okBorder = "border-gray-200 dark:border-purple-500/25";
const errBorder = "border-red-400 dark:border-rose-400/70";
const labelClass = "text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1";

/**
 * Edit the provider's own business profile (PATCH /api/provider/profile).
 * Only changed fields are sent.
 * Props: open, profile, onClose(), onSaved(profile)
 */
export default function ProviderProfileModal({ open, profile, onClose, onSaved }) {
  const { language } = useLanguage();
  const text = providerText(language);

  const [form, setForm] = useState(() => profileToForm(profile));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(profileToForm(profile));
      setErrors({});
      setFormError("");
      setIsSaving(false);
    }
  }, [open, profile]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !isSaving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isSaving, onClose]);

  if (!open) return null;

  const onInput = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    if (errors[field]) setErrors((err) => ({ ...err, [field]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    const { errors: found, patch } = validateProfileForm(form, profile);
    if (!patch) {
      setErrors(Object.fromEntries(Object.entries(found).map(([field, key]) => [field, text[key]])));
      setFormError(text[Object.values(found)[0]]);
      return;
    }
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }

    setErrors({});
    setFormError("");
    setIsSaving(true);
    try {
      const data = await providerApi.updateProfile(patch);
      onSaved(data.profile);
    } catch (err) {
      const { message, field } = getProviderError(err, language);
      if (field) setErrors({ [field]: message });
      setFormError(message);
      setIsSaving(false);
    }
  };

  const field = (name) => ({
    id: `profile-${name}`,
    "aria-invalid": errors[name] ? true : undefined,
    className: `${inputClass} ${errors[name] ? errBorder : okBorder}`,
  });
  const fieldError = (name) =>
    errors[name] ? (
      <p className="text-[11px] text-red-500 dark:text-rose-400 font-semibold mt-1">{errors[name]}</p>
    ) : null;
  const optional = (
    <span className="text-[11px] text-gray-400 dark:text-purple-300/60 font-normal">{text.optional}</span>
  );

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
      onClick={() => !isSaving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-form-title"
        className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="profile-form-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
            {text.profileFormTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 disabled:opacity-50"
            aria-label={text.close}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div>
            <label htmlFor="profile-businessName" className={labelClass}>
              {text.businessName}
            </label>
            <input {...field("businessName")} type="text" dir="auto" maxLength={LIMITS.BUSINESS_NAME_MAX} value={form.businessName} onChange={onInput("businessName")} autoFocus />
            {fieldError("businessName")}
          </div>
          <div>
            <label htmlFor="profile-description" className={labelClass}>
              {text.businessDescription} {optional}
            </label>
            <textarea {...field("description")} rows={3} dir="auto" maxLength={LIMITS.PROFILE_DESCRIPTION_MAX} value={form.description} onChange={onInput("description")} className={`${field("description").className} resize-none`} />
            {fieldError("description")}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="profile-phone" className={labelClass}>
                {text.businessPhone} {optional}
              </label>
              <input {...field("phone")} type="tel" dir="ltr" maxLength={LIMITS.PHONE_MAX} value={form.phone} onChange={onInput("phone")} />
              {fieldError("phone")}
            </div>
            <div>
              <label htmlFor="profile-city" className={labelClass}>
                {text.businessCity} {optional}
              </label>
              <input {...field("city")} type="text" dir="auto" maxLength={LIMITS.CITY_MAX} value={form.city} onChange={onInput("city")} />
              {fieldError("city")}
            </div>
          </div>
          <div>
            <label htmlFor="profile-address" className={labelClass}>
              {text.businessAddress} {optional}
            </label>
            <input {...field("address")} type="text" dir="auto" maxLength={LIMITS.ADDRESS_MAX} value={form.address} onChange={onInput("address")} />
            {fieldError("address")}
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-500 dark:text-rose-400 font-semibold">
              {formError}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 disabled:opacity-50"
            >
              {text.cancel}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              aria-busy={isSaving}
              className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving ? text.saving : text.saveChanges}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
