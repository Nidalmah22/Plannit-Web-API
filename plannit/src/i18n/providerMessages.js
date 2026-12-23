// src/i18n/providerMessages.js
// Texts (English/Arabic), client-side validation and error messages for the Provider Studio
// and the public listing page. Validation mirrors backend/validators/provider.validators.js
// and backend/services/listingRules.js; the backend stays the authority.

import { formatMoney, normalizeAmountInput, validateAmount } from "../utils/money";
import { isGoogleMapsUrl, isValidLatitude, isValidLongitude } from "../utils/listingLinks";

export const LISTING_STATUSES = ["DRAFT", "PENDING", "APPROVED", "REJECTED"];
export const LISTING_CURRENCY = "JOD";
// Same list as the backend (budget.validators.js); JOD is the default
export const LISTING_CURRENCIES = ["JOD", "USD", "EUR", "SAR", "AED"];
export const PRICING_TYPES = ["FIXED", "STARTING_FROM", "PER_HOUR", "PER_PERSON", "CUSTOM_QUOTE"];

// Jordan's governorates. The English name is the stored value (consistent search);
// the Arabic name is shown in Arabic.
export const GOVERNORATES = [
  { value: "Amman", ar: "عمّان" },
  { value: "Irbid", ar: "إربد" },
  { value: "Zarqa", ar: "الزرقاء" },
  { value: "Balqa", ar: "البلقاء" },
  { value: "Madaba", ar: "مادبا" },
  { value: "Mafraq", ar: "المفرق" },
  { value: "Jerash", ar: "جرش" },
  { value: "Ajloun", ar: "عجلون" },
  { value: "Karak", ar: "الكرك" },
  { value: "Tafilah", ar: "الطفيلة" },
  { value: "Ma'an", ar: "معان" },
  { value: "Aqaba", ar: "العقبة" },
];

// Same limits as the backend
export const LIMITS = Object.freeze({
  BUSINESS_NAME_MIN: 2,
  BUSINESS_NAME_MAX: 120,
  PROFILE_DESCRIPTION_MAX: 2000,
  CITY_MIN: 2,
  CITY_MAX: 80,
  ADDRESS_MAX: 200,
  PHONE_MAX: 30,
  EMAIL_MAX: 254,
  TITLE_MIN: 2,
  TITLE_MAX: 120,
  DESCRIPTION_MIN: 20, // required length to submit for review
  DESCRIPTION_MAX: 2000,
  AREA_MIN: 2,
  AREA_MAX: 120,
  LOCATION_MAX: 160,
  LANDMARK_MAX: 160,
  MAP_URL_MAX: 1000,
  CAPACITY_MIN: 1,
  CAPACITY_MAX: 100000,
  IMAGES_MIN: 1, // required to submit for review
  IMAGES_MAX: 10,
  IMAGE_URL_MAX: 1000,
});

