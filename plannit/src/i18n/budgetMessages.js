
// src/i18n/budgetMessages.js
// Bilingual text for the Budget tab (summary, budget form, expenses, errors).
// Kept separate from translations.js so existing translations stay untouched.

// Must match the backend lists (validators/budget.validators.js, validators/expenses.validators.js)
export const CURRENCIES = ["JOD", "USD", "EUR", "SAR", "AED"];
export const DEFAULT_CURRENCY = "JOD";
export const EXPENSE_CATEGORIES = [
  "VENUE",
  "CATERING",
  "DECORATION",
  "PHOTOGRAPHY",
  "ATTIRE",
  "ENTERTAINMENT",
  "INVITATIONS",
  "TRANSPORT",
  "OTHER",
];

const messages = {
  en: {
    totalBudget: "Total budget",
    spent: "Spent",
    remaining: "Remaining",
    overBy: "Over by",
    paid: "Paid",
    unpaid: "Unpaid",
    budgetUsed: (p) => `${p}% of budget used`,
    expenseCount: (n) => (n === 1 ? "1 expense" : `${n} expenses`),
    notSet: "Not set yet",
    noBudgetHint: "Set a budget to track how much you have left.",
    overBudgetWarning: "You are over budget. Consider adjusting your budget or expenses.",
    setBudget: "Set budget",
    editBudget: "Edit budget",
    budgetFormTitle: "Event budget",
    amountLabel: "Total budget amount",
    currencyLabel: "Currency",
    currencyWarningTitle: "Changing the currency does not convert amounts",
    currencyWarningBody: (from, to) =>
      `Your budget and all existing expenses keep the same numbers. Only the label changes from ${from} to ${to}. For example, 100 ${from} will be shown as 100 ${to}.`,
    currencyWarningConfirm: "I understand that amounts will not be converted",
    expensesTitle: "Expenses",
    addExpense: "Add expense",
    filterAll: "All",
    filterPaid: "Paid",
    filterUnpaid: "Unpaid",
    allCategories: "All categories",
    markPaid: "Mark as paid",
    markUnpaid: "Mark as unpaid",
    addedOn: (date) => `Added ${date}`,
    edit: "Edit",
    delete: "Delete",
    emptyTitle: "No expenses yet",
    emptyDesc: "Add your first expense to start tracking your spending.",
    emptyFilteredTitle: "No expenses match this filter",
    emptyFilteredDesc: "Try another filter or add a new expense.",
    loading: "Loading budget...",
    retry: "Try again",
    expenseFormAddTitle: "Add an expense",
    expenseFormEditTitle: "Edit expense",
    titleLabel: "Expense title",
    titlePlace: "e.g. Hall deposit",
    expenseAmountLabel: "Amount",
    categoryLabel: "Category",
    paidLabel: "Already paid",
    deleteTitle: "Delete this expense?",
    deleteDesc: (title) => `"${title}" will be removed from this event's budget. This cannot be undone.`,
    deleteConfirm: "Yes, delete",
    cancel: "Cancel",
    save: "Save",
    saving: "Saving...",
    deleting: "Deleting...",
    toastBudgetSaved: "Budget saved",
    toastExpenseAdded: "Expense added",
    toastExpenseUpdated: "Expense updated",
    toastExpenseDeleted: "Expense deleted",
    toastMarkedPaid: "Marked as paid",
    toastMarkedUnpaid: "Marked as unpaid",
    categories: {
      VENUE: "Venue",
      CATERING: "Catering",
      DECORATION: "Decoration",
      PHOTOGRAPHY: "Photography",
      ATTIRE: "Attire",
      ENTERTAINMENT: "Entertainment",
      INVITATIONS: "Invitations",
      TRANSPORT: "Transport",
      OTHER: "Other",
    },
    currencies: {
      JOD: "JOD - Jordanian Dinar",
      USD: "USD - US Dollar",
      EUR: "EUR - Euro",
      SAR: "SAR - Saudi Riyal",
      AED: "AED - UAE Dirham",
    },
    errAmountRequired: "Please enter an amount.",
    errAmountFormat: "Enter a positive number with up to 2 decimal places (max 9,999,999,999.99).",
    errAmountZero: "The amount must be greater than 0.",
    errCurrency: "Please choose a supported currency.",
    errTitle: "Please enter a title (up to 120 characters).",
    errCategory: "Please choose a category.",
    errEventNotFound: "This event was not found. It may have been deleted.",
    errExpenseNotFound: "This expense was not found. It may have been deleted.",
    errNetwork: "Cannot reach the server. Please make sure the backend is running.",
    errRateLimited: "Too many requests. Please wait a moment and try again.",
    errGeneric: "Something went wrong. Please try again.",
  },
  ar: {
    totalBudget: "إجمالي الميزانية",
    spent: "المصروف",
    remaining: "المتبقي",
    overBy: "تجاوز بمقدار",
    paid: "مدفوع",
    unpaid: "غير مدفوع",
    budgetUsed: (p) => `تم استخدام ${p}% من الميزانية`,
    expenseCount: (n) => `عدد المصاريف: ${n}`,
    notSet: "لم تُحدَّد بعد",
    noBudgetHint: "حدّد ميزانية لتتابع المبلغ المتبقي لديك.",
    overBudgetWarning: "لقد تجاوزت الميزانية. يمكنك تعديل الميزانية أو المصاريف.",
    setBudget: "تحديد الميزانية",
    editBudget: "تعديل الميزانية",
    budgetFormTitle: "ميزانية المناسبة",
    amountLabel: "إجمالي مبلغ الميزانية",
    currencyLabel: "العملة",
    currencyWarningTitle: "تغيير العملة لا يحوّل المبالغ",
    currencyWarningBody: (from, to) =>
      `ستبقى أرقام الميزانية وجميع المصاريف الحالية كما هي، ويتغيّر رمز العملة فقط من ${from} إلى ${to}. مثلاً: 100 ${from} ستظهر 100 ${to}.`,
    currencyWarningConfirm: "أفهم أن المبالغ لن يتم تحويلها",
    expensesTitle: "المصاريف",
    addExpense: "إضافة مصروف",
    filterAll: "الكل",
    filterPaid: "مدفوع",
    filterUnpaid: "غير مدفوع",
    allCategories: "كل الفئات",
    markPaid: "تحديد كمدفوع",
    markUnpaid: "تحديد كغير مدفوع",
    addedOn: (date) => `أُضيف في ${date}`,
    edit: "تعديل",
    delete: "حذف",
    emptyTitle: "لا توجد مصاريف بعد",
    emptyDesc: "أضف أول مصروف لتبدأ بمتابعة إنفاقك.",
    emptyFilteredTitle: "لا توجد مصاريف مطابقة لهذا الفلتر",
    emptyFilteredDesc: "جرّب فلتراً آخر أو أضف مصروفاً جديداً.",
    loading: "جارٍ تحميل الميزانية...",
    retry: "حاول مرة أخرى",
    expenseFormAddTitle: "إضافة مصروف",
    expenseFormEditTitle: "تعديل المصروف",
    titleLabel: "اسم المصروف",
    titlePlace: "مثال: عربون القاعة",
    expenseAmountLabel: "المبلغ",
    categoryLabel: "الفئة",
    paidLabel: "تم الدفع",
    deleteTitle: "حذف هذا المصروف؟",
    deleteDesc: (title) => `سيتم حذف "${title}" من ميزانية هذه المناسبة. لا يمكن التراجع عن ذلك.`,
    deleteConfirm: "نعم، احذف",
    cancel: "إلغاء",
    save: "حفظ",
    saving: "جارٍ الحفظ...",
    deleting: "جارٍ الحذف...",
    toastBudgetSaved: "تم حفظ الميزانية",
    toastExpenseAdded: "تمت إضافة المصروف",
    toastExpenseUpdated: "تم تحديث المصروف",
    toastExpenseDeleted: "تم حذف المصروف",
    toastMarkedPaid: "تم التحديد كمدفوع",
    toastMarkedUnpaid: "تم التحديد كغير مدفوع",
    categories: {
      VENUE: "القاعة",
      CATERING: "الضيافة والطعام",
      DECORATION: "الديكور",
      PHOTOGRAPHY: "التصوير",
      ATTIRE: "الملابس",
      ENTERTAINMENT: "الترفيه",
      INVITATIONS: "الدعوات",
      TRANSPORT: "المواصلات",
      OTHER: "أخرى",
    },
    currencies: {
      JOD: "JOD - دينار أردني",
      USD: "USD - دولار أمريكي",
      EUR: "EUR - يورو",
      SAR: "SAR - ريال سعودي",
      AED: "AED - درهم إماراتي",
    },
    errAmountRequired: "الرجاء إدخال المبلغ.",
    errAmountFormat: "أدخل رقماً موجباً بحد أقصى منزلتين عشريتين (حتى 9,999,999,999.99).",
    errAmountZero: "يجب أن يكون المبلغ أكبر من صفر.",
    errCurrency: "الرجاء اختيار عملة مدعومة.",
    errTitle: "الرجاء إدخال اسم للمصروف (حتى 120 حرفاً).",
    errCategory: "الرجاء اختيار الفئة.",
    errEventNotFound: "لم يتم العثور على هذه المناسبة. ربما تم حذفها.",
    errExpenseNotFound: "لم يتم العثور على هذا المصروف. ربما تم حذفه.",
    errNetwork: "تعذّر الاتصال بالخادم. تأكد من أن الخادم الخلفي يعمل.",
    errRateLimited: "طلبات كثيرة جداً. الرجاء الانتظار قليلاً ثم المحاولة مرة أخرى.",
    errGeneric: "حدث خطأ ما. الرجاء المحاولة مرة أخرى.",
  },
};

export function budgetText(language) {
  return messages[language] || messages.en;
}

const FIELD_MESSAGE_KEYS = {
  totalAmount: "errAmountFormat",
  amount: "errAmountFormat",
  currency: "errCurrency",
  title: "errTitle",
  category: "errCategory",
};

export function getBudgetErrorMessage(error, language) {
  const text = budgetText(language);

  switch (error?.code) {
    case "NETWORK_ERROR":
    case "TIMEOUT":
      return text.errNetwork;
    case "NOT_FOUND":
      return /expense/i.test(error.message || "") ? text.errExpenseNotFound : text.errEventNotFound;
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
