// src/i18n/eventMessages.js
// Bilingual text for the Events feature (pages, form, errors).
// Kept separate from translations.js so existing translations stay untouched.

// Must match the EventType enum in the backend (prisma/schema.prisma)
export const EVENT_TYPES = ["WEDDING", "ENGAGEMENT", "GRADUATION", "BIRTHDAY", "OTHER"];

const messages = {
  en: {
    navEvents: "Events",
    eventsTitle: "My Events",
    eventsDesc: "Plan and manage all your occasions in one place",
    newEvent: "New Event",
    filterUpcoming: "Upcoming",
    filterPast: "Past",
    filterAll: "All",
    allTypes: "All types",
    types: {
      WEDDING: "Wedding",
      ENGAGEMENT: "Engagement",
      GRADUATION: "Graduation",
      BIRTHDAY: "Birthday",
      OTHER: "Other",
    },
    noDate: "No date yet",
    noLocation: "No location yet",
    today: "Today",
    tomorrow: "Tomorrow",
    daysLeft: (n) => `${n} days left`,
    daysAgo: (n) => `${n} days ago`,
    emptyTitle: "No events yet",
    emptyDesc: "Create your first event to start planning your budget, tasks and guests.",
    emptyFilteredTitle: "No events match this filter",
    emptyFilteredDesc: "Try another filter or create a new event.",
    createFirst: "Create your first event",
    loading: "Loading events...",
    retry: "Try again",
    backToEvents: "Back to events",
    edit: "Edit",
    delete: "Delete",
    cancel: "Cancel",
    save: "Save changes",
    create: "Create event",
    saving: "Saving...",
    deleting: "Deleting...",
    formCreateTitle: "Create a new event",
    formEditTitle: "Edit event",
    titleLabel: "Event title",
    titlePlace: "e.g. Sara & Omar's Wedding",
    typeLabel: "Event type",
    typePlace: "Choose a type",
    dateLabel: "Date",
    dateHint: "Optional, you can add it later",
    locationLabel: "Location",
    locationPlace: "e.g. Amman",
    optional: "(optional)",
    deleteTitle: "Delete this event?",
    deleteDesc:
      "This permanently deletes the event together with its budget, expenses, tasks and guests. This cannot be undone.",
    deleteConfirm: "Yes, delete",
    toastCreated: "Event created",
    toastUpdated: "Event updated",
    toastDeleted: "Event deleted",
    tabOverview: "Overview",
    tabBudget: "Budget",
    tabTasks: "Tasks",
    tabGuests: "Guests",
    statTasks: "Tasks",
    statGuests: "Guests",
    statExpenses: "Expenses",
    budgetLabel: "Total budget",
    budgetNotSet: "Not set yet",
    comingSoonTitle: "Coming soon",
    comingSoonDesc: "This section will be available in the next update.",
    askAi: "Ask AI to help plan this event",
    aiPrompt: (title, type) => `Help me plan my ${type.toLowerCase()} "${title}". What should I do first?`,
    // Errors
    errTitle: "Please enter a title (up to 120 characters).",
    errType: "Please choose an event type.",
    errDate: "Please enter a valid date.",
    errLocation: "Location must be 200 characters or fewer.",
    errNotFound: "This event was not found. It may have been deleted.",
    errNetwork: "Cannot reach the server. Please make sure the backend is running.",
    errRateLimited: "Too many requests. Please wait a moment and try again.",
    errGeneric: "Something went wrong. Please try again.",
  },
  ar: {
    navEvents: "مناسباتي",
    eventsTitle: "مناسباتي",
    eventsDesc: "خطّط وأدِر جميع مناسباتك في مكان واحد",
    newEvent: "مناسبة جديدة",
    filterUpcoming: "القادمة",
    filterPast: "السابقة",
    filterAll: "الكل",
    allTypes: "كل الأنواع",
    types: {
      WEDDING: "زفاف",
      ENGAGEMENT: "خطوبة",
      GRADUATION: "تخرّج",
      BIRTHDAY: "عيد ميلاد",
      OTHER: "أخرى",
    },
    noDate: "لم يُحدَّد التاريخ بعد",
    noLocation: "لم يُحدَّد المكان بعد",
    today: "اليوم",
    tomorrow: "غداً",
    daysLeft: (n) => `بعد ${n} يوم`,
    daysAgo: (n) => `منذ ${n} يوم`,
    emptyTitle: "لا توجد مناسبات بعد",
    emptyDesc: "أنشئ مناسبتك الأولى لتبدأ بتخطيط الميزانية والمهام والضيوف.",
    emptyFilteredTitle: "لا توجد مناسبات مطابقة لهذا الفلتر",
    emptyFilteredDesc: "جرّب فلتراً آخر أو أنشئ مناسبة جديدة.",
    createFirst: "أنشئ مناسبتك الأولى",
    loading: "جارٍ تحميل المناسبات...",
    retry: "حاول مرة أخرى",
    backToEvents: "العودة إلى المناسبات",
    edit: "تعديل",
    delete: "حذف",
    cancel: "إلغاء",
    save: "حفظ التغييرات",
    create: "إنشاء المناسبة",
    saving: "جارٍ الحفظ...",
    deleting: "جارٍ الحذف...",
    formCreateTitle: "إنشاء مناسبة جديدة",
    formEditTitle: "تعديل المناسبة",
    titleLabel: "اسم المناسبة",
    titlePlace: "مثال: زفاف سارة وعمر",
    typeLabel: "نوع المناسبة",
    typePlace: "اختر النوع",
    dateLabel: "التاريخ",
    dateHint: "اختياري، يمكنك إضافته لاحقاً",
    locationLabel: "المكان",
    locationPlace: "مثال: عمّان",
    optional: "(اختياري)",
    deleteTitle: "حذف هذه المناسبة؟",
    deleteDesc:
      "سيتم حذف المناسبة نهائياً مع ميزانيتها ومصاريفها ومهامها وضيوفها. لا يمكن التراجع عن ذلك.",
    deleteConfirm: "نعم، احذف",
    toastCreated: "تم إنشاء المناسبة",
    toastUpdated: "تم تحديث المناسبة",
    toastDeleted: "تم حذف المناسبة",
    tabOverview: "نظرة عامة",
    tabBudget: "الميزانية",
    tabTasks: "المهام",
    tabGuests: "الضيوف",
    statTasks: "المهام",
    statGuests: "الضيوف",
    statExpenses: "المصاريف",
    budgetLabel: "إجمالي الميزانية",
    budgetNotSet: "لم تُحدَّد بعد",
    comingSoonTitle: "قريباً",
    comingSoonDesc: "سيتوفر هذا القسم في التحديث القادم.",
    askAi: "اطلب من الذكاء الاصطناعي المساعدة في تخطيط هذه المناسبة",
    aiPrompt: (title, type) => `ساعدني في تخطيط مناسبة ${type} "${title}". ما الذي يجب أن أبدأ به؟`,
    // Errors
    errTitle: "الرجاء إدخال اسم للمناسبة (حتى 120 حرفاً).",
    errType: "الرجاء اختيار نوع المناسبة.",
    errDate: "الرجاء إدخال تاريخ صحيح.",
    errLocation: "يجب ألا يتجاوز المكان 200 حرف.",
    errNotFound: "لم يتم العثور على هذه المناسبة. ربما تم حذفها.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errRateLimited: "طلبات كثيرة جداً. الرجاء الانتظار قليلاً ثم المحاولة مرة أخرى.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
  },
};

export function eventText(language) {
  return messages[language] || messages.en;
}

// Maps a backend validation field to a message key
const FIELD_MESSAGE_KEYS = {
  title: "errTitle",
  eventType: "errType",
  date: "errDate",
  location: "errLocation",
};

/**
 * Converts an ApiError (src/services/http.js) into a user-friendly message.
 * 401 errors never reach here as a message: http.js logs the user out automatically.
 */
export function getEventErrorMessage(error, language) {
  const text = eventText(language);

  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return text.errNetwork;
    case "NOT_FOUND":
      return text.errNotFound;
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