const messages = {
  en: {
    // Dashboard
    statTotal: "My listings",
    statPending: "Pending review",
    statApproved: "Approved",
    listingsTab: "My Services",
    requestsDemoNote: "Booking requests are sample data for now. Real requests are coming in a later update.",
    loading: "Loading…",
    loadError: "Could not load your services.",
    retry: "Try again",
    emptyTitle: "No services yet",
    emptyBody: "Add your first service. It stays a draft that customers can't see until you submit it and it is approved.",
    // Profile
    profileHeading: "Business profile",
    editProfile: "Edit profile",
    profileLoadError: "Could not load your business profile.",
    profileFormTitle: "Edit business profile",
    businessName: "Business name",
    businessDescription: "About your business",
    businessPhone: "Business phone",
    businessCity: "City",
    businessAddress: "Address",
    profileSaved: "Business profile saved",
    noProfileDetails: "Add your phone, city and a short description so customers know you better.",
    // Statuses
    status: {
      DRAFT: "Draft",
      PENDING: "Pending review",
      APPROVED: "Approved",
      REJECTED: "Rejected",
    },
    statusHint: {
      DRAFT: "Drafts are not public: customers can't see them. PLANNIT administrators may view drafts. Submit it for review when it is ready.",
      PENDING: "Waiting for review by the PLANNIT team.",
      APPROVED: "Approved by the PLANNIT team.",
      REJECTED: "Not approved. Edit it and submit it again.",
    },
    rejectionReasonLabel: "Feedback from the PLANNIT team",
    resubmit: "Resubmit for review",
    available: "Available",
    paused: "Paused",
    incomplete: "Incomplete",
    missingCount: (n) => (n === 1 ? "1 required field missing" : `${n} required fields missing`),
    readyForReview: "Ready to submit",
    completeIt: "Complete details",
    // Card actions
    edit: "Edit",
    delete: "Delete",
    preview: "Preview",
    submit: "Submit for review",
    submitting: "Submitting…",
    pause: "Pause",
    activate: "Activate",
    upToGuests: (n) => `Up to ${n} guests`,
    imageCount: (n) => (n === 1 ? "1 image" : `${n} images`),
    // Pricing
    pricingTypes: {
      FIXED: "Fixed price",
      STARTING_FROM: "Starting from",
      PER_HOUR: "Per hour",
      PER_PERSON: "Per person",
      CUSTOM_QUOTE: "Custom quote",
    },
    pricingTypeHints: {
      FIXED: "One price for the whole service.",
      STARTING_FROM: "Your lowest price; the final price depends on the options.",
      PER_HOUR: "Price for one hour of service.",
      PER_PERSON: "Price per guest.",
      CUSTOM_QUOTE: "No public price: customers contact you for a quote.",
    },
    priceFrom: (amount) => `From ${amount}`,
    pricePerHour: (amount) => `${amount} / hour`,
    pricePerPerson: (amount) => `${amount} / person`,
    priceOnRequest: "Price on request",
    // Form
    createTitle: "Add a service",
    editTitle: "Edit service",
    requiredLegend: "Fields marked * are needed to submit for review. You can save a draft at any time.",
    sectionBasics: "Basic details",
    sectionLocation: "Location",
    sectionPricing: "Pricing",
    sectionCapacity: "Capacity",
    sectionContact: "Contact methods",
    sectionImages: "Images",
    sectionAvailability: "Availability",
    category: "Category",
    categoryPlace: "Choose a category",
    categoriesLoading: "Loading categories…",
    categoriesError: "Could not load categories.",
    titleEn: "Service name (English)",
    titleAr: "Service name (Arabic)",
    descriptionEn: "Description (English)",
    descriptionAr: "Description (Arabic)",
    descriptionHint: `At least ${LIMITS.DESCRIPTION_MIN} characters: what is included, style, highlights.`,
    city: "City / governorate",
    cityPlace: "Choose a governorate",
    area: "Area / neighborhood",
    areaPlace: "e.g. Khalda, Abdoun",
    streetEn: "Street address (English)",
    streetAr: "Street address (Arabic)",
    landmark: "Nearby landmark",
    landmarkPlace: "e.g. Next to City Mall",
    mapUrl: "Google Maps link",
    mapUrlHint: "In Google Maps, open your business, tap Share, copy the link and paste it here.",
    latitude: "Latitude",
    longitude: "Longitude",
    coordinatesHint: "Optional: exact coordinates show a map preview on your listing.",
    useLinkCoords: "Take coordinates from the link",
    useMyLocation: "Use my current location",
    locating: "Locating…",
    locationFailed: "Could not get your location. Check the browser permission or enter it manually.",
    noCoordsInLink: "This link has no coordinates (short links don't). Use your location or enter them manually.",
    pricingType: "Pricing type",
    priceAmount: "Amount",
    currency: "Currency",
    capacity: "Maximum guest capacity",
    capacityOptional: "Capacity (guests)",
    capacityVenueHint: "Required for halls and venues.",
    contactHint: "Add at least one way for customers to reach you. Only these details are shown on your listing.",
    contactPhone: "Phone number",
    whatsappPhone: "WhatsApp number",
    whatsappPlace: "+962 79 123 4567",
    contactEmail: "Email address",
    imagesHint: "Paste https:// links to your photos (up to 10). The first one is the cover. At least one is needed to submit.",
    imagePlace: "https://…",
    addImage: "Add image link",
    removeImage: "Remove image",
    coverImage: "Cover",
    availableToggle: "Available for booking",
    optional: "(optional)",
    approvedEditNote: "This service is approved. Saving changes sends it back for review, so all required fields must stay filled in.",
    pendingEditNote: "This service is waiting for review. All required fields must stay filled in.",
    rejectedEditNote: "This service was not approved. Fix it, then submit it for review again.",
    saveDraft: "Save as draft",
    saveAndSubmit: "Save & submit for review",
    saveChanges: "Save changes",
    saving: "Saving…",
    cancel: "Cancel",
    close: "Close",
    // Toasts
    draftSaved: "Saved as draft",
    submitted: "Submitted for review",
    saved: "Changes saved",
    savedBackToReview: "Changes saved. The service is back in review.",
    deleted: "Service deleted",
    pausedToast: "Service paused",
    activatedToast: "Service activated",
    submitAfterSaveFailed: "Saved as draft, but submitting for review failed. Try submitting again.",
    // Delete dialog
    deleteTitle: "Delete this service?",
    deleteBody: (name) => `"${name}" and its images will be permanently deleted.`,
    deleting: "Deleting…",
    // Listing details (public page and provider preview)
    previewTitle: "Preview",
    previewNote: "This is how customers will see your service once the PLANNIT team approves it.",
    aboutService: "About this service",
    locationHeading: "Location",
    mapPreview: "Map preview",
    openInMaps: "Open in Google Maps",
    contactHeading: "Contact the provider",
    call: "Call",
    whatsapp: "WhatsApp",
    email: "Email",
    byProvider: (name) => `By ${name}`,
    capacityLabel: "Capacity",
    priceLabel: "Price",
    landmarkLabel: "Landmark",
    noContact: "No contact details yet.",
    listingNotFound: "This service is not available.",
    listingNotFoundBody: "It may have been removed, paused, or not approved yet.",
    back: "Back",
    photoOf: (title, n) => `${title}, photo ${n}`,
    // Validation / API errors
    errCategory: "Please choose a category.",
    errName: "Enter the service name in English or Arabic.",
    errTitleEn: `English name must be ${LIMITS.TITLE_MIN}–${LIMITS.TITLE_MAX} characters.`,
    errTitleAr: `Arabic name must be ${LIMITS.TITLE_MIN}–${LIMITS.TITLE_MAX} characters.`,
    errTitleEnRequired: "The English service name is required.",
    errTitleArRequired: "The Arabic service name is required.",
    errDescription: `Descriptions can be at most ${LIMITS.DESCRIPTION_MAX} characters.`,
    errDescriptionEnRequired: `Write an English description of at least ${LIMITS.DESCRIPTION_MIN} characters.`,
    errDescriptionArRequired: `Write an Arabic description of at least ${LIMITS.DESCRIPTION_MIN} characters.`,
    errCity: "Choose a city / governorate.",
    errArea: `Area must be ${LIMITS.AREA_MIN}–${LIMITS.AREA_MAX} characters.`,
    errAreaRequired: "Enter the area / neighborhood.",
    errLocation: `The street address can be at most ${LIMITS.LOCATION_MAX} characters.`,
    errLandmark: `The landmark can be at most ${LIMITS.LANDMARK_MAX} characters.`,
    errMapUrl: "Paste a valid https:// Google Maps link (google.com/maps, maps.app.goo.gl…).",
    errLatitude: "Latitude must be a number between -90 and 90.",
    errLongitude: "Longitude must be a number between -180 and 180.",
    errCoordsPair: "Enter both latitude and longitude, or leave both empty.",
    errPricingType: "Choose a pricing type.",
    errAmountRequired: "Please enter a price.",
    errAmountFormat: "Enter a positive amount with up to 2 decimals.",
    errAmountZero: "The price must be greater than 0.",
    errCurrency: "Choose a supported currency.",
    errPriceRange: "The “From” price cannot be higher than the “To” price.",
    errCapacity: `Capacity must be a whole number from ${LIMITS.CAPACITY_MIN} to ${LIMITS.CAPACITY_MAX}.`,
    errCapacityRequired: "Enter the maximum number of guests (required for venues).",
    errPhone: "Phone may contain only digits, spaces, +, - and ( ), 3 to 30 characters.",
    errWhatsapp: "Enter the WhatsApp number in international format, e.g. +962 79 123 4567.",
    errEmail: "Please enter a valid email address.",
    errContactRequired: "Add at least one contact method: phone, WhatsApp or email.",
    errImageUrl: "Each image must be a valid https:// link.",
    errImageDup: "The same image link is listed twice.",
    errImagesMax: `You can add at most ${LIMITS.IMAGES_MAX} images.`,
    errImagesRequired: "Add at least one image link.",
    errReviewIncomplete: "Complete the highlighted fields before submitting for review.",
    errStayComplete: "This service is in review: required fields can't be left empty.",
    errBusinessName: `Business name must be ${LIMITS.BUSINESS_NAME_MIN}–${LIMITS.BUSINESS_NAME_MAX} characters.`,
    errProfileDescription: `The description can be at most ${LIMITS.PROFILE_DESCRIPTION_MAX} characters.`,
    errAddress: `Address can be at most ${LIMITS.ADDRESS_MAX} characters.`,
    errProfileCity: `City can be at most ${LIMITS.CITY_MAX} characters.`,
    errNoChanges: "Nothing to save.",
    errNotFound: "This service no longer exists. The list has been refreshed.",
    errNotProvider: "Only provider accounts can use the Provider Studio.",
    errConflict: "This action is not possible for the service in its current status.",
    errNetwork: "Cannot reach the server. Make sure the backend is running.",
    errRateLimited: "Too many requests. Please wait a moment and try again.",
    errTooLarge: "The service details are too long. Please shorten them.",
    errGeneric: "Something went wrong. Please try again.",
  },
  ar: {
    statTotal: "خدماتي",
    statPending: "قيد المراجعة",
    statApproved: "مقبولة",
    listingsTab: "خدماتي",
    requestsDemoNote: "طلبات الحجز حالياً بيانات تجريبية. الطلبات الحقيقية قادمة في تحديث لاحق.",
    loading: "جارٍ التحميل…",
    loadError: "تعذّر تحميل خدماتك.",
    retry: "إعادة المحاولة",
    emptyTitle: "لا توجد خدمات بعد",
    emptyBody: "أضف خدمتك الأولى. تبقى مسودة لا يراها العملاء حتى ترسلها للمراجعة وتتم الموافقة عليها.",
    profileHeading: "الملف التجاري",
    editProfile: "تعديل الملف",
    profileLoadError: "تعذّر تحميل ملفك التجاري.",
    profileFormTitle: "تعديل الملف التجاري",
    businessName: "اسم النشاط التجاري",
    businessDescription: "نبذة عن نشاطك",
    businessPhone: "هاتف النشاط",
    businessCity: "المدينة",
    businessAddress: "العنوان",
    profileSaved: "تم حفظ الملف التجاري",
    noProfileDetails: "أضف رقم الهاتف والمدينة ونبذة قصيرة ليتعرّف عليك العملاء.",
    status: {
      DRAFT: "مسودة",
      PENDING: "قيد المراجعة",
      APPROVED: "مقبولة",
      REJECTED: "مرفوضة",
    },
    statusHint: {
      DRAFT: "المسودات غير منشورة: لا يراها العملاء. قد يطّلع عليها مسؤولو PLANNIT. أرسلها للمراجعة عندما تكون جاهزة.",
      PENDING: "بانتظار مراجعة فريق PLANNIT.",
      APPROVED: "تمت الموافقة عليها من فريق PLANNIT.",
      REJECTED: "لم تتم الموافقة. عدّلها وأرسلها للمراجعة مرة أخرى.",
    },
    rejectionReasonLabel: "ملاحظات فريق PLANNIT",
    resubmit: "إعادة الإرسال للمراجعة",
    available: "متاحة",
    paused: "متوقفة مؤقتاً",
    incomplete: "غير مكتملة",
    missingCount: (n) => (n === 1 ? "ينقصها حقل مطلوب واحد" : n === 2 ? "ينقصها حقلان مطلوبان" : `ينقصها ${n} حقول مطلوبة`),
    readyForReview: "جاهزة للإرسال",
    completeIt: "أكمل التفاصيل",
    edit: "تعديل",
    delete: "حذف",
    preview: "معاينة",
    submit: "إرسال للمراجعة",
    submitting: "جارٍ الإرسال…",
    pause: "إيقاف مؤقت",
    activate: "تفعيل",
    upToGuests: (n) => `حتى ${n} ضيف`,
    imageCount: (n) => (n === 1 ? "صورة واحدة" : `${n} صور`),
    pricingTypes: {
      FIXED: "سعر ثابت",
      STARTING_FROM: "يبدأ من",
      PER_HOUR: "بالساعة",
      PER_PERSON: "للشخص",
      CUSTOM_QUOTE: "عرض سعر حسب الطلب",
    },
    pricingTypeHints: {
      FIXED: "سعر واحد للخدمة كاملة.",
      STARTING_FROM: "أقل سعر لديك؛ السعر النهائي يعتمد على الخيارات.",
      PER_HOUR: "سعر ساعة واحدة من الخدمة.",
      PER_PERSON: "السعر لكل ضيف.",
      CUSTOM_QUOTE: "لا يظهر سعر: يتواصل معك العملاء للحصول على عرض سعر.",
    },
    priceFrom: (amount) => `يبدأ من ${amount}`,
    pricePerHour: (amount) => `${amount} / للساعة`,
    pricePerPerson: (amount) => `${amount} / للشخص`,
    priceOnRequest: "السعر عند الطلب",
    createTitle: "إضافة خدمة",
    editTitle: "تعديل الخدمة",
    requiredLegend: "الحقول المميزة بـ * مطلوبة للإرسال للمراجعة. يمكنك الحفظ كمسودة في أي وقت.",
    sectionBasics: "المعلومات الأساسية",
    sectionLocation: "الموقع",
    sectionPricing: "التسعير",
    sectionCapacity: "السعة",
    sectionContact: "وسائل التواصل",
    sectionImages: "الصور",
    sectionAvailability: "التوفر",
    category: "الفئة",
    categoryPlace: "اختر الفئة",
    categoriesLoading: "جارٍ تحميل الفئات…",
    categoriesError: "تعذّر تحميل الفئات.",
    titleEn: "اسم الخدمة (بالإنجليزية)",
    titleAr: "اسم الخدمة (بالعربية)",
    descriptionEn: "الوصف (بالإنجليزية)",
    descriptionAr: "الوصف (بالعربية)",
    descriptionHint: `${LIMITS.DESCRIPTION_MIN} حرفاً على الأقل: ما تتضمنه الخدمة، الأسلوب، المميزات.`,
    city: "المدينة / المحافظة",
    cityPlace: "اختر المحافظة",
    area: "المنطقة / الحي",
    areaPlace: "مثال: خلدا، عبدون",
    streetEn: "عنوان الشارع (بالإنجليزية)",
    streetAr: "عنوان الشارع (بالعربية)",
    landmark: "معلم قريب",
    landmarkPlace: "مثال: بجانب سيتي مول",
    mapUrl: "رابط خرائط Google",
    mapUrlHint: "افتح نشاطك في خرائط Google، اضغط مشاركة، انسخ الرابط والصقه هنا.",
    latitude: "خط العرض",
    longitude: "خط الطول",
    coordinatesHint: "اختياري: الإحداثيات الدقيقة تعرض معاينة للخريطة في صفحة خدمتك.",
    useLinkCoords: "استخدم الإحداثيات من الرابط",
    useMyLocation: "استخدم موقعي الحالي",
    locating: "جارٍ تحديد الموقع…",
    locationFailed: "تعذّر تحديد موقعك. تحقق من إذن المتصفح أو أدخل الإحداثيات يدوياً.",
    noCoordsInLink: "هذا الرابط لا يحتوي على إحداثيات (الروابط المختصرة لا تحتويها). استخدم موقعك أو أدخلها يدوياً.",
    pricingType: "نوع التسعير",
    priceAmount: "المبلغ",
    currency: "العملة",
    capacity: "الحد الأقصى لعدد الضيوف",
    capacityOptional: "السعة (عدد الضيوف)",
    capacityVenueHint: "مطلوبة للقاعات والأماكن.",
    contactHint: "أضف وسيلة تواصل واحدة على الأقل. تظهر هذه التفاصيل فقط في صفحة خدمتك.",
    contactPhone: "رقم الهاتف",
    whatsappPhone: "رقم واتساب",
    whatsappPlace: "+962 79 123 4567",
    contactEmail: "البريد الإلكتروني",
    imagesHint: "الصق روابط https:// لصورك (حتى 10 صور). الصورة الأولى هي الغلاف. صورة واحدة على الأقل مطلوبة للإرسال.",
    imagePlace: "https://…",
    addImage: "إضافة رابط صورة",
    removeImage: "إزالة الصورة",
    coverImage: "الغلاف",
    availableToggle: "متاحة للحجز",
    optional: "(اختياري)",
    approvedEditNote: "هذه الخدمة مقبولة. حفظ التعديلات يعيدها للمراجعة، لذا يجب أن تبقى كل الحقول المطلوبة مكتملة.",
    pendingEditNote: "هذه الخدمة بانتظار المراجعة. يجب أن تبقى كل الحقول المطلوبة مكتملة.",
    rejectedEditNote: "لم تتم الموافقة على هذه الخدمة. عدّلها ثم أرسلها للمراجعة مرة أخرى.",
    saveDraft: "حفظ كمسودة",
    saveAndSubmit: "حفظ وإرسال للمراجعة",
    saveChanges: "حفظ التعديلات",
    saving: "جارٍ الحفظ…",
    cancel: "إلغاء",
    close: "إغلاق",
    draftSaved: "تم الحفظ كمسودة",
    submitted: "تم الإرسال للمراجعة",
    saved: "تم حفظ التعديلات",
    savedBackToReview: "تم حفظ التعديلات. عادت الخدمة للمراجعة.",
    deleted: "تم حذف الخدمة",
    pausedToast: "تم إيقاف الخدمة مؤقتاً",
    activatedToast: "تم تفعيل الخدمة",
    submitAfterSaveFailed: "تم الحفظ كمسودة، لكن تعذّر الإرسال للمراجعة. حاول الإرسال مرة أخرى.",
    deleteTitle: "حذف هذه الخدمة؟",
    deleteBody: (name) => `سيتم حذف «${name}» وصورها نهائياً.`,
    deleting: "جارٍ الحذف…",
    previewTitle: "معاينة",
    previewNote: "هكذا سيرى العملاء خدمتك بعد موافقة فريق PLANNIT عليها.",
    aboutService: "عن الخدمة",
    locationHeading: "الموقع",
    mapPreview: "معاينة الخريطة",
    openInMaps: "افتح في خرائط Google",
    contactHeading: "تواصل مع مزوّد الخدمة",
    call: "اتصال",
    whatsapp: "واتساب",
    email: "بريد إلكتروني",
    byProvider: (name) => `من ${name}`,
    capacityLabel: "السعة",
    priceLabel: "السعر",
    landmarkLabel: "معلم قريب",
    noContact: "لا توجد وسائل تواصل بعد.",
    listingNotFound: "هذه الخدمة غير متاحة.",
    listingNotFoundBody: "ربما تم حذفها أو إيقافها مؤقتاً أو لم تتم الموافقة عليها بعد.",
    back: "رجوع",
    photoOf: (title, n) => `${title}، صورة ${n}`,
    errCategory: "الرجاء اختيار الفئة.",
    errName: "أدخل اسم الخدمة بالإنجليزية أو بالعربية.",
    errTitleEn: `يجب أن يكون الاسم بالإنجليزية من ${LIMITS.TITLE_MIN} إلى ${LIMITS.TITLE_MAX} حرفاً.`,
    errTitleAr: `يجب أن يكون الاسم بالعربية من ${LIMITS.TITLE_MIN} إلى ${LIMITS.TITLE_MAX} حرفاً.`,
    errTitleEnRequired: "اسم الخدمة بالإنجليزية مطلوب.",
    errTitleArRequired: "اسم الخدمة بالعربية مطلوب.",
    errDescription: `يجب ألا يتجاوز الوصف ${LIMITS.DESCRIPTION_MAX} حرف.`,
    errDescriptionEnRequired: `اكتب وصفاً بالإنجليزية لا يقل عن ${LIMITS.DESCRIPTION_MIN} حرفاً.`,
    errDescriptionArRequired: `اكتب وصفاً بالعربية لا يقل عن ${LIMITS.DESCRIPTION_MIN} حرفاً.`,
    errCity: "اختر المدينة / المحافظة.",
    errArea: `يجب أن تكون المنطقة من ${LIMITS.AREA_MIN} إلى ${LIMITS.AREA_MAX} حرفاً.`,
    errAreaRequired: "أدخل المنطقة / الحي.",
    errLocation: `يجب ألا يتجاوز عنوان الشارع ${LIMITS.LOCATION_MAX} حرفاً.`,
    errLandmark: `يجب ألا يتجاوز المعلم القريب ${LIMITS.LANDMARK_MAX} حرفاً.`,
    errMapUrl: "الصق رابط خرائط Google صحيحاً يبدأ بـ https:// (google.com/maps أو maps.app.goo.gl…).",
    errLatitude: "خط العرض يجب أن يكون رقماً بين ‎-90 و 90.",
    errLongitude: "خط الطول يجب أن يكون رقماً بين ‎-180 و 180.",
    errCoordsPair: "أدخل خط العرض وخط الطول معاً، أو اتركهما فارغين.",
    errPricingType: "اختر نوع التسعير.",
    errAmountRequired: "الرجاء إدخال السعر.",
    errAmountFormat: "أدخل مبلغاً موجباً بخانتين عشريتين كحد أقصى.",
    errAmountZero: "يجب أن يكون السعر أكبر من صفر.",
    errCurrency: "اختر عملة مدعومة.",
    errPriceRange: "لا يمكن أن يكون سعر «من» أعلى من سعر «إلى».",
    errCapacity: `يجب أن تكون السعة رقماً صحيحاً من ${LIMITS.CAPACITY_MIN} إلى ${LIMITS.CAPACITY_MAX}.`,
    errCapacityRequired: "أدخل الحد الأقصى لعدد الضيوف (مطلوب للقاعات والأماكن).",
    errPhone: "رقم الهاتف يقبل الأرقام والمسافات و+ و- و() فقط، من 3 إلى 30 خانة.",
    errWhatsapp: "أدخل رقم واتساب بالصيغة الدولية، مثال: ‎+962 79 123 4567.",
    errEmail: "الرجاء إدخال بريد إلكتروني صحيح.",
    errContactRequired: "أضف وسيلة تواصل واحدة على الأقل: هاتف أو واتساب أو بريد إلكتروني.",
    errImageUrl: "يجب أن يكون كل رابط صورة رابط https:// صحيحاً.",
    errImageDup: "رابط الصورة نفسه مكرر.",
    errImagesMax: `يمكنك إضافة ${LIMITS.IMAGES_MAX} صور كحد أقصى.`,
    errImagesRequired: "أضف رابط صورة واحدة على الأقل.",
    errReviewIncomplete: "أكمل الحقول المحددة قبل الإرسال للمراجعة.",
    errStayComplete: "هذه الخدمة قيد المراجعة: لا يمكن ترك الحقول المطلوبة فارغة.",
    errBusinessName: `يجب أن يكون اسم النشاط من ${LIMITS.BUSINESS_NAME_MIN} إلى ${LIMITS.BUSINESS_NAME_MAX} حرفاً.`,
    errProfileDescription: `يجب ألا تتجاوز النبذة ${LIMITS.PROFILE_DESCRIPTION_MAX} حرف.`,
    errAddress: `يجب ألا يتجاوز العنوان ${LIMITS.ADDRESS_MAX} حرفاً.`,
    errProfileCity: `يجب ألا تتجاوز المدينة ${LIMITS.CITY_MAX} حرفاً.`,
    errNoChanges: "لا يوجد ما يمكن حفظه.",
    errNotFound: "هذه الخدمة لم تعد موجودة. تم تحديث القائمة.",
    errNotProvider: "استوديو المزوّدين متاح لحسابات مزوّدي الخدمات فقط.",
    errConflict: "لا يمكن تنفيذ هذا الإجراء على الخدمة في حالتها الحالية.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errRateLimited: "طلبات كثيرة جداً. الرجاء الانتظار قليلاً ثم المحاولة مرة أخرى.",
    errTooLarge: "تفاصيل الخدمة طويلة جداً. الرجاء اختصارها.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
  },
};

