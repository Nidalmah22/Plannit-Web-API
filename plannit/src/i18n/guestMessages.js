// src/i18n/guestMessages.js
// Bilingual text for the Guests tab (summary, filters, guest list, form, errors).
// Kept separate from translations.js so existing translations stay untouched.
// Layout direction (RTL for Arabic, LTR for English) is applied by LanguageContext;
// this file only holds the text.

// Must match the RsvpStatus enum in the backend (validators/guests.validators.js)
export const RSVP_STATUSES = ["ACCEPTED", "PENDING", "DECLINED"]; // display order
export const DEFAULT_RSVP_STATUS = "PENDING";
export const MAX_PLUS_ONES = 20;

// Arabic guest count with the correct plural form: ضيف واحد / ضيفان / 3 ضيوف / 11 ضيفاً
function arabicGuests(n) {
  if (n === 0) return "لا يوجد ضيوف";
  if (n === 1) return "ضيف واحد";
  if (n === 2) return "ضيفان";
  if (n >= 3 && n <= 10) return `${n} ضيوف`;
  return `${n} ضيفاً`;
}

// Arabic companion count: مرافق واحد / مرافقان / 3 مرافقين / 11 مرافقاً
function arabicPlusOnes(n) {
  if (n === 1) return "مرافق واحد";
  if (n === 2) return "مرافقان";
  if (n >= 3 && n <= 10) return `${n} مرافقين`;
  return `${n} مرافقاً`;
}

