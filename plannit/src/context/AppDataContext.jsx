import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  categories as baseCategories,
  initialSavedIds,
  initialServices,
} from "../data/mockData";

const AppDataContext = createContext(null);

const SAVED_KEY = "plannit_saved_ids";
// Booking requests are real now (services/bookingsApi.js); the old local mock bookings
// ("plannit_bookings" in localStorage) are no longer read or written.
// Notifications are real too (context/NotificationsContext.jsx, /api/notifications).

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function AppDataProvider({ children }) {
  const [services, setServices] = useState(initialServices);
  const [savedIds, setSavedIds] = useState(() => readJson(SAVED_KEY, initialSavedIds));

  // Global overlays & modals
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [availabilityService, setAvailabilityService] = useState(null);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage failure
    }
  }, [savedIds]);

  const pushToast = (message, tone = "info") => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  };

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleSave = (serviceId) => {
    setSavedIds((prev) =>
      prev.includes(serviceId) ? prev.filter((id) => id !== serviceId) : [serviceId, ...prev]
    );
  };

  const isSaved = (serviceId) => savedIds.includes(serviceId);

  // Provider CRUD actions
  const addProviderService = (payload) => {
    const id = `srv-${Date.now()}`;
    const newItem = {
      id,
      code: `PR-${Math.floor(1000 + Math.random() * 9000)}`,
      categoryId: payload.categoryId,
      title: { en: payload.titleEn, ar: payload.titleAr || payload.titleEn },
      location: { en: payload.locationEn, ar: payload.locationAr || payload.locationEn },
      priceRange: { en: payload.priceRange, ar: payload.priceRange },
      capacity: { en: payload.capacity || "Custom", ar: payload.capacity || "حسب الطلب" },
      rating: 5.0,
      reviews: 1,
      available: true,
      featured: false,
      img:
        payload.img ||
        "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&q=80&w=900",
      description: {
        en: payload.description || "Custom event service listed by partner.",
        ar: payload.description || "خدمة مناسبات مضافة من مزود خدمة معتمد.",
      },
      amenities: {
        en: ["Verified Partner", "Flexible Dates"],
        ar: ["مزود معتمد", "مواعيد مرنة"],
      },
    };
    setServices((prev) => [newItem, ...prev]);
    return newItem;
  };

  const toggleServiceAvailability = (serviceId) => {
    setServices((prev) =>
      prev.map((s) => (s.id === serviceId ? { ...s, available: !s.available } : s))
    );
  };

  const deleteProviderService = (serviceId) => {
    setServices((prev) => prev.filter((s) => s.id !== serviceId));
    setSavedIds((prev) => prev.filter((id) => id !== serviceId));
  };

  const savedServices = useMemo(
    () => services.filter((s) => savedIds.includes(s.id)),
    [services, savedIds]
  );

  const value = useMemo(
    () => ({
      categories: baseCategories,
      services,
      savedIds,
      savedServices,
      isSearchOpen,
      setIsSearchOpen,
      selectedService,
      setSelectedService,
      availabilityService,
      setAvailabilityService,
      toasts,
      pushToast,
      dismissToast,
      toggleSave,
      isSaved,
      addProviderService,
      toggleServiceAvailability,
      deleteProviderService,
    }),
    [
      services,
      savedIds,
      savedServices,
      isSearchOpen,
      selectedService,
      availabilityService,
      toasts,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used inside <AppDataProvider>");
  return ctx;
}