export function providerText(language) {
  return messages[language] || messages.en;
}

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

export const categoryName = (category, language) =>
  category ? (language === "ar" ? category.nameAr : category.nameEn) || category.nameEn : "";

/** Category-specific requirements sent by the backend (GET /api/categories) */
export const categoryRequirements = (category) => ({ capacity: false, ...(category?.requirements || {}) });

export const listingTitle = (listing, language) =>
  (language === "ar" ? listing.titleAr || listing.titleEn : listing.titleEn || listing.titleAr) || "—";

export function governorateName(city, language) {
  if (!city) return "";
  const known = GOVERNORATES.find((g) => g.value === city);
  return known && language === "ar" ? known.ar : city;
}

/** Short location for cards: "Area, City" */
export const listingLocation = (listing, language) =>
  [listing.area, governorateName(listing.city, language)].filter(Boolean).join(language === "ar" ? "، " : ", ") || "—";

/** Full address for the details page: street, area, city */
export function listingAddress(listing, language) {
  const street = language === "ar" ? listing.locationAr || listing.locationEn : listing.locationEn || listing.locationAr;
  return [street, listing.area, governorateName(listing.city, language)]
    .filter(Boolean)
    .join(language === "ar" ? "، " : ", ");
}

export function listingPrice(listing, language) {
  const text = providerText(language);
  const currency = listing.currency || LISTING_CURRENCY;
  const money = (amount) => formatMoney(amount, currency, language);

  if (listing.pricingType === "CUSTOM_QUOTE") return text.pricingTypes.CUSTOM_QUOTE;
  if (listing.pricingType && listing.priceAmount) {
    const amount = money(listing.priceAmount);
    switch (listing.pricingType) {
      case "STARTING_FROM":
        return text.priceFrom(amount);
      case "PER_HOUR":
        return text.pricePerHour(amount);
      case "PER_PERSON":
        return text.pricePerPerson(amount);
      default:
        return amount;
    }
  }
  // Listings saved before pricing types existed
  if (listing.priceMin && listing.priceMax) return `${money(listing.priceMin)} – ${money(listing.priceMax)}`;
  if (listing.priceAmount) return money(listing.priceAmount);
  if (listing.priceMin) return text.priceFrom(money(listing.priceMin));
  return text.priceOnRequest;
}

