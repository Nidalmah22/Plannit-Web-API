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
    errRateLimited: "Too many attempts. Please wait 15 minutes and try again.",
    errNetwork: "Cannot reach the server. Please make sure the backend is running.",
    errGeneric: "Something went wrong. Please try again.",
    pleaseWait: "Please wait...",
  },
  ar: {
    errName: "يجب أن يكون الاسم بين 2 و 60 حرفاً.",
    errEmail: "الرجاء إدخال بريد إلكتروني صحيح.",
    errPassRequired: "الرجاء إدخال كلمة المرور.",
    errPassRules: "كلمة المرور يجب أن تكون 8 أحرف على الأقل وتحتوي على حرف ورقم.",
    errPassTooLong: "كلمة المرور طويلة جداً.",
    errEmailTaken: "يوجد حساب بهذا البريد الإلكتروني. جرّب تسجيل الدخول.",
    errInvalidCredentials: "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
    errRateLimited: "محاولات كثيرة جداً. الرجاء الانتظار 15 دقيقة ثم المحاولة مرة أخرى.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
    pleaseWait: "الرجاء الانتظار...",
  },
};

export function authText(language) {
  return messages[language] || messages.en;
}

// Maps a backend field name to a validation message key
const FIELD_MESSAGE_KEYS = {
  name: "errName",
  email: "errEmail",
  password: "errPassRules",
};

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
