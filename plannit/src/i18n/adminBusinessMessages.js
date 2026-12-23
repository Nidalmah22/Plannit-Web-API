// src/i18n/adminBusinessMessages.js
// Texts (English/Arabic) and helpers for admin-managed businesses: businesses listed by a
// PLANNIT admin with the owner's permission, without a provider account. Also the two
// public texts shown on such a listing (contact directly, website).

import { missingFieldLabel } from "./providerMessages";

export const BUSINESS_FLAGS = ["NO_PHONE", "INVALID_PHONE", "CONFIRM_SERVICE", "CONFIRM_DETAILS"];
export const CONSENT_METHODS = ["IN_PERSON", "PHONE", "WRITTEN", "EMAIL"];
export const DIRECTORY_CITIES = ["Amman", "Irbid"];

const messages = {
  en: {
    navBusinesses: "Businesses",
    title: "Listed businesses",
    subtitle: "Businesses listed by PLANNIT with their owner's permission (no provider account)",
    intro:
      "These businesses have no PLANNIT login. Their listings are shown to customers after approval and work as contact-directly listings: customers call or message the business, and no booking requests are sent until the real owner registers and you transfer the business to their account.",
    searchPlaceholder: "Search by business, listing name or phone",
    all: "All",
    flagged: "Needs review",
    claimed: "Transferred",
    cityAll: "All cities",
    cities: { Amman: "Amman", Irbid: "Irbid" },
    statuses: { DRAFT: "Draft", PENDING: "Pending review", APPROVED: "Approved", REJECTED: "Rejected" },
    noBusinesses: "No businesses match these filters.",
    addBusiness: "Add business",
    openBusiness: "Open",
    flagsCount: (n) => (n === 1 ? "1 flag" : `${n} flags`),
    consentOk: "Permission recorded",
    consentMissing: "No permission recorded",
    paused: "Paused",
    noListing: "No listing",
    back: "Back to businesses",
    notFound: "This business was not found.",
    // Detail
    managedBadge: "Managed by PLANNIT",
    claimedBadge: "Transferred to owner",
    claimedNote: (name, date) => `Transferred to the owner's provider account by ${name} on ${date}. This record is read-only.`,
    detailsHeading: "Business",
    businessName: "Business name",
    phone: "Phone",
    city: "City",
    address: "Address",
    description: "Description",
    sourceHeading: "Source (internal)",
    sourceName: "Source",
    sourceUrl: "Source link",
    notesHeading: "Internal notes",
    noNotes: "No notes.",
    editBusiness: "Edit business",
    consentHeading: "Owner's permission",
    consentMethod: "Method",
    consentDate: "Date",
    consentNote: "Note",
    consentRecordedBy: "Recorded by",
    consentMethods: { IN_PERSON: "In person", PHONE: "By phone", WRITTEN: "In writing", EMAIL: "By email" },
    recordConsent: "Record permission",
    updateConsent: "Update permission",
    flagsHeading: "Review flags",
    flagsNote: "A listing cannot be sent to review or approved while any flag is open.",
    noFlags: "No open flags.",
    flags: {
      NO_PHONE: "No phone number",
      INVALID_PHONE: "Phone number looks invalid",
      CONFIRM_SERVICE: "Confirm the service / category",
      CONFIRM_DETAILS: "Confirm the business details",
    },
    editFlags: "Edit flags",
    listingHeading: "Listing",
    editListing: "Edit listing",
    submitListing: "Send to review",
    openReview: "Approve / reject / pause",
    blockersHeading: "Before this listing can be approved:",
    readyNote: "Ready for review.",
    publicNote: "Shown to customers as a contact-directly listing (no PLANNIT bookings).",
    website: "Website",
    auditHeading: "History",
    noAudit: "No admin actions yet.",
    auditActions: {
      BUSINESS_CREATED: "Business listed",
      BUSINESS_UPDATED: "Updated",
      BUSINESS_CONSENT_RECORDED: "Permission recorded",
      BUSINESS_TRANSFERRED: "Transferred to owner",
    },
    transferHeading: "Transfer to the owner",
    transferIntro:
      "When the real owner has registered a provider account themselves, move this business's listings to that account. Check their identity first (for example by calling the business phone).",
    transfer: "Transfer to owner's account",
    // Forms
    save: "Save",
    saving: "Saving...",
    cancel: "Cancel",
    create: "Create business",
    createTitle: "Add a business",
    createIntro: "Only enter information the owner gave you or agreed to publish. Leave anything unknown empty.",
    editBusinessTitle: "Edit business",
    editListingTitle: "Edit listing",
    consentTitle: "Owner's permission",
    transferTitle: "Transfer to the owner's account",
    category: "Category",
    chooseCategory: "Choose a category",
    titleEn: "Name (English)",
    titleAr: "Name (Arabic)",
    descriptionEn: "Description (English)",
    descriptionAr: "Description (Arabic)",
    area: "Area",
    locationEn: "Address (English)",
    locationAr: "Address (Arabic)",
    pricingType: "Pricing",
    pricingTypes: {
      CUSTOM_QUOTE: "Price on request",
      FIXED: "Fixed price",
      STARTING_FROM: "Starting from",
      PER_HOUR: "Per hour",
      PER_PERSON: "Per person",
    },
    priceAmount: "Price (JOD)",
    priceNote: "Only enter a price the owner confirmed.",
    capacity: "Guest capacity",
    capacityNote: "Only enter a capacity the owner confirmed.",
    contactPhone: "Contact phone",
    whatsappPhone: "WhatsApp (international, e.g. +962 79 123 4567)",
    contactEmail: "Contact email",
    websiteUrl: "Website (https://)",
    providerEmail: "Owner's provider account email",
    reason: "Reason",
    consentNotePlaceholder: "e.g. Permission given in person to the PLANNIT admin.",
    required: "Required",
    toastCreated: "Business created",
    toastSaved: "Saved",
    toastSubmitted: "Listing sent to review",
    toastConsent: "Permission recorded",
    toastTransferred: "Business transferred to its owner",
    // Errors
    errStale: "This was changed after you opened it. It has been reloaded; check it and try again.",
    errClaimed: "This business was already transferred to its owner and can no longer be changed here.",
    errNotProvider: "That account is not a provider account. The owner must register as a provider first.",
    errBlocked: "That account is suspended.",
    errNoAccount: "No account uses this email. The owner must register a provider account first.",
    errMissing: (fields) => `Still needed: ${fields}`,
    errGeneric: "Something went wrong. Please try again.",
    errName: "Enter the name in English or Arabic.",
    errReason: "Enter a reason of at least 5 characters.",
    errEmail: "Enter a valid email address.",
    errDate: "Enter a valid date (not in the future).",
    errCategory: "Choose a category.",
    // Public listing page
    contactDirectlyTitle: "Contact this business directly",
    contactDirectlyBody:
      "This business is listed on PLANNIT with its owner's permission but does not take booking requests here yet. Use the contact details below.",
  },
  ar: {
    navBusinesses: "الأنشطة التجارية",
    title: "الأنشطة المدرجة",
    subtitle: "أنشطة أدرجتها PLANNIT بإذن أصحابها (بدون حساب مزود خدمة)",
    intro:
      "لا تملك هذه الأنشطة حساب دخول في PLANNIT. تظهر إعلاناتها للعملاء بعد الموافقة كإعلانات تواصل مباشر: يتصل العميل بالنشاط أو يراسله، ولا تُرسل طلبات حجز حتى يسجّل المالك الحقيقي وتنقل النشاط إلى حسابه.",
    searchPlaceholder: "ابحث باسم النشاط أو الإعلان أو الهاتف",
    all: "الكل",
    flagged: "تحتاج مراجعة",
    claimed: "منقولة لأصحابها",
    cityAll: "كل المدن",
    cities: { Amman: "عمّان", Irbid: "إربد" },
    statuses: { DRAFT: "مسودة", PENDING: "بانتظار المراجعة", APPROVED: "مقبول", REJECTED: "مرفوض" },
    noBusinesses: "لا توجد أنشطة تطابق هذه الفلاتر.",
    addBusiness: "إضافة نشاط",
    openBusiness: "فتح",
    flagsCount: (n) => (n === 1 ? "ملاحظة واحدة" : `${n} ملاحظات`),
    consentOk: "تم تسجيل الإذن",
    consentMissing: "لم يُسجّل إذن",
    paused: "موقوف مؤقتاً",
    noListing: "لا يوجد إعلان",
    back: "العودة إلى الأنشطة",
    notFound: "لم يتم العثور على هذا النشاط.",
    managedBadge: "تديره PLANNIT",
    claimedBadge: "نُقل إلى المالك",
    claimedNote: (name, date) => `نُقل إلى حساب مزود الخدمة الخاص بالمالك بواسطة ${name} بتاريخ ${date}. هذا السجل للقراءة فقط.`,
    detailsHeading: "النشاط",
    businessName: "اسم النشاط",
    phone: "الهاتف",
    city: "المدينة",
    address: "العنوان",
    description: "الوصف",
    sourceHeading: "المصدر (داخلي)",
    sourceName: "المصدر",
    sourceUrl: "رابط المصدر",
    notesHeading: "ملاحظات داخلية",
    noNotes: "لا توجد ملاحظات.",
    editBusiness: "تعديل النشاط",
    consentHeading: "إذن المالك",
    consentMethod: "الطريقة",
    consentDate: "التاريخ",
    consentNote: "ملاحظة",
    consentRecordedBy: "سجّله",
    consentMethods: { IN_PERSON: "شخصياً", PHONE: "هاتفياً", WRITTEN: "كتابياً", EMAIL: "بالبريد الإلكتروني" },
    recordConsent: "تسجيل الإذن",
    updateConsent: "تحديث الإذن",
    flagsHeading: "ملاحظات المراجعة",
    flagsNote: "لا يمكن إرسال الإعلان للمراجعة أو قبوله ما دامت هناك ملاحظة مفتوحة.",
    noFlags: "لا توجد ملاحظات مفتوحة.",
    flags: {
      NO_PHONE: "لا يوجد رقم هاتف",
      INVALID_PHONE: "رقم الهاتف يبدو غير صحيح",
      CONFIRM_SERVICE: "تأكيد الخدمة / الفئة",
      CONFIRM_DETAILS: "تأكيد بيانات النشاط",
    },
    editFlags: "تعديل الملاحظات",
    listingHeading: "الإعلان",
    editListing: "تعديل الإعلان",
    submitListing: "إرسال للمراجعة",
    openReview: "قبول / رفض / إيقاف",
    blockersHeading: "قبل أن يمكن قبول هذا الإعلان:",
    readyNote: "جاهز للمراجعة.",
    publicNote: "يظهر للعملاء كإعلان تواصل مباشر (بدون حجوزات عبر PLANNIT).",
    website: "الموقع الإلكتروني",
    auditHeading: "السجل",
    noAudit: "لا توجد إجراءات بعد.",
    auditActions: {
      BUSINESS_CREATED: "إدراج النشاط",
      BUSINESS_UPDATED: "تعديل",
      BUSINESS_CONSENT_RECORDED: "تسجيل الإذن",
      BUSINESS_TRANSFERRED: "نقل إلى المالك",
    },
    transferHeading: "النقل إلى المالك",
    transferIntro:
      "عندما يسجّل المالك الحقيقي حساب مزود خدمة بنفسه، انقل إعلانات هذا النشاط إلى ذلك الحساب. تحقّق من هويته أولاً (مثلاً بالاتصال على هاتف النشاط).",
    transfer: "النقل إلى حساب المالك",
    save: "حفظ",
    saving: "جارٍ الحفظ...",
    cancel: "إلغاء",
    create: "إنشاء النشاط",
    createTitle: "إضافة نشاط",
    createIntro: "أدخل فقط المعلومات التي أعطاك إياها المالك أو وافق على نشرها. اترك أي معلومة غير معروفة فارغة.",
    editBusinessTitle: "تعديل النشاط",
    editListingTitle: "تعديل الإعلان",
    consentTitle: "إذن المالك",
    transferTitle: "النقل إلى حساب المالك",
    category: "الفئة",
    chooseCategory: "اختر فئة",
    titleEn: "الاسم (بالإنجليزية)",
    titleAr: "الاسم (بالعربية)",
    descriptionEn: "الوصف (بالإنجليزية)",
    descriptionAr: "الوصف (بالعربية)",
    area: "المنطقة",
    locationEn: "العنوان (بالإنجليزية)",
    locationAr: "العنوان (بالعربية)",
    pricingType: "التسعير",
    pricingTypes: {
      CUSTOM_QUOTE: "السعر عند الطلب",
      FIXED: "سعر ثابت",
      STARTING_FROM: "يبدأ من",
      PER_HOUR: "بالساعة",
      PER_PERSON: "للشخص",
    },
    priceAmount: "السعر (دينار)",
    priceNote: "أدخل فقط سعراً أكّده المالك.",
    capacity: "عدد الضيوف",
    capacityNote: "أدخل فقط سعة أكّدها المالك.",
    contactPhone: "هاتف التواصل",
    whatsappPhone: "واتساب (بالصيغة الدولية، مثل ‎+962 79 123 4567)",
    contactEmail: "بريد التواصل",
    websiteUrl: "الموقع الإلكتروني (https://)",
    providerEmail: "بريد حساب مزود الخدمة الخاص بالمالك",
    reason: "السبب",
    consentNotePlaceholder: "مثال: أُعطي الإذن شخصياً لمسؤول PLANNIT.",
    required: "مطلوب",
    toastCreated: "تم إنشاء النشاط",
    toastSaved: "تم الحفظ",
    toastSubmitted: "أُرسل الإعلان للمراجعة",
    toastConsent: "تم تسجيل الإذن",
    toastTransferred: "تم نقل النشاط إلى مالكه",
    errStale: "تم تغيير هذا بعد فتحه. أُعيد تحميله؛ راجعه وحاول مجدداً.",
    errClaimed: "نُقل هذا النشاط إلى مالكه ولم يعد بالإمكان تعديله من هنا.",
    errNotProvider: "هذا الحساب ليس حساب مزود خدمة. يجب أن يسجّل المالك كمزود خدمة أولاً.",
    errBlocked: "هذا الحساب موقوف.",
    errNoAccount: "لا يوجد حساب بهذا البريد. يجب أن يسجّل المالك حساب مزود خدمة أولاً.",
    errMissing: (fields) => `ما زال مطلوباً: ${fields}`,
    errGeneric: "حدث خطأ. حاول مرة أخرى.",
    errName: "أدخل الاسم بالإنجليزية أو بالعربية.",
    errReason: "أدخل سبباً من 5 أحرف على الأقل.",
    errEmail: "أدخل بريداً إلكترونياً صحيحاً.",
    errDate: "أدخل تاريخاً صحيحاً (ليس في المستقبل).",
    errCategory: "اختر فئة.",
    contactDirectlyTitle: "تواصل مع هذا النشاط مباشرة",
    contactDirectlyBody:
      "هذا النشاط مدرج في PLANNIT بإذن مالكه لكنه لا يستقبل طلبات الحجز هنا بعد. استخدم بيانات التواصل أدناه.",
  },
};

