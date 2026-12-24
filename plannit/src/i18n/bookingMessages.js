// src/i18n/bookingMessages.js
// Texts (English/Arabic), client-side validation and error messages for booking requests.
// Validation mirrors backend/validators/booking.validators.js; the backend stays the authority.
// Errors are kept raw in component state and translated when rendering, so switching the
// language also switches the error text.

export const BOOKING_STATUSES = ["PENDING", "ACCEPTED", "DECLINED", "CANCELLED"];

// Same limits as the backend
export const BOOKING_LIMITS = Object.freeze({
  GUESTS_MIN: 1,
  GUESTS_MAX: 100000,
  MESSAGE_MIN: 2,
  MESSAGE_MAX: 1000,
  RESPONSE_MAX: 1000,
  PHONE_MAX: 30,
  MAX_DAYS_AHEAD: 3 * 366,
});

const messages = {
  en: {
    // Request form (listing details page)
    requestBooking: "Request booking",
    requestTitle: "Request a booking",
    requestIntro: "Send your event details to the provider. They will accept or decline your request.",
    eventDateLabel: "Event date",
    guestCountLabel: "Number of guests",
    guestCountHint: (max) => `Up to ${max} guests for this listing.`,
    phoneLabel: "Contact phone",
    optional: "(optional)",
    phoneHint: "Only shared with this provider if you add it. Your account email is never shared.",
    phonePlace: "+962 7X XXX XXXX",
    messageLabel: "Message to the provider",
    messagePlace: "Tell the provider about your event, times and anything you need.",
    sendRequest: "Send request",
    sending: "Sending...",
    cancel: "Cancel",
    close: "Close",
    requestSent: "Booking request sent. You can follow it in My Bookings.",
    viewMyBookings: "View my bookings",
    customersOnly: "Booking requests are sent from customer accounts.",
    sampleTitle: "This is a sample service",
    sampleBody: "Sample services can't be booked. Browse the marketplace and send a real booking request from a listing's page.",
    // My bookings page
    myBookingsTitle: "My Bookings",
    myBookingsSubtitle: "Your booking requests and the providers' replies",
    all: "All",
    loading: "Loading booking requests...",
    loadError: "We couldn't load your booking requests.",
    retry: "Try again",
    emptyAll: "You haven't sent any booking requests yet.",
    emptyStatus: "No requests with this status.",
    browseListings: "Browse listings",
    loadMore: "Load more",
    loadingMore: "Loading...",
    guests: (n) => `${n} guests`,
    sentOn: (date) => `Sent ${date}`,
    yourMessage: "Your message",
    yourPhone: "Phone you shared",
    providerReply: "Provider's reply",
    noReplyYet: "Waiting for the provider's reply.",
    listingRemoved: "This listing has been removed",
    listingUnavailable: "This listing is not available right now",
    viewListing: "View listing",
    cancelRequest: "Cancel request",
    cancelTitle: "Cancel this booking request?",
    cancelBody: (title) => `Your request for "${title}" will be cancelled. This cannot be undone.`,
    cancelAcceptedBody: (title) =>
      `The provider already accepted your request for "${title}". Cancelling cannot be undone.`,
    keepRequest: "Keep request",
    cancelling: "Cancelling...",
    cancelled: "Booking request cancelled.",
    // Provider inbox
    providerTitle: "Booking requests",
    providerLoading: "Loading booking requests...",
    providerLoadError: "We couldn't load your booking requests.",
    providerEmptyAll: "No booking requests yet. Customers' requests for your approved listings will appear here.",
    customer: "Customer",
    customerPhone: "Phone shared by the customer",
    noPhoneShared: "The customer did not share a phone number.",
    customerMessage: "Customer's message",
    yourReply: "Your reply",
    replyLabel: "Reply to the customer",
    replyPlace: "Optional: add a note for the customer.",
    accept: "Accept",
    decline: "Decline",
    accepting: "Accepting...",
    declining: "Declining...",
    acceptTitle: "Accept this booking request?",
    declineTitle: "Decline this booking request?",
    acceptedToast: "Booking request accepted.",
    declinedToast: "Booking request declined.",
    dateRemovedNote: "The event date has passed: this request can only be declined.",
    listingDeletedNote: "You deleted this listing: this request can only be declined.",
    refresh: "Refresh",
    statuses: { PENDING: "Pending", ACCEPTED: "Accepted", DECLINED: "Declined", CANCELLED: "Cancelled" },
    // Validation and errors
    errDate: "Choose a valid event date.",
    errDatePast: "The event date cannot be in the past.",
    errDateFar: "The event date is too far in the future.",
    errGuests: `Enter a whole number of guests between 1 and ${BOOKING_LIMITS.GUESTS_MAX}.`,
    errGuestsCapacity: (max) => `This listing allows at most ${max} guests.`,
    errMessage: `Write a message between ${BOOKING_LIMITS.MESSAGE_MIN} and ${BOOKING_LIMITS.MESSAGE_MAX} characters.`,
    errPhone: "Phone may contain only digits, spaces, +, - and ( ), 3 to 30 characters.",
    errResponse: `Your reply must be at most ${BOOKING_LIMITS.RESPONSE_MAX} characters.`,
    errListingUnavailable: "This listing can no longer be booked.",
    errOwnListing: "You cannot book your own listing.",
    errDuplicate: "You already have an open request for this listing on this date.",
    errLimit: (n) => `You have ${n} pending requests. Cancel one or wait for replies before sending more.`,
    errStatusChanged: (status) =>
      `This request is already ${(messages.en.statuses[status] || status).toLowerCase()}. The list has been refreshed.`,
    errNotFound: "This booking request no longer exists. The list has been refreshed.",
    errDatePassed: "The event date has passed; this request can only be declined.",
    errDateTaken: "This hall already has an accepted booking on that date.",
    errListingDeleted: "The listing was deleted; this request can only be declined.",
    errForbidden: "Your account cannot do this.",
    errSession: "Your session has ended. Please sign in again.",
    errNetwork: "Cannot reach the server. Please check your connection and try again.",
    errRateLimited: "Too many requests. Please wait a moment and try again.",
    errGeneric: "Something went wrong. Please try again.",
  },
  ar: {
    requestBooking: "طلب حجز",
    requestTitle: "طلب حجز",
    requestIntro: "أرسل تفاصيل مناسبتك إلى مقدّم الخدمة، وسيقبل طلبك أو يرفضه.",
    eventDateLabel: "تاريخ المناسبة",
    guestCountLabel: "عدد الضيوف",
    guestCountHint: (max) => `حتى ${max} ضيف لهذا الإعلان.`,
    phoneLabel: "رقم التواصل",
    optional: "(اختياري)",
    phoneHint: "يُشارك مع مقدّم الخدمة فقط إذا أضفته. لا تتم مشاركة بريدك الإلكتروني أبداً.",
    phonePlace: "‎+962 7X XXX XXXX",
    messageLabel: "رسالة إلى مقدّم الخدمة",
    messagePlace: "أخبر مقدّم الخدمة عن مناسبتك والأوقات وأي متطلبات لديك.",
    sendRequest: "إرسال الطلب",
    sending: "جارٍ الإرسال...",
    cancel: "إلغاء",
    close: "إغلاق",
    requestSent: "تم إرسال طلب الحجز. يمكنك متابعته في حجوزاتي.",
    viewMyBookings: "عرض حجوزاتي",
    customersOnly: "تُرسل طلبات الحجز من حسابات العملاء.",
    sampleTitle: "هذه خدمة تجريبية",
    sampleBody: "لا يمكن حجز الخدمات التجريبية. تصفّح السوق وأرسل طلب حجز حقيقي من صفحة الإعلان.",
    myBookingsTitle: "حجوزاتي",
    myBookingsSubtitle: "طلبات الحجز التي أرسلتها وردود مقدّمي الخدمات",
    all: "الكل",
    loading: "جارٍ تحميل طلبات الحجز...",
    loadError: "تعذّر تحميل طلبات الحجز.",
    retry: "حاول مرة أخرى",
    emptyAll: "لم ترسل أي طلب حجز بعد.",
    emptyStatus: "لا توجد طلبات بهذه الحالة.",
    browseListings: "تصفّح الإعلانات",
    loadMore: "عرض المزيد",
    loadingMore: "جارٍ التحميل...",
    guests: (n) => `${n} ضيف`,
    sentOn: (date) => `أُرسل في ${date}`,
    yourMessage: "رسالتك",
    yourPhone: "الرقم الذي شاركته",
    providerReply: "رد مقدّم الخدمة",
    noReplyYet: "بانتظار رد مقدّم الخدمة.",
    listingRemoved: "تم حذف هذا الإعلان",
    listingUnavailable: "هذا الإعلان غير متاح حالياً",
    viewListing: "عرض الإعلان",
    cancelRequest: "إلغاء الطلب",
    cancelTitle: "إلغاء طلب الحجز هذا؟",
    cancelBody: (title) => `سيتم إلغاء طلبك لـ "${title}". لا يمكن التراجع عن ذلك.`,
    cancelAcceptedBody: (title) => `وافق مقدّم الخدمة على طلبك لـ "${title}". لا يمكن التراجع عن الإلغاء.`,
    keepRequest: "الإبقاء على الطلب",
    cancelling: "جارٍ الإلغاء...",
    cancelled: "تم إلغاء طلب الحجز.",
    providerTitle: "طلبات الحجز",
    providerLoading: "جارٍ تحميل طلبات الحجز...",
    providerLoadError: "تعذّر تحميل طلبات الحجز.",
    providerEmptyAll: "لا توجد طلبات حجز بعد. ستظهر هنا طلبات العملاء على إعلاناتك المعتمدة.",
    customer: "العميل",
    customerPhone: "رقم شاركه العميل",
    noPhoneShared: "لم يشارك العميل رقم هاتف.",
    customerMessage: "رسالة العميل",
    yourReply: "ردّك",
    replyLabel: "رد على العميل",
    replyPlace: "اختياري: أضف ملاحظة للعميل.",
    accept: "قبول",
    decline: "رفض",
    accepting: "جارٍ القبول...",
    declining: "جارٍ الرفض...",
    acceptTitle: "قبول طلب الحجز هذا؟",
    declineTitle: "رفض طلب الحجز هذا؟",
    acceptedToast: "تم قبول طلب الحجز.",
    declinedToast: "تم رفض طلب الحجز.",
    dateRemovedNote: "مضى تاريخ المناسبة: يمكن رفض هذا الطلب فقط.",
    listingDeletedNote: "لقد حذفت هذا الإعلان: يمكن رفض هذا الطلب فقط.",
    refresh: "تحديث",
    statuses: { PENDING: "قيد الانتظار", ACCEPTED: "مقبول", DECLINED: "مرفوض", CANCELLED: "ملغى" },
    errDate: "اختر تاريخاً صحيحاً للمناسبة.",
    errDatePast: "لا يمكن أن يكون تاريخ المناسبة في الماضي.",
    errDateFar: "تاريخ المناسبة بعيد جداً.",
    errGuests: `أدخل عدداً صحيحاً من الضيوف بين 1 و ${BOOKING_LIMITS.GUESTS_MAX}.`,
    errGuestsCapacity: (max) => `يسمح هذا الإعلان بحد أقصى ${max} ضيف.`,
    errMessage: `اكتب رسالة بين ${BOOKING_LIMITS.MESSAGE_MIN} و ${BOOKING_LIMITS.MESSAGE_MAX} حرف.`,
    errPhone: "يمكن أن يحتوي الهاتف على أرقام ومسافات و + و - و ( ) فقط، من 3 إلى 30 حرفاً.",
    errResponse: `يجب ألا يزيد ردّك عن ${BOOKING_LIMITS.RESPONSE_MAX} حرف.`,
    errListingUnavailable: "لم يعد بالإمكان حجز هذا الإعلان.",
    errOwnListing: "لا يمكنك حجز إعلانك.",
    errDuplicate: "لديك طلب مفتوح لهذا الإعلان في هذا التاريخ.",
    errLimit: (n) => `لديك ${n} طلبات قيد الانتظار. ألغِ أحدها أو انتظر الردود قبل إرسال المزيد.`,
    errStatusChanged: (status) => `حالة هذا الطلب أصبحت "${messages.ar.statuses[status] || status}". تم تحديث القائمة.`,
    errNotFound: "لم يعد طلب الحجز هذا موجوداً. تم تحديث القائمة.",
    errDatePassed: "مضى تاريخ المناسبة؛ يمكن رفض هذا الطلب فقط.",
    errDateTaken: "هاي القاعة عليها حجز مقبول بنفس اليوم.",
    errListingDeleted: "تم حذف الإعلان؛ يمكن رفض هذا الطلب فقط.",
    errForbidden: "لا يمكن لحسابك القيام بذلك.",
    errSession: "انتهت جلستك. الرجاء تسجيل الدخول مرة أخرى.",
    errNetwork: "تعذّر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى.",
    errRateLimited: "طلبات كثيرة جداً. الرجاء الانتظار قليلاً ثم المحاولة.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
  },
};

