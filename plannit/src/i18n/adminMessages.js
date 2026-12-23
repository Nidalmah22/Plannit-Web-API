// src/i18n/adminMessages.js
// Texts (English/Arabic), rejection-reason validation and error messages for the Admin
// Dashboard. Rules mirror backend/validators/admin.validators.js; the backend is the authority.

export const ADMIN_STATUSES = ["PENDING", "APPROVED", "REJECTED", "DRAFT"];
export const REJECTION_REASON_MIN = 10;
export const REJECTION_REASON_MAX = 1000;
export const ADMIN_PAGE_SIZE = 12;

const messages = {
  en: {
    adminTitle: "Admin",
    adminSubtitle: "PLANNIT administration",
    navReview: "Listings review",
    navBackToApp: "Back to PLANNIT",
    adminBadge: "Administrator",
    logout: "Log out",
    // Queue
    queueTitle: "Listings review",
    queueSubtitle: "Approve or reject services submitted by providers.",
    tabs: { PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected", DRAFT: "Drafts" },
    loading: "Loading…",
    loadError: "Could not load listings.",
    retry: "Try again",
    refresh: "Refresh",
    empty: {
      PENDING: "No listings are waiting for review.",
      APPROVED: "No approved listings yet.",
      REJECTED: "No rejected listings.",
      DRAFT: "No draft listings.",
    },
    emptyHint: "New submissions appear here as soon as providers send them for review.",
    by: (name) => `by ${name}`,
    submittedOn: (date) => `Updated ${date}`,
    reviewedOn: (date) => `Reviewed ${date}`,
    open: "Review",
    view: "View",
    incomplete: (n) => (n === 1 ? "1 required field missing" : `${n} required fields missing`),
    pageOf: (page, total) => `Page ${page} of ${total}`,
    previous: "Previous",
    next: "Next",
    total: (n) => (n === 1 ? "1 listing" : `${n} listings`),
    // Detail
    backToQueue: "Back to review queue",
    statusLabel: "Status",
    status: { DRAFT: "Draft", PENDING: "Pending review", APPROVED: "Approved", REJECTED: "Rejected" },
    availability: "Availability",
    available: "Available",
    paused: "Paused by provider",
    providerHeading: "Provider",
    businessName: "Business",
    accountName: "Account holder",
    reviewHeading: "Review",
    reviewedAt: "Reviewed",
    reviewedBy: "Reviewed by",
    notReviewed: "Not reviewed yet",
    rejectionReason: "Rejection reason",
    previousRejection: "Previous rejection reason",
    submittedAt: "Last updated",
    createdAt: "Created",
    bothLanguages: "Content in both languages",
    english: "English",
    arabic: "Arabic",
    missingHeading: "Missing required fields",
    missingNote: "This listing cannot be approved until the provider completes it. You can reject it with a reason.",
    notPendingNote: (status) => `Only pending listings can be approved or rejected. This listing is ${status.toLowerCase()}.`,
    customerView: "What customers will see",
    // Actions
    approve: "Approve",
    reject: "Reject",
    approving: "Approving…",
    rejecting: "Rejecting…",
    cancel: "Cancel",
    close: "Close",
    approveTitle: "Approve this listing?",
    approveBody: (title) => `"${title}" will become visible to customers in the marketplace.`,
    rejectTitle: "Reject this listing",
    rejectBody: "The provider will see this reason and can fix the listing and submit it again.",
    reasonLabel: "Reason for rejection",
    reasonPlaceholder: "e.g. Please add real photos of the venue and a clearer description of what is included.",
    reasonCount: (n) => `${n}/${REJECTION_REASON_MAX}`,
    approvedToast: "Listing approved",
    rejectedToast: "Listing rejected",
    // Errors
    errReasonRequired: "Please write a reason for the rejection.",
    errReasonShort: `The reason must be at least ${REJECTION_REASON_MIN} characters.`,
    errReasonLong: `The reason must be at most ${REJECTION_REASON_MAX} characters.`,
    errNotPending: "This listing is no longer pending: it was already reviewed or withdrawn. The page has been refreshed.",
    errChanged: "The provider changed this listing after you opened it. The latest version is now shown; please review it again.",
    errIncomplete: "This listing is missing required fields and cannot be approved. Reject it with a reason instead.",
    errNotFound: "This listing no longer exists.",
    errForbidden: "Only administrators can use the admin dashboard.",
    errNetwork: "Cannot reach the server. Make sure the backend is running.",
    errRateLimited: "Too many requests. Please wait a moment and try again.",
    errGeneric: "Something went wrong. Please try again.",
  },
  ar: {
    adminTitle: "الإدارة",
    adminSubtitle: "إدارة PLANNIT",
    navReview: "مراجعة الخدمات",
    navBackToApp: "العودة إلى PLANNIT",
    adminBadge: "مسؤول النظام",
    logout: "تسجيل الخروج",
    queueTitle: "مراجعة الخدمات",
    queueSubtitle: "اقبل أو ارفض الخدمات التي أرسلها مزوّدو الخدمات.",
    tabs: { PENDING: "قيد المراجعة", APPROVED: "مقبولة", REJECTED: "مرفوضة", DRAFT: "مسودات" },
    loading: "جارٍ التحميل…",
    loadError: "تعذّر تحميل الخدمات.",
    retry: "إعادة المحاولة",
    refresh: "تحديث",
    empty: {
      PENDING: "لا توجد خدمات بانتظار المراجعة.",
      APPROVED: "لا توجد خدمات مقبولة بعد.",
      REJECTED: "لا توجد خدمات مرفوضة.",
      DRAFT: "لا توجد مسودات.",
    },
    emptyHint: "تظهر الطلبات الجديدة هنا فور إرسالها من مزوّدي الخدمات للمراجعة.",
    by: (name) => `من ${name}`,
    submittedOn: (date) => `آخر تحديث ${date}`,
    reviewedOn: (date) => `روجعت في ${date}`,
    open: "مراجعة",
    view: "عرض",
    incomplete: (n) => (n === 1 ? "ينقصها حقل مطلوب واحد" : n === 2 ? "ينقصها حقلان مطلوبان" : `ينقصها ${n} حقول مطلوبة`),
    pageOf: (page, total) => `صفحة ${page} من ${total}`,
    previous: "السابق",
    next: "التالي",
    total: (n) => (n === 1 ? "خدمة واحدة" : `${n} خدمات`),
    backToQueue: "العودة إلى قائمة المراجعة",
    statusLabel: "الحالة",
    status: { DRAFT: "مسودة", PENDING: "قيد المراجعة", APPROVED: "مقبولة", REJECTED: "مرفوضة" },
    availability: "التوفر",
    available: "متاحة",
    paused: "أوقفها المزوّد مؤقتاً",
    providerHeading: "مزوّد الخدمة",
    businessName: "النشاط التجاري",
    accountName: "صاحب الحساب",
    reviewHeading: "المراجعة",
    reviewedAt: "تاريخ المراجعة",
    reviewedBy: "راجعها",
    notReviewed: "لم تتم مراجعتها بعد",
    rejectionReason: "سبب الرفض",
    previousRejection: "سبب الرفض السابق",
    submittedAt: "آخر تحديث",
    createdAt: "تاريخ الإنشاء",
    bothLanguages: "المحتوى باللغتين",
    english: "الإنجليزية",
    arabic: "العربية",
    missingHeading: "حقول مطلوبة ناقصة",
    missingNote: "لا يمكن قبول هذه الخدمة حتى يكملها المزوّد. يمكنك رفضها مع ذكر السبب.",
    notPendingNote: (status) => `يمكن قبول أو رفض الخدمات قيد المراجعة فقط. حالة هذه الخدمة: ${status}.`,
    customerView: "ما سيراه العملاء",
    approve: "قبول",
    reject: "رفض",
    approving: "جارٍ القبول…",
    rejecting: "جارٍ الرفض…",
    cancel: "إلغاء",
    close: "إغلاق",
    approveTitle: "قبول هذه الخدمة؟",
    approveBody: (title) => `ستظهر «${title}» للعملاء في السوق.`,
    rejectTitle: "رفض هذه الخدمة",
    rejectBody: "سيرى المزوّد هذا السبب ويمكنه تعديل الخدمة وإرسالها مرة أخرى.",
    reasonLabel: "سبب الرفض",
    reasonPlaceholder: "مثال: الرجاء إضافة صور حقيقية للقاعة ووصف أوضح لما تتضمنه الخدمة.",
    reasonCount: (n) => `${n}/${REJECTION_REASON_MAX}`,
    approvedToast: "تم قبول الخدمة",
    rejectedToast: "تم رفض الخدمة",
    errReasonRequired: "الرجاء كتابة سبب الرفض.",
    errReasonShort: `يجب ألا يقل السبب عن ${REJECTION_REASON_MIN} أحرف.`,
    errReasonLong: `يجب ألا يتجاوز السبب ${REJECTION_REASON_MAX} حرف.`,
    errNotPending: "هذه الخدمة لم تعد قيد المراجعة: تمت مراجعتها أو سحبها. تم تحديث الصفحة.",
    errChanged: "عدّل المزوّد هذه الخدمة بعد أن فتحتها. تُعرض الآن أحدث نسخة، الرجاء مراجعتها مرة أخرى.",
    errIncomplete: "هذه الخدمة تنقصها حقول مطلوبة ولا يمكن قبولها. ارفضها مع ذكر السبب.",
    errNotFound: "هذه الخدمة لم تعد موجودة.",
    errForbidden: "لوحة الإدارة متاحة للمسؤولين فقط.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errRateLimited: "طلبات كثيرة جداً. الرجاء الانتظار قليلاً ثم المحاولة مرة أخرى.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
  },
};

export function adminText(language) {
  return messages[language] || messages.en;
}

/** Client-side check of a rejection reason (same limits as the backend). Returns a message key or null. */
export function validateRejectionReason(raw) {
  const reason = String(raw ?? "").trim();
  if (!reason) return { reason, errorKey: "errReasonRequired" };
  if (reason.length < REJECTION_REASON_MIN) return { reason, errorKey: "errReasonShort" };
  if (reason.length > REJECTION_REASON_MAX) return { reason, errorKey: "errReasonLong" };
  return { reason, errorKey: null };
}

/**
 * Converts an ApiError (src/services/http.js) from the admin API into
 * { message, field, kind }:
 *   field: "reason" for rejection-reason validation errors, otherwise null
 *   kind:  "notPending" | "changed" | "incomplete" | "notFound" | "forbidden" | "other",
 *          so the page knows whether to reload the listing.
 * Backend validation messages are shown as sent in English; Arabic uses translated texts.
 */
export function getAdminError(error, language) {
  const text = adminText(language);
  const result = (message, kind = "other", field = null) => ({ message, field, kind });
  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return result(text.errNetwork);
    case "FORBIDDEN":
      return result(text.errForbidden, "forbidden");
    case "NOT_FOUND":
      return result(text.errNotFound, "notFound");
    case "RATE_LIMITED":
      return result(text.errRateLimited);
    case "CONFLICT": {
      const details = error.details || {};
      if (details.stale) return result(text.errChanged, "changed");
      if (Array.isArray(details.missing)) return result(text.errIncomplete, "incomplete");
      if (details.status) return result(text.errNotPending, "notPending");
      return result(text.errChanged, "changed");
    }
    case "VALIDATION_ERROR": {
      const detail = Array.isArray(error.details) ? error.details.find((d) => d?.field === "reason") : null;
      if (detail) {
        const backendMessage = String(detail.message || "");
        const key = /at most/i.test(backendMessage)
          ? "errReasonLong"
          : /at least/i.test(backendMessage)
          ? "errReasonShort"
          : "errReasonRequired";
        return result(language === "ar" || !backendMessage ? text[key] : backendMessage, "other", "reason");
      }
      return result(language === "ar" ? text.errGeneric : error.message || text.errGeneric);
    }
    default:
      return result(text.errGeneric);
  }
}