// ---------------------------------------------------------------------------
// Client-side validation (same rules as the backend)
// ---------------------------------------------------------------------------

const PHONE_RE = /^[0-9+\-() ]{3,30}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

const lengthBetween = (value, min, max) => value.length >= min && value.length <= max;

function validatePhone(raw) {
  const value = raw.trim().replace(/\s+/g, " ");
  if (!value) return { value: null };
  if (!PHONE_RE.test(value) || !/\d/.test(value)) return { errorKey: "errPhone" };
  return { value };
}

// International format: "+" or "00", then 8–15 digits (same rule as the backend)
function validateWhatsapp(raw) {
  const value = normalizeDigits(raw).trim().replace(/\s+/g, " ");
  if (!value) return { value: null };
  if (!/^(\+|00)[0-9\-() ]+$/.test(value)) return { errorKey: "errWhatsapp" };
  const digits = value.replace(/^00/, "").replace(/\D/g, "");
  if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) return { errorKey: "errWhatsapp" };
  return { value: value.startsWith("00") ? `+${value.slice(2)}` : value };
}

function validateEmail(raw) {
  const value = raw.trim().toLowerCase();
  if (!value) return { value: null };
  if (value.length > LIMITS.EMAIL_MAX || !EMAIL_RE.test(value)) return { errorKey: "errEmail" };
  return { value };
}

