// src/i18n/profileMessages.js
// Bilingual text for the profile & settings modal (profile form and change-password form).
// Kept separate from translations.js so existing translations stay untouched;
// existing labels (t.nameLabel, t.phoneLabel, t.cityLabel, t.profileSaved, ...) are still used.
// Layout direction (RTL for Arabic, LTR for English) is applied by LanguageContext.

// Same limits as the backend (validators/auth.validators.js, validators/users.validators.js)
export const NAME_MIN = 2;
export const NAME_MAX = 60;
export const CITY_MAX = 80;
export const PHONE_MAX = 30;
export const MAX_PASSWORD_BYTES = 72;

const messages = {
  en: {
    // Profile form
    emailLabel: "Email",
    emailReadOnly: "Your sign-in email can't be changed here.",
    phonePlace: "+962 7 9000 0000",
    cityPlace: "e.g. Amman",
    optional: "(optional)",
    saving: "Saving...",
    // Password form
    passwordTitle: "Change password",
    passwordDesc: "You'll stay signed in on this device. Other devices will be signed out.",
    currentPassword: "Current password",
    newPassword: "New password",
    confirmPassword: "Confirm new password",
    passwordHint: "At least 8 characters, with a letter and a number.",
    showPassword: "Show password",
    hidePassword: "Hide password",
    changePasswordBtn: "Update password",
    changingPassword: "Updating...",
    passwordChanged: "Password updated. Other devices have been signed out.",
    // Validation
    errName: `Name must be between ${NAME_MIN} and ${NAME_MAX} characters.`,
    errPhone: "Phone may contain only digits, spaces, +, - and ( ), 3 to 30 characters.",
    errCity: `City must be ${CITY_MAX} characters or fewer.`,
    errCurrentRequired: "Please enter your current password.",
    errCurrentWrong: "Your current password is incorrect.",
    errPassRules: "New password must be at least 8 characters and include a letter and a number.",
    errPassTooLong: "Password is too long.",
    errPassSame: "New password must be different from your current password.",
    errPassMismatch: "The new passwords don't match.",
    // Errors
    errRateLimited: "Too many attempts. Please wait 15 minutes and try again.",
    errNetwork: "Cannot reach the server. Please make sure the backend is running.",
    errGeneric: "Something went wrong. Please try again.",
  },
  ar: {
    // Profile form
    emailLabel: "البريد الإلكتروني",
    emailReadOnly: "لا يمكن تغيير بريد تسجيل الدخول من هنا.",
    phonePlace: "+962 7 9000 0000",
    cityPlace: "مثال: عمّان",
    optional: "(اختياري)",
    saving: "جارٍ الحفظ...",
    // Password form
    passwordTitle: "تغيير كلمة المرور",
    passwordDesc: "ستبقى مسجلاً للدخول على هذا الجهاز، وسيتم تسجيل الخروج من الأجهزة الأخرى.",
    currentPassword: "كلمة المرور الحالية",
    newPassword: "كلمة المرور الجديدة",
    confirmPassword: "تأكيد كلمة المرور الجديدة",
    passwordHint: "8 أحرف على الأقل، وتحتوي على حرف ورقم.",
    showPassword: "إظهار كلمة المرور",
    hidePassword: "إخفاء كلمة المرور",
    changePasswordBtn: "تحديث كلمة المرور",
    changingPassword: "جارٍ التحديث...",
    passwordChanged: "تم تحديث كلمة المرور، وتم تسجيل الخروج من الأجهزة الأخرى.",
    // Validation
    errName: `يجب أن يكون الاسم بين ${NAME_MIN} و ${NAME_MAX} حرفاً.`,
    errPhone: "يجب أن يحتوي رقم الهاتف على أرقام ومسافات و + و - و ( ) فقط، من 3 إلى 30 خانة.",
    errCity: `يجب ألا يتجاوز اسم المدينة ${CITY_MAX} حرفاً.`,
    errCurrentRequired: "الرجاء إدخال كلمة المرور الحالية.",
    errCurrentWrong: "كلمة المرور الحالية غير صحيحة.",
    errPassRules: "كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل وتحتوي على حرف ورقم.",
    errPassTooLong: "كلمة المرور طويلة جداً.",
    errPassSame: "يجب أن تختلف كلمة المرور الجديدة عن كلمة المرور الحالية.",
    errPassMismatch: "كلمتا المرور الجديدتان غير متطابقتين.",
    // Errors
    errRateLimited: "محاولات كثيرة جداً. الرجاء الانتظار 15 دقيقة ثم المحاولة مرة أخرى.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
  },
};

export function profileText(language) {
  return messages[language] || messages.en;
}

const passwordBytes = (value) => new TextEncoder().encode(value).length;
const PHONE_RE = /^[0-9+\-() ]{3,30}$/;

/**
 * Validates the profile form. Returns { key, field } (key in profileMessages) or null.
 */
export function validateProfileForm({ name, phone, city }) {
  const cleanName = name.trim();
  if (cleanName.length < NAME_MIN || cleanName.length > NAME_MAX) return { key: "errName", field: "name" };
  const cleanPhone = phone.trim().replace(/\s+/g, " ");
  if (cleanPhone && (!PHONE_RE.test(cleanPhone) || !/\d/.test(cleanPhone))) {
    return { key: "errPhone", field: "phone" };
  }
  if (city.trim().length > CITY_MAX) return { key: "errCity", field: "city" };
  return null;
}

/**
 * Validates the change-password form. Returns { key, field } or null.
 */
export function validatePasswordForm({ currentPassword, newPassword, confirmPassword }) {
  if (!currentPassword) return { key: "errCurrentRequired", field: "currentPassword" };
  if (passwordBytes(currentPassword) > MAX_PASSWORD_BYTES) return { key: "errPassTooLong", field: "currentPassword" };
  if (passwordBytes(newPassword) > MAX_PASSWORD_BYTES) return { key: "errPassTooLong", field: "newPassword" };
  const strongEnough = newPassword.length >= 8 && /\p{L}/u.test(newPassword) && /\p{Nd}/u.test(newPassword);
  if (!strongEnough) return { key: "errPassRules", field: "newPassword" };
  if (newPassword === currentPassword) return { key: "errPassSame", field: "newPassword" };
  if (newPassword !== confirmPassword) return { key: "errPassMismatch", field: "confirmPassword" };
  return null;
}

/**
 * Converts an ApiError from the users endpoints into { message, field }.
 * 401 is never returned for a wrong current password (the backend uses 400),
 * so a 401 here really means the session ended and http.js logs the user out.
 */
export function getProfileError(error, language) {
  const text = profileText(language);
  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return { message: text.errNetwork, field: null };
    case "RATE_LIMITED":
      return { message: text.errRateLimited, field: null };
    case "VALIDATION_ERROR": {
      const detail = Array.isArray(error.details) ? error.details[0] : null;
      const field = detail?.field || null;
      if (field === "currentPassword") {
        const wrong = /incorrect/i.test(detail?.message || "");
        return { message: wrong ? text.errCurrentWrong : text.errCurrentRequired, field };
      }
      if (field === "newPassword") {
        const same = /different/i.test(detail?.message || "");
        const tooLong = /too long/i.test(detail?.message || "");
        return { message: same ? text.errPassSame : tooLong ? text.errPassTooLong : text.errPassRules, field };
      }
      if (field === "name") return { message: text.errName, field };
      if (field === "phone") return { message: text.errPhone, field };
      if (field === "city") return { message: text.errCity, field };
      return { message: text.errGeneric, field: null };
    }
    default:
      return { message: text.errGeneric, field: null };
  }
}