export function bookingText(language) {
  return messages[language] || messages.en;
}

/** Status badge colours (light and dark mode) */
export function bookingStatusClass(status) {
  switch (status) {
    case "ACCEPTED":
      return "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300";
    case "DECLINED":
      return "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300";
    case "CANCELLED":
      return "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-purple-200/80";
    default:
      return "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300";
  }
}

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** "YYYY-MM-DD" that is a real calendar day (rejects 2027-02-30) */
export function isCalendarDate(value) {
  if (!DATE_RE.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Today as "YYYY-MM-DD" in UTC (the backend's rule for "not in the past") */
export const todayUtc = (now = new Date()) => now.toISOString().slice(0, 10);

export const maxBookingDate = (now = new Date()) => {
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return new Date(start + BOOKING_LIMITS.MAX_DAYS_AHEAD * DAY_MS).toISOString().slice(0, 10);
};

/** Formats a date-only value ("YYYY-MM-DD") without shifting it by the local time zone */
export function formatEventDate(value, language) {
  if (!value || !DATE_RE.test(value)) return value || "";
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

/** Formats a timestamp (createdAt, respondedAt) in the user's time zone */
export function formatTimestamp(value, language) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en", { dateStyle: "medium" }).format(date);
}

// ---------------------------------------------------------------------------
// Client-side validation (same rules as the backend)
// ---------------------------------------------------------------------------

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const EASTERN_ARABIC = "۰۱۲۳۴۵۶۷۸۹";
/** Arabic-Indic digits -> ASCII digits */
export const toAsciiDigits = (value) =>
  String(value ?? "")
    .replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(EASTERN_ARABIC.indexOf(d)));

const PHONE_RE = /^[0-9+\-() ]{3,30}$/;

export const EMPTY_BOOKING_FORM = Object.freeze({ eventDate: "", guestCount: "", contactPhone: "", message: "" });

/**
 * Validates the request form. Returns { payload, errors } where errors maps a field to a
 * message key (or { key, arg }) and payload is ready for bookingsApi.create.
 */
export function validateBookingForm(form, { listingId, capacity = null, now = new Date() } = {}) {
  const errors = {};

  const eventDate = String(form.eventDate || "").trim();
  if (!isCalendarDate(eventDate)) {
    errors.eventDate = "errDate";
  } else if (eventDate < todayUtc(now)) {
    errors.eventDate = "errDatePast";
  } else if (eventDate > maxBookingDate(now)) {
    errors.eventDate = "errDateFar";
  }

  const guestsText = toAsciiDigits(form.guestCount).trim();
  const guestCount = Number(guestsText);
  if (!/^\d+$/.test(guestsText) || guestCount < BOOKING_LIMITS.GUESTS_MIN || guestCount > BOOKING_LIMITS.GUESTS_MAX) {
    errors.guestCount = "errGuests";
  } else if (capacity != null && guestCount > capacity) {
    errors.guestCount = { key: "errGuestsCapacity", arg: capacity };
  }

  const message = String(form.message || "").trim();
  if (message.length < BOOKING_LIMITS.MESSAGE_MIN || message.length > BOOKING_LIMITS.MESSAGE_MAX) {
    errors.message = "errMessage";
  }

  const phone = toAsciiDigits(form.contactPhone).trim().replace(/\s+/g, " ");
  if (phone && (!PHONE_RE.test(phone) || !/\d/.test(phone))) {
    errors.contactPhone = "errPhone";
  }

  if (Object.keys(errors).length > 0) return { payload: null, errors };
  const payload = { listingId, eventDate, guestCount, message };
  if (phone) payload.contactPhone = phone;
  return { payload, errors };
}

export function validateProviderResponse(value) {
  const text = String(value || "").trim();
  return text.length > BOOKING_LIMITS.RESPONSE_MAX ? "errResponse" : null;
}

/** Turns a validation entry (string key or { key, arg }) into text */
export function fieldMessage(entry, language) {
  if (!entry) return "";
  const text = bookingText(language);
  if (typeof entry === "string") return typeof text[entry] === "function" ? text[entry]() : text[entry] || text.errGeneric;
  const value = text[entry.key];
  return typeof value === "function" ? value(entry.arg) : value || text.errGeneric;
}

// ---------------------------------------------------------------------------
// Backend errors -> { kind, message, fields }
// ---------------------------------------------------------------------------

const FIELD_KEYS = {
  eventDate: "errDate",
  guestCount: "errGuests",
  message: "errMessage",
  contactPhone: "errPhone",
  response: "errResponse",
  listingId: "errListingUnavailable",
};

/**
 * kind: "validation" | "unavailable" | "duplicate" | "limit" | "changed" | "notFound" |
 *       "forbidden" | "session" | "network" | "rateLimited" | "generic"
 * "changed" and "notFound" mean the shown list is stale: callers should reload it.
 * @param {any} error ApiError from services/http.js
 * @param {"en"|"ar"} language
 * @param {{ capacity?: number|null, context?: "create"|"update" }} [options]
 */
export function getBookingError(error, language, { capacity = null, context = "update" } = {}) {
  const text = bookingText(language);
  const result = (kind, message, fields = {}) => ({ kind, message, fields });
  const details = error?.details;

  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return result("network", text.errNetwork);
    case "RATE_LIMITED":
      return result("rateLimited", text.errRateLimited);
    case "UNAUTHORIZED":
      return result("session", text.errSession);
    case "FORBIDDEN":
      return result("forbidden", context === "create" ? text.errOwnListing : text.errForbidden);
    case "NOT_FOUND":
      return context === "create"
        ? result("unavailable", text.errListingUnavailable)
        : result("notFound", text.errNotFound);
    case "VALIDATION_ERROR": {
      const fields = {};
      for (const detail of Array.isArray(details) ? details : []) {
        const field = detail?.field ? String(detail.field).split(".")[0] : null;
        if (!field || fields[field] || !FIELD_KEYS[field]) continue;
        // The capacity rule comes back as a guestCount error
        fields[field] =
          field === "guestCount" && capacity != null && /at most/i.test(detail.message || "")
            ? text.errGuestsCapacity(capacity)
            : text[FIELD_KEYS[field]];
      }
      if (fields.listingId) return result("unavailable", text.errListingUnavailable);
      const first = Object.values(fields)[0];
      return result("validation", first || text.errGeneric, fields);
    }
    case "CONFLICT": {
      if (details?.duplicate) return result("duplicate", text.errDuplicate);
      if (details?.limit) return result("limit", text.errLimit(details.limit));
      if (details?.reason === "DATE_PASSED") return result("changed", text.errDatePassed);
      if (details?.reason === "DATE_TAKEN") return result("changed", text.errDateTaken);
      if (details?.reason === "LISTING_DELETED") return result("changed", text.errListingDeleted);
      if (details?.status) return result("changed", text.errStatusChanged(details.status));
      return result("changed", text.errGeneric);
    }
    default:
      return result("generic", text.errGeneric);
  }
}