// Arabic-Indic digits -> ASCII digits (keeps every other character)
function normalizeDigits(value) {
  return String(value ?? "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

// "" -> null, a decimal number in range -> number (6 decimals), otherwise NaN
function parseCoordinate(raw, isValid) {
  const text = normalizeDigits(raw).replace(/٫/g, ".").replace(/[−–]/g, "-").trim();
  if (text === "") return null;
  if (!/^-?\d{1,3}(\.\d+)?$/.test(text)) return NaN;
  const value = Number(text);
  return isValid(value) ? Math.round(value * 1e6) / 1e6 : NaN;
}

/** Empty listing form, or a form filled from an existing listing */
export function listingToForm(listing) {
  // Listings from before pricing types: a range is shown as "starting from" its minimum
  const legacyAmount = listing?.priceAmount || listing?.priceMin || "";
  const pricingType =
    listing?.pricingType || (listing ? (legacyAmount ? (listing.priceMin ? "STARTING_FROM" : "FIXED") : "") : "");
  return {
    categoryId: listing?.category?.id || "",
    titleEn: listing?.titleEn || "",
    titleAr: listing?.titleAr || "",
    descriptionEn: listing?.descriptionEn || "",
    descriptionAr: listing?.descriptionAr || "",
    city: listing?.city || "",
    area: listing?.area || "",
    locationEn: listing?.locationEn || "",
    locationAr: listing?.locationAr || "",
    landmark: listing?.landmark || "",
    mapUrl: listing?.mapUrl || "",
    latitude: listing?.latitude != null ? String(listing.latitude) : "",
    longitude: listing?.longitude != null ? String(listing.longitude) : "",
    pricingType,
    priceAmount: legacyAmount,
    currency: listing?.currency || LISTING_CURRENCY,
    capacity: listing?.capacity != null ? String(listing.capacity) : "",
    contactPhone: listing?.contactPhone || "",
    whatsappPhone: listing?.whatsappPhone || "",
    contactEmail: listing?.contactEmail || "",
    isAvailable: listing ? listing.isAvailable : true,
    images: listing?.images?.length ? listing.images.map((image) => image.url) : [""],
  };
}

// Display order of the form fields (the first invalid one is focused)
export const LISTING_FIELD_ORDER = [
  "categoryId",
  "titleEn",
  "titleAr",
  "descriptionEn",
  "descriptionAr",
  "city",
  "area",
  "locationEn",
  "locationAr",
  "landmark",
  "mapUrl",
  "latitude",
  "longitude",
  "pricingType",
  "priceAmount",
  "currency",
  "capacity",
  "contact",
  "contactPhone",
  "whatsappPhone",
  "contactEmail",
  "images",
];

/**
 * Validates the listing form.
 * mode "draft":  only a category and a name are needed; every value entered must be valid.
 * mode "review": also every field required to submit for review (or to keep a listing
 *                that is already in review complete).
 * @returns {{ errors: Record<string,string>, payload: object|null }}
 *   errors maps a form field to a message key; payload is ready for the API when valid.
 */
export function validateListingForm(form, { categories = [], mode = "draft" } = {}) {
  const errors = {};
  const review = mode === "review";
  const trim = (field) => String(form[field] ?? "").trim();
  const category = categories.find((c) => c.id === form.categoryId);

  // ---- Basics ----
  if (!form.categoryId || (categories.length > 0 && !category)) errors.categoryId = "errCategory";

  const titleEn = trim("titleEn");
  const titleAr = trim("titleAr");
  if (titleEn && !lengthBetween(titleEn, LIMITS.TITLE_MIN, LIMITS.TITLE_MAX)) errors.titleEn = "errTitleEn";
  else if (!titleEn && review) errors.titleEn = "errTitleEnRequired";
  if (titleAr && !lengthBetween(titleAr, LIMITS.TITLE_MIN, LIMITS.TITLE_MAX)) errors.titleAr = "errTitleAr";
  else if (!titleAr && review) errors.titleAr = "errTitleArRequired";
  if (!titleEn && !titleAr && !errors.titleEn) errors.titleEn = "errName";

  for (const [field, requiredKey] of [
    ["descriptionEn", "errDescriptionEnRequired"],
    ["descriptionAr", "errDescriptionArRequired"],
  ]) {
    const value = trim(field);
    if (value.length > LIMITS.DESCRIPTION_MAX) errors[field] = "errDescription";
    else if (review && value.length < LIMITS.DESCRIPTION_MIN) errors[field] = requiredKey;
  }

  // ---- Location ----
  const city = trim("city");
  if (city && !lengthBetween(city, LIMITS.CITY_MIN, LIMITS.CITY_MAX)) errors.city = "errCity";
  else if (!city && review) errors.city = "errCity";

  const area = trim("area");
  if (area && !lengthBetween(area, LIMITS.AREA_MIN, LIMITS.AREA_MAX)) errors.area = "errArea";
  else if (!area && review) errors.area = "errAreaRequired";

  if (trim("locationEn").length > LIMITS.LOCATION_MAX) errors.locationEn = "errLocation";
  if (trim("locationAr").length > LIMITS.LOCATION_MAX) errors.locationAr = "errLocation";
  if (trim("landmark").length > LIMITS.LANDMARK_MAX) errors.landmark = "errLandmark";

  const mapUrl = trim("mapUrl");
  if (mapUrl && (mapUrl.length > LIMITS.MAP_URL_MAX || !isGoogleMapsUrl(mapUrl))) errors.mapUrl = "errMapUrl";

  const latitude = parseCoordinate(form.latitude, isValidLatitude);
  const longitude = parseCoordinate(form.longitude, isValidLongitude);
  if (Number.isNaN(latitude)) errors.latitude = "errLatitude";
  if (Number.isNaN(longitude)) errors.longitude = "errLongitude";
  if (!errors.latitude && !errors.longitude && (latitude === null) !== (longitude === null)) {
    errors[latitude === null ? "latitude" : "longitude"] = "errCoordsPair";
  }

  // ---- Pricing ----
  const pricingType = PRICING_TYPES.includes(form.pricingType) ? form.pricingType : null;
  if (form.pricingType && !pricingType) errors.pricingType = "errPricingType";
  else if (!pricingType && review) errors.pricingType = "errPricingType";

  let priceAmount = null;
  if (pricingType !== "CUSTOM_QUOTE") {
    const raw = normalizeAmountInput(form.priceAmount);
    if (raw !== "" || (review && pricingType)) {
      const result = validateAmount(form.priceAmount, { allowZero: false });
      if (result.errorKey) errors.priceAmount = result.errorKey;
      else priceAmount = result.value;
    }
  }
  if (!LISTING_CURRENCIES.includes(form.currency)) errors.currency = "errCurrency";

  // ---- Capacity (required for some categories, e.g. venues) ----
  let capacity = null;
  const capacityText = normalizeAmountInput(form.capacity);
  if (capacityText !== "") {
    const value = /^\d+$/.test(capacityText) ? Number(capacityText) : NaN;
    if (!Number.isInteger(value) || value < LIMITS.CAPACITY_MIN || value > LIMITS.CAPACITY_MAX) {
      errors.capacity = "errCapacity";
    } else {
      capacity = value;
    }
  } else if (review && categoryRequirements(category).capacity) {
    errors.capacity = "errCapacityRequired";
  }

  // ---- Contact: at least one method to submit ----
  const phone = validatePhone(form.contactPhone);
  if (phone.errorKey) errors.contactPhone = phone.errorKey;
  const whatsapp = validateWhatsapp(form.whatsappPhone);
  if (whatsapp.errorKey) errors.whatsappPhone = whatsapp.errorKey;
  const email = validateEmail(form.contactEmail);
  if (email.errorKey) errors.contactEmail = email.errorKey;
  const hasContact = [form.contactPhone, form.whatsappPhone, form.contactEmail].some((v) => String(v).trim());
  if (review && !hasContact) errors.contact = "errContactRequired";

  // ---- Images: https links, unique, 1 to 10 (at least 1 to submit) ----
  const images = form.images.map((url) => url.trim()).filter(Boolean);
  if (images.length > LIMITS.IMAGES_MAX) errors.images = "errImagesMax";
  else if (images.some((url) => url.length > LIMITS.IMAGE_URL_MAX || !isHttpsUrl(url))) errors.images = "errImageUrl";
  else if (new Set(images).size !== images.length) errors.images = "errImageDup";
  else if (review && images.length < LIMITS.IMAGES_MIN) errors.images = "errImagesRequired";

  if (Object.keys(errors).length > 0) return { errors, payload: null };

  const orNull = (field) => trim(field) || null;
  return {
    errors,
    payload: {
      categoryId: form.categoryId,
      titleEn: titleEn || null,
      titleAr: titleAr || null,
      descriptionEn: orNull("descriptionEn"),
      descriptionAr: orNull("descriptionAr"),
      city: city || null,
      area: area || null,
      locationEn: orNull("locationEn"),
      locationAr: orNull("locationAr"),
      landmark: orNull("landmark"),
      mapUrl: mapUrl || null,
      latitude,
      longitude,
      pricingType,
      priceAmount,
      // The form uses one amount + a pricing type; an old price range is replaced by it
      priceMin: null,
      priceMax: null,
      currency: form.currency,
      capacity,
      contactPhone: phone.value,
      whatsappPhone: whatsapp.value,
      contactEmail: email.value,
      isAvailable: Boolean(form.isAvailable),
      images,
    },
  };
}

export const profileToForm = (profile) => ({
  businessName: profile?.businessName || "",
  description: profile?.description || "",
  phone: profile?.phone || "",
  city: profile?.city || "",
  address: profile?.address || "",
});

/** Validates the business profile form; returns only the fields that changed. */
export function validateProfileForm(form, profile) {
  const errors = {};
  const businessName = form.businessName.trim();
  if (!lengthBetween(businessName, LIMITS.BUSINESS_NAME_MIN, LIMITS.BUSINESS_NAME_MAX)) {
    errors.businessName = "errBusinessName";
  }
  const description = form.description.trim();
  if (description.length > LIMITS.PROFILE_DESCRIPTION_MAX) errors.description = "errProfileDescription";
  const city = form.city.trim();
  if (city.length > LIMITS.CITY_MAX) errors.city = "errProfileCity";
  const address = form.address.trim();
  if (address.length > LIMITS.ADDRESS_MAX) errors.address = "errAddress";
  const phone = validatePhone(form.phone);
  if (phone.errorKey) errors.phone = phone.errorKey;

  if (Object.keys(errors).length > 0) return { errors, patch: null };

  const next = {
    businessName,
    description: description || null,
    phone: phone.value,
    city: city || null,
    address: address || null,
  };
  const patch = {};
  for (const [field, value] of Object.entries(next)) {
    if ((profile?.[field] ?? null) !== value) patch[field] = value;
  }
  return { errors, patch };
}

// ---------------------------------------------------------------------------
// API errors
// ---------------------------------------------------------------------------

// Backend validation field -> message key (profile and listing forms)
const FIELD_MESSAGE_KEYS = {
  categoryId: "errCategory",
  titleEn: "errTitleEn",
  titleAr: "errTitleAr",
  descriptionEn: "errDescription",
  descriptionAr: "errDescription",
  city: "errCity",
  area: "errArea",
  locationEn: "errLocation",
  locationAr: "errLocation",
  landmark: "errLandmark",
  mapUrl: "errMapUrl",
  latitude: "errLatitude",
  longitude: "errLongitude",
  pricingType: "errPricingType",
  priceAmount: "errAmountFormat",
  priceMin: "errPriceRange",
  priceMax: "errAmountFormat",
  currency: "errCurrency",
  capacity: "errCapacity",
  contactPhone: "errPhone",
  whatsappPhone: "errWhatsapp",
  contactEmail: "errEmail",
  images: "errImageUrl",
  businessName: "errBusinessName",
  description: "errProfileDescription",
  phone: "errPhone",
  address: "errAddress",
};

// Backend "required_for_review" field -> message key
const REQUIRED_MESSAGE_KEYS = {
  categoryId: "errCategory",
  titleEn: "errTitleEnRequired",
  titleAr: "errTitleArRequired",
  descriptionEn: "errDescriptionEnRequired",
  descriptionAr: "errDescriptionArRequired",
  city: "errCity",
  area: "errAreaRequired",
  pricingType: "errPricingType",
  priceAmount: "errAmountRequired",
  capacity: "errCapacityRequired",
  contact: "errContactRequired",
  images: "errImagesRequired",
};

/**
 * Converts an ApiError (src/services/http.js) into { message, field, fields }.
 * field names the first form field to highlight (or null); fields maps every reported
 * field to its message. 401 never reaches here: http.js logs the user out automatically.
 */
export function getProviderError(error, language) {
  const text = providerText(language);
  const plain = (message) => ({ message, field: null, fields: {} });
  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return plain(text.errNetwork);
    case "NOT_FOUND":
      return plain(text.errNotFound);
    case "FORBIDDEN":
      return plain(text.errNotProvider);
    case "CONFLICT":
      return plain(error.message && language !== "ar" ? error.message : text.errConflict);
    case "RATE_LIMITED":
      return plain(text.errRateLimited);
    case "VALIDATION_ERROR": {
      const details = Array.isArray(error.details) ? error.details : [];
      const fields = {};
      let reviewRule = false;
      for (const detail of details) {
        const field = detail?.field ? String(detail.field).split(".")[0] : null;
        if (!field || fields[field]) continue;
        const isRequired = detail.rule === "required_for_review";
        reviewRule = reviewRule || isRequired;
        const key = isRequired ? REQUIRED_MESSAGE_KEYS[field] : FIELD_MESSAGE_KEYS[field];
        if (key) fields[field] = text[key];
      }
      const first = LISTING_FIELD_ORDER.find((f) => fields[f]) || Object.keys(fields)[0] || null;
      const message = reviewRule ? text.errReviewIncomplete : first ? fields[first] : text.errGeneric;
      return { message, field: first, fields };
    }
    default:
      if (error?.status === 413) return plain(text.errTooLarge);
      return plain(text.errGeneric);
  }
}

/** Message for one field listed in listing.completeness.missing (dashboard hints) */
export function missingFieldLabel(field, language) {
  const text = providerText(language);
  const labels = {
    categoryId: text.category,
    titleEn: text.titleEn,
    titleAr: text.titleAr,
    descriptionEn: text.descriptionEn,
    descriptionAr: text.descriptionAr,
    city: text.city,
    area: text.area,
    pricingType: text.pricingType,
    priceAmount: text.priceLabel,
    capacity: text.capacity,
    contact: text.sectionContact,
    images: text.sectionImages,
  };
  return labels[field] || field;
}
