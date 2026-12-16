import { useState } from "react";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import { OrbitalDecor } from "../components/CosmicBackdrop";
import {
  CalendarIcon,
  CheckIcon,
  PinIcon,
  PlusIcon,
  TrashIcon,
  UsersIcon,
  XIcon,
} from "../components/Icons";
import { handleImgError } from "../utils/images";

export default function ProviderDashboard() {
  const { language, t } = useLanguage();
  const {
    categories,
    services,
    providerRequests,
    addProviderService,
    toggleServiceAvailability,
    deleteProviderService,
    updateProviderRequestStatus,
    setSelectedService,
    pushToast,
  } = useAppData();

  const [tab, setTab] = useState("services"); // "services" | "requests"
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({
    titleEn: "",
    titleAr: "",
    categoryId: "venues",
    locationEn: "",
    priceRange: "$1,500 – $3,000",
    capacity: "Up to 200 guests",
    description: "",
  });

  const activeCount = services.filter((s) => s.available).length;
  const pendingCount = providerRequests.filter((r) => r.status === "pending").length;
  const confirmedCount = providerRequests.filter((r) => r.status === "confirmed").length;

  const handleAddSubmit = (e) => {
    e.preventDefault();
    if (!form.titleEn.trim() || !form.locationEn.trim()) return;
    addProviderService(form);
    pushToast(language === "ar" ? "تم نشر الخدمة بنجاح!" : "Service published!", "success");
    setForm({
      titleEn: "",
      titleAr: "",
      categoryId: "venues",
      locationEn: "",
      priceRange: "$1,500 – $3,000",
      capacity: "Up to 200 guests",
      description: "",
    });
    setAddOpen(false);
  };

  return (
    <AppShell title={t.providerTitle} subtitle={t.providerWelcome}>
      {/* Studio Overview Banner */}
      <section className="relative rounded-3xl overflow-hidden cosmic-banner-gradient p-6 sm:p-7 text-white shadow-cosmic-lg border border-white/15 mb-6">
        <div className="pointer-events-none absolute inset-0 starfield-layer opacity-60" aria-hidden="true" />
        <OrbitalDecor className="w-72 text-fuchsia-200/60 absolute -top-10 -end-10" />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold">{t.providerTitle}</h2>
            <p className="text-xs sm:text-sm text-purple-100/90 mt-1">{t.providerWelcome}</p>
          </div>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center justify-center gap-2 bg-white text-[#5b21e6] font-extrabold text-xs sm:text-sm px-5 py-3 rounded-full shadow-lg hover:bg-purple-50 transition shrink-0"
          >
            <PlusIcon className="w-4 h-4" />
            {t.addServiceBtn}
          </button>
        </div>

        <div className="relative z-10 grid grid-cols-3 gap-3 mt-6 pt-5 border-t border-white/15">
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 text-center">
            <p className="text-xl font-extrabold">{activeCount}</p>
            <p className="text-[11px] text-purple-100/85 font-semibold">{t.activeListings}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 text-center">
            <p className="text-xl font-extrabold">{pendingCount}</p>
            <p className="text-[11px] text-purple-100/85 font-semibold">{t.pendingReqs}</p>
          </div>
          <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3 text-center">
            <p className="text-xl font-extrabold">{confirmedCount}</p>
            <p className="text-[11px] text-purple-100/85 font-semibold">{t.confirmedReqs}</p>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {[
          { id: "services", label: `${t.myListingsTab} (${services.length})` },
          { id: "requests", label: `${t.requestsTab} (${providerRequests.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-bold transition ${
              tab === item.id
                ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                : "bg-white dark:bg-[#150c2e] border border-gray-200 dark:border-purple-500/25 text-gray-600 dark:text-purple-200"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Services Management Tab */}
      {tab === "services" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {services.map((srv) => (
            <div
              key={srv.id}
              className="bg-white dark:bg-[#150c2e]/90 rounded-2xl border border-gray-100 dark:border-purple-500/20 overflow-hidden shadow-sm flex flex-col"
            >
              <div className="h-36 relative">
                <img
                  src={srv.img}
                  alt={srv.title[language]}
                  onError={handleImgError}
                  className={`w-full h-full object-cover ${!srv.available ? "opacity-50 grayscale" : ""}`}
                />
                <span
                  className={`absolute top-3 end-3 text-[11px] font-bold px-2.5 py-1 rounded-full ${
                    srv.available
                      ? "bg-emerald-500 text-white"
                      : "bg-gray-700 text-gray-200"
                  }`}
                >
                  {srv.available ? t.available : t.unavailable}
                </span>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-gray-900 dark:text-white">
                    {srv.title[language]}
                  </h3>
                  <p className="text-xs text-gray-500 dark:text-purple-200/70 flex items-center gap-1 mt-1">
                    <PinIcon className="w-3.5 h-3.5" />
                    {srv.location[language]}
                  </p>
                  <p className="text-xs font-extrabold text-[#8c3ddd] dark:text-fuchsia-300 mt-2">
                    {srv.priceRange[language]}
                  </p>
                </div>

                <div className="flex items-center gap-2 mt-4 pt-3 border-t border-gray-100 dark:border-purple-500/15">
                  <button
                    type="button"
                    onClick={() => setSelectedService(srv)}
                    className="flex-1 py-2 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold hover:bg-purple-100 dark:hover:bg-purple-500/25 transition"
                  >
                    {t.details}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleServiceAvailability(srv.id)}
                    className="flex-1 py-2 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-700 dark:text-purple-100 hover:bg-gray-50 dark:hover:bg-purple-500/15 transition"
                  >
                    {srv.available ? t.pauseBtn : t.activateBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      deleteProviderService(srv.id);
                      pushToast(language === "ar" ? "تم حذف الخدمة" : "Service deleted");
                    }}
                    className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 transition"
                    aria-label={t.deleteBtn}
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Client Requests Tab */
        <div className="space-y-4">
          {providerRequests.map((req) => (
            <div
              key={req.id}
              className="bg-white dark:bg-[#150c2e]/90 rounded-2xl p-5 border border-gray-100 dark:border-purple-500/20 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-300">
                    {req.id}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      req.status === "confirmed"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                        : req.status === "declined"
                        ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                    }`}
                  >
                    {t[req.status]}
                  </span>
                </div>
                <h4 className="font-extrabold text-sm sm:text-base text-gray-900 dark:text-white">
                  {req.serviceTitle[language]}
                </h4>
                <p className="text-xs font-semibold text-gray-600 dark:text-purple-200">
                  {req.customerName} • {req.budget}
                </p>
                <div className="flex flex-wrap gap-4 text-xs text-gray-500 dark:text-purple-300/75">
                  <span className="inline-flex items-center gap-1">
                    <CalendarIcon className="w-3.5 h-3.5" />
                    {req.date}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <UsersIcon className="w-3.5 h-3.5" />
                    {req.guests} {t.guestsLabel}
                  </span>
                </div>
                <p className="text-xs text-gray-500 dark:text-purple-200/75 pt-1">
                  {req.notes[language]}
                </p>
              </div>

              {req.status === "pending" && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      updateProviderRequestStatus(req.id, "confirmed");
                      pushToast(
                        language === "ar" ? "تم قبول الطلب بنجاح" : "Request accepted!",
                        "success"
                      );
                    }}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <CheckIcon className="w-4 h-4" />
                    {t.acceptBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      updateProviderRequestStatus(req.id, "declined");
                      pushToast(language === "ar" ? "تم رفض الطلب" : "Request declined");
                    }}
                    className="px-4 py-2.5 rounded-xl border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 text-xs font-bold transition"
                  >
                    {t.declineBtn}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Service Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleAddSubmit}
            className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-3.5 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                {t.newServiceTitle}
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20"
                aria-label={t.close}
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                {t.serviceNameEn} *
              </label>
              <input
                type="text"
                required
                value={form.titleEn}
                onChange={(e) => setForm((f) => ({ ...f, titleEn: e.target.value }))}
                className="w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                {t.serviceNameAr}
              </label>
              <input
                type="text"
                value={form.titleAr}
                onChange={(e) => setForm((f) => ({ ...f, titleAr: e.target.value }))}
                className="w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                  {t.categoryLabel}
                </label>
                <select
                  value={form.categoryId}
                  onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
                  className="w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-3 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.shortLabel[language]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                  {t.priceRangeLabel}
                </label>
                <input
                  type="text"
                  value={form.priceRange}
                  onChange={(e) => setForm((f) => ({ ...f, priceRange: e.target.value }))}
                  className="w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-3 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                {t.locationLabel} *
              </label>
              <input
                type="text"
                required
                value={form.locationEn}
                onChange={(e) => setForm((f) => ({ ...f, locationEn: e.target.value }))}
                className="w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-3.5 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                {t.descriptionLabel}
              </label>
              <textarea
                rows="2"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                className="w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl p-3 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd] resize-none"
              />
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="flex-1 py-3 rounded-xl border border-gray-200 dark:border-purple-500/30 text-xs font-bold text-gray-600 dark:text-purple-200"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
              >
                {t.createServiceBtn}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