export function businessText(language) {
  return messages[language] || messages.en;
}

/** Label of a field that blocks review (directory standard, consent, flags) */
export function blockerLabel(field, language) {
  const text = businessText(language);
  if (field === "consent") return text.consentMissing;
  if (field === "adminFlags") return text.flagsHeading;
  return missingFieldLabel(field, language);
}

/** Readable message for a failed business API call */
export function getBusinessError(error, language) {
  const text = businessText(language);
  const details = error?.details || {};
  if (details.stale) return { kind: "stale", message: text.errStale };
  if (details.claimed) return { kind: "claimed", message: text.errClaimed };
  if (details.notProvider) return { kind: "notProvider", message: text.errNotProvider };
  if (details.blocked) return { kind: "blocked", message: text.errBlocked };
  if (error?.code === "NOT_FOUND" && /email/i.test(error?.message || "")) return { kind: "noAccount", message: text.errNoAccount };
  if (error?.code === "NOT_FOUND") return { kind: "notFound", message: text.notFound };
  if (error?.code === "VALIDATION_ERROR" && Array.isArray(details) && details.length) {
    const fields = [...new Set(details.map((d) => blockerLabel(d.field, language)))].join(language === "ar" ? "، " : ", ");
    const reviewRule = details.some((d) => d.rule === "required_for_review");
    return { kind: "validation", message: reviewRule ? text.errMissing(fields) : details[0].message || text.errGeneric, details };
  }
  if (error?.code === "CONFLICT" && Array.isArray(details.missing)) {
    return { kind: "missing", message: text.errMissing(details.missing.map((f) => blockerLabel(f, language)).join(", ")) };
  }
  return { kind: "other", message: error?.message || text.errGeneric };
}

export const todayIso = () => new Date().toISOString().slice(0, 10);
