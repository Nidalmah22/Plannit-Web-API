// src/i18n/homeMessages.js
// Texts (English/Arabic) for the public homepage ("/"), the signed-in Home page's real
// marketplace sections, the global search dialog and the Saved page.
// Everything these pages show about the marketplace comes from GET /api/categories and
// GET /api/listings (approved, available listings in active categories); no sample data.

const messages = {
  en: {
    // Public homepage: header
    login: "Log in",
    register: "Create account",
    openDashboard: "Open my dashboard",
    homeNavLabel: "Main",
    // Hero
    heroBadge: "Event planning marketplace",
    heroTitle: "Plan your event and book trusted local providers",
    heroDesc:
      "Organize your events, guests, budget and tasks in one place, and browse venues and services published by real providers.",
    exploreCta: "Explore services",
    registerCta: "Create a free account",
    loginCta: "I already have an account",
    // Categories
    categoriesTitle: "Browse by category",
    categoriesDesc: "Pick a category to see its published services below.",
    allCategories: "All",
    categoriesError: "Categories could not be loaded.",
    categoriesEmpty: "No categories are available yet.",
    // Listings
    listingsTitle: "Available services",
    listingsTitleIn: (name) => `Available in ${name}`,
    listingsDesc: "Published by providers on PLANNIT and reviewed before going live.",
    listingsTotal: (shown, total) => (shown === total ? `${total} services` : `Showing ${shown} of ${total} services`),
    listingsEmpty: "No services are published yet. Please check back soon.",
    listingsEmptyCategory: "No services are published in this category yet.",
    listingsError: "We couldn't load the services.",
    loading: "Loading...",
    retry: "Try again",
    signInToView: "Sign in to view",
    seeAllExplore: "See everything in Explore",
    signInToSeeAll: "Sign in to search and filter all services",
    // How it works
    howTitle: "How PLANNIT works",
    howSteps: [
      { title: "Create your account", desc: "Sign up as a customer to plan events, or as a provider to list your services." },
      { title: "Plan your event", desc: "Keep your guest list, budget, expenses and tasks together for each event." },
      { title: "Request a booking", desc: "Send a booking request to a provider and follow its status in your account." },
    ],
    // Provider band
    providerTitle: "Do you offer event services?",
    providerDesc: "Create a provider account, add your listings, and receive booking requests after our team reviews them.",
    providerCta: "Become a provider",
    // Footer
    footerNote: "Listings shown here are live listings from PLANNIT providers.",
    backToHome: "Back to home",

    // Signed-in Home page
    homeCategoriesEmpty: "No categories are available yet.",
    homeListingsTitle: "Recently published services",

    // Global search dialog
    searchPlaceholder: "Search services by name, area, provider or category",
    searchLoading: "Loading services...",
    searchError: "Services could not be loaded.",
    searchEmpty: "No published services match your search.",
    searchNoListings: "No services are published yet.",
    searchScope: (n) => `Searching the ${n} most recent published services.`,
    openExplore: "Open Explore",

    // Saved page
    savedUnavailableTitle: "Saving services isn't available yet",
    savedUnavailableDesc:
      "We'll add saved services once your favourites can be stored with your account. Until then, browse published services in Explore.",
  },
  ar: {
    login: "تسجيل الدخول",
    register: "إنشاء حساب",
    openDashboard: "الانتقال إلى لوحتي",
    homeNavLabel: "الرئيسية",
    heroBadge: "سوق لتخطيط المناسبات",
    heroTitle: "خطّط لمناسبتك واحجز مقدّمي خدمات موثوقين",
    heroDesc:
      "نظّم مناسباتك وضيوفك وميزانيتك ومهامك في مكان واحد، وتصفّح القاعات والخدمات التي ينشرها مقدّمو خدمات حقيقيون.",
    exploreCta: "استكشف الخدمات",
    registerCta: "أنشئ حساباً مجانياً",
    loginCta: "لدي حساب بالفعل",
    categoriesTitle: "تصفّح حسب الفئة",
    categoriesDesc: "اختر فئة لعرض خدماتها المنشورة في الأسفل.",
    allCategories: "الكل",
    categoriesError: "تعذّر تحميل الفئات.",
    categoriesEmpty: "لا توجد فئات متاحة بعد.",
    listingsTitle: "الخدمات المتاحة",
    listingsTitleIn: (name) => `المتاح في ${name}`,
    listingsDesc: "منشورة من مقدّمي الخدمات على PLANNIT وتمت مراجعتها قبل نشرها.",
    listingsTotal: (shown, total) => (shown === total ? `${total} خدمة` : `عرض ${shown} من ${total} خدمة`),
    listingsEmpty: "لا توجد خدمات منشورة بعد. عد لاحقاً.",
    listingsEmptyCategory: "لا توجد خدمات منشورة في هذه الفئة بعد.",
    listingsError: "تعذّر تحميل الخدمات.",
    loading: "جارٍ التحميل...",
    retry: "حاول مرة أخرى",
    signInToView: "سجّل الدخول للعرض",
    seeAllExplore: "عرض الكل في صفحة الاستكشاف",
    signInToSeeAll: "سجّل الدخول للبحث في جميع الخدمات وتصفيتها",
    howTitle: "كيف يعمل PLANNIT",
    howSteps: [
      { title: "أنشئ حسابك", desc: "سجّل كعميل لتخطيط مناسباتك، أو كمقدّم خدمة لعرض خدماتك." },
      { title: "خطّط لمناسبتك", desc: "اجمع قائمة الضيوف والميزانية والمصاريف والمهام لكل مناسبة." },
      { title: "اطلب الحجز", desc: "أرسل طلب حجز لمقدّم الخدمة وتابع حالته من حسابك." },
    ],
    providerTitle: "هل تقدّم خدمات للمناسبات؟",
    providerDesc: "أنشئ حساب مقدّم خدمة، وأضف إعلاناتك، واستقبل طلبات الحجز بعد مراجعتها من فريقنا.",
    providerCta: "انضم كمقدّم خدمة",
    footerNote: "الإعلانات المعروضة هنا إعلانات منشورة فعلياً من مقدّمي الخدمات على PLANNIT.",
    backToHome: "العودة للرئيسية",

    homeCategoriesEmpty: "لا توجد فئات متاحة بعد.",
    homeListingsTitle: "أحدث الخدمات المنشورة",

    searchPlaceholder: "ابحث عن خدمة بالاسم أو المنطقة أو مقدّم الخدمة أو الفئة",
    searchLoading: "جارٍ تحميل الخدمات...",
    searchError: "تعذّر تحميل الخدمات.",
    searchEmpty: "لا توجد خدمات منشورة تطابق بحثك.",
    searchNoListings: "لا توجد خدمات منشورة بعد.",
    searchScope: (n) => `البحث ضمن أحدث ${n} خدمة منشورة.`,
    openExplore: "فتح صفحة الاستكشاف",

    savedUnavailableTitle: "حفظ الخدمات غير متاح بعد",
    savedUnavailableDesc:
      "سنضيف الخدمات المحفوظة عندما يصبح بالإمكان حفظ مفضلاتك ضمن حسابك. حتى ذلك الحين، تصفّح الخدمات المنشورة في صفحة الاستكشاف.",
  },
};

export function homeText(language) {
  return messages[language] || messages.en;
}

// Landing page of each role after login (same rule as App.jsx and Login.jsx)
export const homePathFor = (role) => (role === "admin" ? "/admin" : role === "provider" ? "/provider" : "/home");

// How many listings the homepage and the search dialog load (the API allows up to 50)
export const HOME_LISTINGS_LIMIT = 9;
export const SEARCH_LISTINGS_LIMIT = 50;

// Where a guest goes to log in / sign up (Login reads ?mode=signup and ?type=provider)
export const LOGIN_PATH = "/login";
export const SIGNUP_PATH = "/login?mode=signup";
export const PROVIDER_SIGNUP_PATH = "/login?mode=signup&type=provider";
