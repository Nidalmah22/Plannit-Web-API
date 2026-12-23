// src/i18n/authMessages.js
// Bilingual messages for authentication: client-side validation and backend error codes.
// Kept separate from translations.js so Phase 1 does not touch the main dictionary.

const messages = {
  en: {
    errName: "Name must be between 2 and 60 characters.",
    errEmail: "Please enter a valid email address.",
    errPassRequired: "Please enter your password.",
    errPassRules: "Password must be at least 8 characters and include a letter and a number.",
    errPassTooLong: "Password is too long.",
    errEmailTaken: "An account with this email already exists. Try signing in instead.",
    errInvalidCredentials: "Incorrect email or password.",
    errAccountBlocked: "This account has been suspended. Please contact PLANNIT support.",
    errRateLimited: "Too many attempts. Please wait 15 minutes and try again.",
    errNetwork: "Cannot reach the server. Please make sure the backend is running.",
    errGeneric: "Something went wrong. Please try again.",
    pleaseWait: "Please wait...",
    errBusinessName: "Business name must be between 2 and 120 characters.",
    businessNameLabel: "Business name",
    businessNamePlace: "e.g. Royal Events Co.",
    businessNameHint: "Shown to customers on your listings. You can change it later in your provider profile.",
  },
  ar: {
    errName: "يجب أن يكون الاسم بين 2 و 60 حرفاً.",
    errEmail: "الرجاء إدخال بريد إلكتروني صحيح.",
    errPassRequired: "الرجاء إدخال كلمة المرور.",
    errPassRules: "كلمة المرور يجب أن تكون 8 أحرف على الأقل وتحتوي على حرف ورقم.",
    errPassTooLong: "كلمة المرور طويلة جداً.",
    errEmailTaken: "يوجد حساب بهذا البريد الإلكتروني. جرّب تسجيل الدخول.",
    errInvalidCredentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    errAccountBlocked: "تم إيقاف هذا الحساب. يرجى التواصل مع دعم PLANNIT.",
    errRateLimited: "محاولات كثيرة جداً. الرجاء الانتظار 15 دقيقة ثم المحاولة مرة أخرى.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
    pleaseWait: "الرجاء الانتظار...",
    errBusinessName: "يجب أن يكون اسم النشاط التجاري بين 2 و 120 حرفاً.",
    businessNameLabel: "اسم النشاط التجاري",
    businessNamePlace: "مثال: شركة رويال للمناسبات",
    businessNameHint: "يظهر للعملاء في إعلاناتك. يمكنك تغييره لاحقاً من ملف مقدّم الخدمة.",
  },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same rules as the backend (validators/auth.validators.js)
const MAX_PASSWORD_BYTES = 72;
const passwordBytes = (value) => new TextEncoder().encode(value).length;

// Business name: required for provider sign-up, 2-120 characters like the backend
const BUSINESS_NAME_MIN = 2;
const BUSINESS_NAME_MAX = 120;

export function validateAuthForm({ mode, accountType = "customer", name, email, password, businessName = "" }) {
  if (mode === "signUp") {
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 60) return "errName";
    if (accountType === "provider") {
      const cleanBusiness = businessName.trim();
      if (cleanBusiness.length < BUSINESS_NAME_MIN || cleanBusiness.length > BUSINESS_NAME_MAX) {
        return "errBusinessName";
      }
    }
  }
  if (!EMAIL_RE.test(email.trim())) return "errEmail";
  if (!password) return "errPassRequired";
  if (passwordBytes(password) > MAX_PASSWORD_BYTES) return "errPassTooLong";
  if (mode === "signUp") {
    const strongEnough = password.length >= 8 && /\p{L}/u.test(password) && /\p{Nd}/u.test(password);
    if (!strongEnough) return "errPassRules";
  }
  return null;
}

export function authText(language) {
  return messages[language] || messages.en;
}

// Maps a backend field name to a validation message key
const FIELD_MESSAGE_KEYS = {
  name: "errName",
  email: "errEmail",
  password: "errPassRules",
  businessName: "errBusinessName",
};

// Set when a session ends because the account was suspended; the login page shows it once.
const SESSION_NOTICE_KEY = "plannit_session_notice";

export function setBlockedNotice() {
  try {
    sessionStorage.setItem(SESSION_NOTICE_KEY, "blocked");
  } catch {
    // Ignore storage errors
  }
}

/** Returns the pending sign-out notice ("blocked" or null) and clears it */
export function takeSessionNotice() {
  try {
    const value = sessionStorage.getItem(SESSION_NOTICE_KEY);
    sessionStorage.removeItem(SESSION_NOTICE_KEY);
    return value;
  } catch {
    return null;
  }
}

/**
 * Converts an ApiError from src/services/http.js into a user-friendly message.
 * @param {{ code?: string, details?: Array<{ field?: string }> }} error
 * @param {"en" | "ar"} language
 */
export function getAuthErrorMessage(error, language) {
  const text = authText(language);

  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return text.errNetwork;
    case "CONFLICT":
      return text.errEmailTaken;
    case "UNAUTHORIZED":
      return text.errInvalidCredentials;
    case "ACCOUNT_BLOCKED":
      return text.errAccountBlocked;
    case "RATE_LIMITED":
      return text.errRateLimited;
    case "VALIDATION_ERROR": {
      const field = Array.isArray(error.details) ? error.details[0]?.field : null;
      const key = FIELD_MESSAGE_KEYS[field];
      return key ? text[key] : text.errGeneric;
    }
    default:
      return text.errGeneric;
  }
}