const messages = {
  en: {
    // Stats
    statTotal: "Total",
    statAccepted: "Accepted",
    statPending: "Pending",
    statDeclined: "Declined",
    statExpected: "Expected attendees",
    statExpectedHint: (guests, plusOnes) =>
      `${guests} accepted + ${plusOnes} plus-one${plusOnes === 1 ? "" : "s"}`,
    responseRate: (p) => `${p}% response rate`,
    // Header
    guestsTitle: "Guests",
    guestCount: (n) => (n === 1 ? "1 guest" : `${n} guests`),
    addGuest: "Add guest",
    // Search and filters
    searchPlace: "Search by name, email or phone",
    searchLabel: "Search guests",
    clearSearch: "Clear search",
    filterAll: "All",
    rsvpFilterLabel: "Filter by RSVP status",
    // RSVP
    rsvpLabel: "RSVP status",
    rsvp: {
      ACCEPTED: "Accepted",
      PENDING: "Pending",
      DECLINED: "Declined",
    },
    rsvpChangeLabel: (name) => `RSVP status for ${name}`,
    // Guest row
    plusOnesBadge: (n) => `+${n}`,
    plusOnesTitle: (n) => (n === 1 ? "1 plus-one" : `${n} plus-ones`),
    noContact: "No contact details",
    edit: "Edit",
    delete: "Delete",
    // Form
    formAddTitle: "Add a guest",
    formEditTitle: "Edit guest",
    nameLabel: "Full name",
    namePlace: "e.g. Sara Ahmed",
    emailLabel: "Email",
    emailPlace: "name@example.com",
    phoneLabel: "Phone",
    phonePlace: "+962 7 9000 0000",
    plusOnesLabel: "Plus-ones",
    plusOnesHint: `Companions coming with this guest (0 to ${MAX_PLUS_ONES})`,
    optional: "(optional)",
    cancel: "Cancel",
    save: "Save",
    saving: "Saving...",
    // Delete
    deleteTitle: "Remove this guest?",
    deleteDesc: (name) => `"${name}" will be permanently removed from this event's guest list. This cannot be undone.`,
    deleteConfirm: "Yes, remove",
    deleting: "Removing...",
    // Toasts
    toastAdded: "Guest added",
    toastUpdated: "Guest updated",
    toastDeleted: "Guest removed",
    toastRsvp: (status) => `RSVP set to ${status}`,
    // States
    loading: "Loading guests...",
    searching: "Searching...",
    retry: "Try again",
    emptyTitle: "No guests yet",
    emptyDesc: "Add your first guest to start building your guest list and tracking RSVPs.",
    emptyFilteredTitle: "No guests match your search",
    emptyFilteredDesc: "Try another search or filter, or add a new guest.",
    dismiss: "Dismiss",
    // Validation and errors
    errName: "Please enter the guest's name (up to 100 characters).",
    errEmail: "Please enter a valid email address.",
    errPhone: "Phone may contain only digits, spaces, +, - and ( ), 3 to 30 characters.",
    errPlusOnes: `Plus-ones must be a whole number from 0 to ${MAX_PLUS_ONES}.`,
    errRsvp: "Please choose an RSVP status.",
    errSearch: "Search must be 100 characters or fewer.",
    errEmailDuplicate: "A guest with this email is already on this event's guest list.",
    errEventNotFound: "This event was not found. It may have been deleted.",
    errGuestNotFound: "This guest was not found. They may have been removed.",
    errNetwork: "Cannot reach the server. Please make sure the backend is running.",
    errRateLimited: "Too many requests. Please wait a moment and try again.",
    errGeneric: "Something went wrong. Please try again.",
  },
  ar: {
    // Stats
    statTotal: "الإجمالي",
    statAccepted: "المؤكدون",
    statPending: "بانتظار الرد",
    statDeclined: "المعتذرون",
    statExpected: "الحضور المتوقع",
    statExpectedHint: (guests, plusOnes) => `${guests} مؤكد + ${plusOnes} مرافق`,
    responseRate: (p) => `نسبة الرد ${p}%`,
    // Header
    guestsTitle: "الضيوف",
    guestCount: (n) => arabicGuests(n),
    addGuest: "إضافة ضيف",
    // Search and filters
    searchPlace: "ابحث بالاسم أو البريد أو الهاتف",
    searchLabel: "البحث في الضيوف",
    clearSearch: "مسح البحث",
    filterAll: "الكل",
    rsvpFilterLabel: "التصفية حسب حالة الرد",
    // RSVP
    rsvpLabel: "حالة الرد",
    rsvp: {
      ACCEPTED: "مؤكد",
      PENDING: "بانتظار الرد",
      DECLINED: "معتذر",
    },
    rsvpChangeLabel: (name) => `حالة رد ${name}`,
    // Guest row
    plusOnesBadge: (n) => `+${n}`,
    plusOnesTitle: (n) => arabicPlusOnes(n),
    noContact: "لا توجد بيانات تواصل",
    edit: "تعديل",
    delete: "حذف",
    // Form
    formAddTitle: "إضافة ضيف",
    formEditTitle: "تعديل الضيف",
    nameLabel: "الاسم الكامل",
    namePlace: "مثال: سارة أحمد",
    emailLabel: "البريد الإلكتروني",
    emailPlace: "name@example.com",
    phoneLabel: "رقم الهاتف",
    phonePlace: "+962 7 9000 0000",
    plusOnesLabel: "عدد المرافقين",
    plusOnesHint: `الأشخاص القادمون مع هذا الضيف (من 0 إلى ${MAX_PLUS_ONES})`,
    optional: "(اختياري)",
    cancel: "إلغاء",
    save: "حفظ",
    saving: "جارٍ الحفظ...",
    // Delete
    deleteTitle: "إزالة هذا الضيف؟",
    deleteDesc: (name) => `سيتم حذف "${name}" نهائياً من قائمة ضيوف هذه المناسبة. لا يمكن التراجع عن ذلك.`,
    deleteConfirm: "نعم، أزِل",
    deleting: "جارٍ الإزالة...",
    // Toasts
    toastAdded: "تمت إضافة الضيف",
    toastUpdated: "تم تحديث بيانات الضيف",
    toastDeleted: "تمت إزالة الضيف",
    toastRsvp: (status) => `تم تغيير حالة الرد إلى: ${status}`,
    // States
    loading: "جارٍ تحميل الضيوف...",
    searching: "جارٍ البحث...",
    retry: "حاول مرة أخرى",
    emptyTitle: "لا يوجد ضيوف بعد",
    emptyDesc: "أضف أول ضيف لتبدأ بإعداد قائمة الضيوف ومتابعة الردود.",
    emptyFilteredTitle: "لا يوجد ضيوف مطابقون لبحثك",
    emptyFilteredDesc: "جرّب بحثاً أو فلتراً آخر، أو أضف ضيفاً جديداً.",
    dismiss: "إغلاق",
    // Validation and errors
    errName: "الرجاء إدخال اسم الضيف (حتى 100 حرف).",
    errEmail: "الرجاء إدخال بريد إلكتروني صحيح.",
    errPhone: "يجب أن يحتوي رقم الهاتف على أرقام ومسافات و + و - و ( ) فقط، من 3 إلى 30 خانة.",
    errPlusOnes: `يجب أن يكون عدد المرافقين رقماً صحيحاً من 0 إلى ${MAX_PLUS_ONES}.`,
    errRsvp: "الرجاء اختيار حالة الرد.",
    errSearch: "يجب ألا يتجاوز البحث 100 حرف.",
    errEmailDuplicate: "يوجد ضيف بهذا البريد الإلكتروني في قائمة ضيوف هذه المناسبة.",
    errEventNotFound: "لم يتم العثور على هذه المناسبة. ربما تم حذفها.",
    errGuestNotFound: "لم يتم العثور على هذا الضيف. ربما تمت إزالته.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errRateLimited: "طلبات كثيرة جداً. الرجاء الانتظار قليلاً ثم المحاولة مرة أخرى.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
  },
};

export function guestText(language) {
  return messages[language] || messages.en;
}

// Maps a backend validation field to a message key
const FIELD_MESSAGE_KEYS = {
  name: "errName",
  email: "errEmail",
  phone: "errPhone",
  plusOnes: "errPlusOnes",
  rsvpStatus: "errRsvp",
  rsvp: "errRsvp",
  search: "errSearch",
};

// True when the backend rejected a duplicate email (HTTP 409)
export function isDuplicateEmailError(error) {
  return error?.status === 409 || error?.code === "CONFLICT";
}

/**
 * Converts an ApiError (src/services/http.js) into a user-friendly message.
 * 401 errors log the user out automatically in http.js.
 */
export function getGuestErrorMessage(error, language) {
  const text = guestText(language);

  if (isDuplicateEmailError(error)) return text.errEmailDuplicate;

  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return text.errNetwork;
    case "NOT_FOUND":
      return /guest/i.test(error.message || "") ? text.errGuestNotFound : text.errEventNotFound;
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
