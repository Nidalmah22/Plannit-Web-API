import { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { guestsApi } from "../../services/guestsApi";
import {
  DEFAULT_RSVP_STATUS,
  MAX_PLUS_ONES,
  RSVP_STATUSES,
  getGuestErrorMessage,
  guestText,
  isDuplicateEmailError,
} from "../../i18n/guestMessages";
import { XIcon } from "../Icons";

const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd]";

const inputErrorClass = "border-red-400 dark:border-rose-500/70 focus:ring-red-400 dark:focus:ring-rose-500";

const labelClass = "text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1";

// Same limits as the backend (validators/guests.validators.js)
const NAME_MAX = 100;
const EMAIL_MAX = 254;
const PHONE_MAX = 30;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9+\-() ]{3,30}$/;

function formFromGuest(guest) {
  return {
    name: guest?.name || "",
    email: guest?.email || "",
    phone: guest?.phone || "",
    plusOnes: String(guest?.plusOnes ?? 0),
    rsvpStatus: guest?.rsvpStatus || DEFAULT_RSVP_STATUS,
  };
}

// Same clean-up the backend applies, so "changed" checks compare like with like
const normalizeEmail = (value) => value.trim().toLowerCase();
const normalizePhone = (value) => value.trim().replace(/\s+/g, " ");

// Returns { key, field } (key in guestMessages), or null when the form is valid
function validate(form) {
  const name = form.name.trim();
  if (name.length < 1 || name.length > NAME_MAX) return { key: "errName", field: "name" };

  const email = normalizeEmail(form.email);
  if (email && (email.length > EMAIL_MAX || !EMAIL_RE.test(email))) {
    return { key: "errEmail", field: "email" };
  }

  const phone = normalizePhone(form.phone);
  if (phone && (!PHONE_RE.test(phone) || !/\d/.test(phone))) {
    return { key: "errPhone", field: "phone" };
  }

  const plusOnesText = form.plusOnes.trim();
  if (plusOnesText !== "") {
    if (!/^\d+$/.test(plusOnesText)) return { key: "errPlusOnes", field: "plusOnes" };
    const plusOnes = Number(plusOnesText);
    if (plusOnes < 0 || plusOnes > MAX_PLUS_ONES) return { key: "errPlusOnes", field: "plusOnes" };
  }

  if (!RSVP_STATUSES.includes(form.rsvpStatus)) return { key: "errRsvp", field: "rsvpStatus" };
  return null;
}

/**
 * Add / edit a guest.
 * Props:
 * - open, eventId
 * - guest: existing guest to edit, or null to add a new one
 * - onClose()
 * - onSaved(data, mode): data = { guest, summary }, mode = "create" | "update"
 */
