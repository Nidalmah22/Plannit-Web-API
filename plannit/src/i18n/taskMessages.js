// src/i18n/taskMessages.js
// Bilingual text for the Tasks tab (stats, filters, task list, form, errors).
// Kept separate from translations.js so existing translations stay untouched.
// Layout direction (RTL for Arabic, LTR for English) is applied by LanguageContext;
// this file only holds the text.

// Must match the TaskPriority enum in the backend (validators/tasks.validators.js)
export const TASK_PRIORITIES = ["HIGH", "MEDIUM", "LOW"]; // display order: most important first
export const DEFAULT_PRIORITY = "MEDIUM";

// Arabic day count with the correct plural form: يوم واحد / يومين / 3 أيام / 11 يوماً
function arabicDays(n) {
  if (n === 1) return "يوم واحد";
  if (n === 2) return "يومين";
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يوماً`;
}

const messages = {
  en: {
    // Stats
    statTotal: "Total",
    statCompleted: "Completed",
    statPending: "Pending",
    statOverdue: "Overdue",
    progress: (p) => `${p}% completed`,
    // Header
    tasksTitle: "Tasks",
    taskCount: (n) => (n === 1 ? "1 task" : `${n} tasks`),
    addTask: "Add task",
    // Filters
    filterAll: "All",
    filterPending: "Pending",
    filterCompleted: "Completed",
    allPriorities: "All priorities",
    // Priorities
    priorityLabel: "Priority",
    priorities: {
      HIGH: "High",
      MEDIUM: "Medium",
      LOW: "Low",
    },
    // Task row
    markComplete: "Mark as completed",
    markPending: "Move back to pending",
    overdueBadge: "Overdue",
    noDueDate: "No due date",
    dueToday: "Due today",
    dueTomorrow: "Due tomorrow",
    dueIn: (n) => `Due in ${n} days`,
    overdueBy: (n) => (n === 1 ? "Overdue by 1 day" : `Overdue by ${n} days`),
    completedOn: "Completed",
    edit: "Edit",
    delete: "Delete",
    // Form
    formAddTitle: "Add a task",
    formEditTitle: "Edit task",
    titleLabel: "Task title",
    titlePlace: "e.g. Book the wedding hall",
    descriptionLabel: "Description",
    descriptionPlace: "Add details, contacts or notes",
    dueDateLabel: "Due date",
    dueDateHint: "Optional, you can add it later",
    optional: "(optional)",
    cancel: "Cancel",
    save: "Save",
    saving: "Saving...",
    // Delete
    deleteTitle: "Delete this task?",
    deleteDesc: (title) => `"${title}" will be permanently removed from this event. This cannot be undone.`,
    deleteConfirm: "Yes, delete",
    deleting: "Deleting...",
    // Toasts
    toastAdded: "Task added",
    toastUpdated: "Task updated",
    toastDeleted: "Task deleted",
    toastCompleted: "Task completed",
    toastReopened: "Task moved back to pending",
    // States
    loading: "Loading tasks...",
    retry: "Try again",
    emptyTitle: "No tasks yet",
    emptyDesc: "Add your first task to start organizing your event.",
    emptyFilteredTitle: "No tasks match this filter",
    emptyFilteredDesc: "Try another filter or add a new task.",
    dismiss: "Dismiss",
    // Validation and errors
    errTitle: "Please enter a title (up to 200 characters).",
    errDescription: "Description must be 1000 characters or fewer.",
    errPriority: "Please choose a priority.",
    errDueDate: "Please enter a valid due date.",
    errEventNotFound: "This event was not found. It may have been deleted.",
    errTaskNotFound: "This task was not found. It may have been deleted.",
    errNetwork: "Cannot reach the server. Please make sure the backend is running.",
    errRateLimited: "Too many requests. Please wait a moment and try again.",
    errGeneric: "Something went wrong. Please try again.",
  },
  ar: {
    // Stats
    statTotal: "الإجمالي",
    statCompleted: "المكتملة",
    statPending: "قيد الانتظار",
    statOverdue: "المتأخرة",
    progress: (p) => `تم إنجاز ${p}%`,
    // Header
    tasksTitle: "المهام",
    taskCount: (n) => `عدد المهام: ${n}`,
    addTask: "إضافة مهمة",
    // Filters
    filterAll: "الكل",
    filterPending: "قيد الانتظار",
    filterCompleted: "المكتملة",
    allPriorities: "كل الأولويات",
    // Priorities
    priorityLabel: "الأولوية",
    priorities: {
      HIGH: "عالية",
      MEDIUM: "متوسطة",
      LOW: "منخفضة",
    },
    // Task row
    markComplete: "تحديد كمكتملة",
    markPending: "إعادة إلى قيد الانتظار",
    overdueBadge: "متأخرة",
    noDueDate: "بدون تاريخ استحقاق",
    dueToday: "مستحقة اليوم",
    dueTomorrow: "مستحقة غداً",
    dueIn: (n) => `مستحقة بعد ${arabicDays(n)}`,
    overdueBy: (n) => `متأخرة ${arabicDays(n)}`,
    completedOn: "مكتملة",
    edit: "تعديل",
    delete: "حذف",
    // Form
    formAddTitle: "إضافة مهمة",
    formEditTitle: "تعديل المهمة",
    titleLabel: "عنوان المهمة",
    titlePlace: "مثال: حجز قاعة الزفاف",
    descriptionLabel: "الوصف",
    descriptionPlace: "أضف التفاصيل أو أرقام التواصل أو الملاحظات",
    dueDateLabel: "تاريخ الاستحقاق",
    dueDateHint: "اختياري، يمكنك إضافته لاحقاً",
    optional: "(اختياري)",
    cancel: "إلغاء",
    save: "حفظ",
    saving: "جارٍ الحفظ...",
    // Delete
    deleteTitle: "حذف هذه المهمة؟",
    deleteDesc: (title) => `سيتم حذف "${title}" نهائياً من هذه المناسبة. لا يمكن التراجع عن ذلك.`,
    deleteConfirm: "نعم، احذف",
    deleting: "جارٍ الحذف...",
    // Toasts
    toastAdded: "تمت إضافة المهمة",
    toastUpdated: "تم تحديث المهمة",
    toastDeleted: "تم حذف المهمة",
    toastCompleted: "تم إنجاز المهمة",
    toastReopened: "تمت إعادة المهمة إلى قيد الانتظار",
    // States
    loading: "جارٍ تحميل المهام...",
    retry: "حاول مرة أخرى",
    emptyTitle: "لا توجد مهام بعد",
    emptyDesc: "أضف أول مهمة لتبدأ بتنظيم مناسبتك.",
    emptyFilteredTitle: "لا توجد مهام مطابقة لهذا الفلتر",
    emptyFilteredDesc: "جرّب فلتراً آخر أو أضف مهمة جديدة.",
    dismiss: "إغلاق",
    // Validation and errors
    errTitle: "الرجاء إدخال عنوان للمهمة (حتى 200 حرف).",
    errDescription: "يجب ألا يتجاوز الوصف 1000 حرف.",
    errPriority: "الرجاء اختيار الأولوية.",
    errDueDate: "الرجاء إدخال تاريخ استحقاق صحيح.",
    errEventNotFound: "لم يتم العثور على هذه المناسبة. ربما تم حذفها.",
    errTaskNotFound: "لم يتم العثور على هذه المهمة. ربما تم حذفها.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errRateLimited: "طلبات كثيرة جداً. الرجاء الانتظار قليلاً ثم المحاولة مرة أخرى.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
  },
};

export function taskText(language) {
  return messages[language] || messages.en;
}

// Maps a backend validation field to a message key
const FIELD_MESSAGE_KEYS = {
  title: "errTitle",
  description: "errDescription",
  priority: "errPriority",
  dueDate: "errDueDate",
};

/**
 * Converts an ApiError (src/services/http.js) into a user-friendly message.
 * 401 errors log the user out automatically in http.js.
 */
export function getTaskErrorMessage(error, language) {
  const text = taskText(language);

  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return text.errNetwork;
    case "NOT_FOUND":
      return /task/i.test(error.message || "") ? text.errTaskNotFound : text.errEventNotFound;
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