export default function GuestFormModal({ open, eventId, guest = null, onClose, onSaved }) {
  const { language } = useLanguage();
  const text = guestText(language);
  const isEdit = Boolean(guest);

  const [form, setForm] = useState(() => formFromGuest(guest));
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Reset every time the modal opens
  useEffect(() => {
    if (open) {
      setForm(formFromGuest(guest));
      setError("");
      setErrorField(null);
      setIsSaving(false);
    }
  }, [open, guest]);

  // Close with the Escape key (unless saving)
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape" && !isSaving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, isSaving, onClose]);

  if (!open) return null;

  const update = (field) => (e) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [field]: value }));
    // Clear the highlight once the user edits the field that caused the error
    if (errorField === field) {
      setErrorField(null);
      setError("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    const invalid = validate(form);
    if (invalid) {
      setError(text[invalid.key]);
      setErrorField(invalid.field);
      return;
    }

    const values = {
      name: form.name.trim(),
      email: normalizeEmail(form.email) || null,
      phone: normalizePhone(form.phone) || null,
      plusOnes: form.plusOnes.trim() === "" ? 0 : Number(form.plusOnes.trim()),
      rsvpStatus: form.rsvpStatus,
    };

    // When editing, send only the fields that changed
    let payload = values;
    if (isEdit) {
      payload = {};
      if (values.name !== guest.name) payload.name = values.name;
      if (values.email !== (guest.email || null)) payload.email = values.email;
      if (values.phone !== (guest.phone || null)) payload.phone = values.phone;
      if (values.plusOnes !== guest.plusOnes) payload.plusOnes = values.plusOnes;
      if (values.rsvpStatus !== guest.rsvpStatus) payload.rsvpStatus = values.rsvpStatus;

      if (Object.keys(payload).length === 0) {
        onClose(); // nothing changed
        return;
      }
    }

    setError("");
    setErrorField(null);
    setIsSaving(true);
    try {
      const data = isEdit
        ? await guestsApi.updateGuest(eventId, guest.id, payload)
        : await guestsApi.createGuest(eventId, payload);
      onSaved(data, isEdit ? "update" : "create");
    } catch (err) {
      setError(getGuestErrorMessage(err, language));
      if (isDuplicateEmailError(err)) {
        setErrorField("email");
      } else if (err?.code === "VALIDATION_ERROR" && Array.isArray(err.details)) {
        setErrorField(err.details[0]?.field || null);
      }
      setIsSaving(false);
    }
  };

  const fieldClass = (field) => `${inputClass} ${errorField === field ? inputErrorClass : ""}`;
  const optionalTag = (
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
        aria-labelledby="guest-form-title"
        className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 id="guest-form-title" className="text-lg font-extrabold text-gray-900 dark:text-white">
            {isEdit ? text.formEditTitle : text.formAddTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 disabled:opacity-50"
            aria-label={text.cancel}
          >
            <XIcon className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <div>
            <label htmlFor="guest-name" className={labelClass}>
              {text.nameLabel}
            </label>
            <input
              id="guest-name"
              type="text"
              dir="auto"
              maxLength={NAME_MAX}
              value={form.name}
              onChange={update("name")}
              placeholder={text.namePlace}
              aria-invalid={errorField === "name"}
              className={fieldClass("name")}
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="guest-email" className={labelClass}>
              {text.emailLabel} {optionalTag}
            </label>
            {/* Emails and phone numbers stay LTR so they read correctly in Arabic too */}
            <input
              id="guest-email"
              type="email"
              dir="ltr"
              inputMode="email"
              autoComplete="off"
              maxLength={EMAIL_MAX}
              value={form.email}
              onChange={update("email")}
              placeholder={text.emailPlace}
              aria-invalid={errorField === "email"}
              className={`${fieldClass("email")} text-left`}
            />
          </div>

          <div>
            <label htmlFor="guest-phone" className={labelClass}>
              {text.phoneLabel} {optionalTag}
            </label>
            <input
              id="guest-phone"
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="off"
              maxLength={PHONE_MAX}
              value={form.phone}
              onChange={update("phone")}
              placeholder={text.phonePlace}
              aria-invalid={errorField === "phone"}
              className={`${fieldClass("phone")} text-left`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="guest-plus-ones" className={labelClass}>
                {text.plusOnesLabel}
              </label>
              <input
                id="guest-plus-ones"
                type="number"
                dir="ltr"
                inputMode="numeric"
                min={0}
                max={MAX_PLUS_ONES}
                step={1}
                value={form.plusOnes}
                onChange={update("plusOnes")}
                aria-invalid={errorField === "plusOnes"}
                aria-describedby="guest-plus-ones-hint"
                className={`${fieldClass("plusOnes")} text-left tabular-nums`}
              />
            </div>

            <div>
              <label htmlFor="guest-rsvp" className={labelClass}>
                {text.rsvpLabel}
              </label>
              <select
                id="guest-rsvp"
                value={form.rsvpStatus}
                onChange={update("rsvpStatus")}
                aria-invalid={errorField === "rsvpStatus"}
                className={fieldClass("rsvpStatus")}
              >
                {RSVP_STATUSES.map((code) => (
                  <option key={code} value={code}>
                    {text.rsvp[code]}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p id="guest-plus-ones-hint" className="text-[11px] text-gray-400 dark:text-purple-300/60 -mt-2">
            {text.plusOnesHint}
          </p>

          {error && (
            <p role="alert" className="text-xs text-red-500 dark:text-rose-400 font-semibold">
              {error}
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
              {isSaving ? text.saving : text.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
