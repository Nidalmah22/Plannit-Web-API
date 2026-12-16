import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import AppShell from "../components/AppShell";
import { OrbitalDecor } from "../components/CosmicBackdrop";
import LanguageButton from "../components/LanguageButton";
import ThemeButton from "../components/ThemeButton";
import PlanningSummary from "../components/dashboard/PlanningSummary";
import {
  BriefcaseIcon,
  CalendarIcon,
  ChatBubbleIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  LogoutIcon,
  XIcon,
} from "../components/Icons";
import { handleImgError } from "../utils/images";
import {
  CITY_MAX,
  NAME_MAX,
  PHONE_MAX,
  getProfileError,
  profileText,
  validatePasswordForm,
  validateProfileForm,
} from "../i18n/profileMessages";

const settingsInputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-4 py-2.5 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]";
const settingsInputErrorClass = "border-red-400 dark:border-rose-500/70 focus:ring-red-400 dark:focus:ring-rose-500";
const EMPTY_PASSWORD_FORM = { currentPassword: "", newPassword: "", confirmPassword: "" };

export default function Dashboard() {
  const { t, language } = useLanguage();
  const { user, updateProfile, changePassword, switchRole, logout } = useAuth();
  const { services, savedIds, bookings, unreadCount, setSelectedService, pushToast } = useAppData();
  const navigate = useNavigate();
  const pt = profileText(language);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    city: user?.city || "",
  });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState({ message: "", field: null });

  const [passwordForm, setPasswordForm] = useState(EMPTY_PASSWORD_FORM);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState({ message: "", field: null });
  const [showPasswords, setShowPasswords] = useState(false);
  const settingsBusy = profileSaving || passwordSaving;

  const name = user?.name || (language === "ar" ? "ريم" : "Reem");
  const isProvider = user?.role === "provider";

  const stats = [
    { value: savedIds.length, labelKey: "savedStats", to: "/saved" },
    { value: bookings.length, labelKey: "requestsStats", to: null },
    { value: unreadCount, labelKey: "unread", to: null },
  ];

  const handleOpenSettings = () => {
    setProfileForm({
      name: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "",
      city: user?.city || "",
    });
    setProfileError({ message: "", field: null });
    setProfileSaving(false);
    setPasswordForm(EMPTY_PASSWORD_FORM);
    setPasswordError({ message: "", field: null });
    setPasswordSaving(false);
    setShowPasswords(false);
    setSettingsOpen(true);
  };

  const closeSettings = () => {
    if (!settingsBusy) setSettingsOpen(false);
  };

  const updateProfileField = (field) => (e) => {
    const { value } = e.target;
    setProfileForm((f) => ({ ...f, [field]: value }));
    if (profileError.message) setProfileError({ message: "", field: null });
  };

  const updatePasswordField = (field) => (e) => {
    const { value } = e.target;
    setPasswordForm((f) => ({ ...f, [field]: value }));
    if (passwordError.message) setPasswordError({ message: "", field: null });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profileSaving) return;

    const invalid = validateProfileForm(profileForm);
    if (invalid) {
      setProfileError({ message: pt[invalid.key], field: invalid.field });
      return;
    }

    // Send only what changed; empty phone/city clears the value (null)
    const values = {
      name: profileForm.name.trim(),
      phone: profileForm.phone.trim().replace(/\s+/g, " ") || null,
      city: profileForm.city.trim() || null,
    };
    const patch = {};
    if (values.name !== (user?.name || "")) patch.name = values.name;
    if (values.phone !== (user?.phone || null)) patch.phone = values.phone;
    if (values.city !== (user?.city || null)) patch.city = values.city;

    if (Object.keys(patch).length === 0) {
      setSettingsOpen(false);
      return;
    }

    setProfileError({ message: "", field: null });
    setProfileSaving(true);
    try {
      await updateProfile(patch);
      pushToast(t.profileSaved, "success");
      setSettingsOpen(false);
    } catch (err) {
      setProfileError(getProfileError(err, language));
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordSaving) return;

    const invalid = validatePasswordForm(passwordForm);
    if (invalid) {
      setPasswordError({ message: pt[invalid.key], field: invalid.field });
      return;
    }

    setPasswordError({ message: "", field: null });
    setPasswordSaving(true);
    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm(EMPTY_PASSWORD_FORM);
      setShowPasswords(false);
      pushToast(pt.passwordChanged, "success");
    } catch (err) {
      setPasswordError(getProfileError(err, language));
    } finally {
      setPasswordSaving(false);
    }
  };

  const profileFieldClass = (field) =>
    `${settingsInputClass} ${profileError.field === field ? settingsInputErrorClass : ""}`;
  const passwordFieldClass = (field) =>
    `${settingsInputClass} pe-11 ${passwordError.field === field ? settingsInputErrorClass : ""}`;

  const handleRoleSwitch = () => {
    const nextRole = isProvider ? "customer" : "provider";
    switchRole(nextRole);
    setSettingsOpen(false);
    navigate(nextRole === "provider" ? "/provider" : "/home");
  };

  const handleLogout = () => {
    setSettingsOpen(false);
    logout();
    navigate("/", { replace: true });
  };

  const statusBadge = (status) => {
    if (status === "confirmed") {
      return "bg-emerald-500/90 text-white";
    }
    if (status === "declined") {
      return "bg-rose-500/90 text-white";
    }
    return "bg-amber-400 text-amber-950";
  };

  return (
    <AppShell title={t.dashTitle}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Cosmic Profile Card + Quick Actions */}
        <div className="lg:col-span-5 space-y-5">
          {/* Cosmic Profile Card */}
          <div className="cosmic-banner-gradient rounded-[30px] p-6 text-white shadow-cosmic-lg relative overflow-hidden border border-white/15">
            <div className="pointer-events-none absolute inset-0 starfield-layer opacity-60" aria-hidden="true" />
            <OrbitalDecor className="w-60 text-fuchsia-200/60 absolute -top-10 -end-10" />

            <div className="flex items-center gap-4 relative z-10">
              <div className="w-16 h-16 bg-white/95 rounded-full p-1 relative shrink-0 shadow-md">
                <div className="w-full h-full rounded-full bg-gradient-to-br from-[#6036de] to-[#c026d3] text-white text-xl font-extrabold flex items-center justify-center">
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="absolute bottom-0.5 end-0.5 w-3.5 h-3.5 bg-emerald-400 border-2 border-white rounded-full" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xl font-extrabold truncate">
                    {t.hello} {name}!
                  </h3>
                  <span className="bg-amber-400 text-amber-950 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0">
                    {isProvider ? t.providerBadge : t.pro}
                  </span>
                </div>
                <p className="text-xs text-purple-100/90 mt-0.5 truncate">{user?.email}</p>
                <p className="text-[11px] text-purple-200/80 mt-0.5">{t.planMember}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-white/20 mt-6 pt-5 border-t border-white/15 relative z-10 text-center">
              {stats.map((s) => (
                <button
                  key={s.labelKey}
                  type="button"
                  onClick={() => s.to && navigate(s.to)}
                  className={s.to ? "hover:opacity-85 transition" : "cursor-default"}
                >
                  <p className="font-extrabold text-xl">{s.value}</p>
                  <p className="text-[11px] text-purple-100/85 uppercase tracking-wider mt-0.5">
                    {t[s.labelKey]}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Direct AI Chat Card */}
          <button
            type="button"
            onClick={() => navigate("/chat")}
            className="w-full text-start bg-white dark:bg-[#150c2e]/90 rounded-2xl p-4 shadow-sm border border-gray-100 dark:border-purple-500/20 flex items-center gap-4 hover:shadow-md hover:border-purple-200 dark:hover:border-fuchsia-400/40 transition"
          >
            <div className="w-11 h-11 bg-purple-50 dark:bg-purple-500/20 rounded-2xl flex items-center justify-center text-[#8c3ddd] dark:text-fuchsia-300 shrink-0">
              <ChatBubbleIcon className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-sm text-gray-900 dark:text-white">{t.messages}</h4>
              <p className="text-xs text-gray-500 dark:text-purple-200/70 truncate">{t.directChat}</p>
            </div>
            <ChevronRightIcon className="w-5 h-5 text-[#8c3ddd] dark:text-fuchsia-300 rtl:rotate-180" />
          </button>

          {/* Provider Studio Shortcut if Provider */}
          {isProvider && (
            <button
              type="button"
              onClick={() => navigate("/provider")}
              className="w-full text-start bg-white dark:bg-[#150c2e]/90 rounded-2xl p-4 shadow-sm border border-purple-200 dark:border-fuchsia-400/35 flex items-center gap-4 hover:shadow-md transition"
            >
              <div className="w-11 h-11 bg-fuchsia-50 dark:bg-fuchsia-500/20 rounded-2xl flex items-center justify-center text-fuchsia-600 dark:text-fuchsia-300 shrink-0">
                <BriefcaseIcon className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <h4 className="font-bold text-sm text-gray-900 dark:text-white">{t.providerTitle}</h4>
                <p className="text-xs text-gray-500 dark:text-purple-200/70">{t.providerWelcome}</p>
              </div>
              <ChevronRightIcon className="w-5 h-5 text-[#8c3ddd] dark:text-fuchsia-300 rtl:rotate-180" />
            </button>
          )}

          {/* Account Control Card */}
          <button
            type="button"
            onClick={handleOpenSettings}
            className="w-full text-start bg-gradient-to-r from-[#7b2fe0] to-[#9b2fd9] rounded-2xl p-4 text-white flex items-center justify-between shadow-cosmic hover:opacity-95 transition"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center font-extrabold border border-white/40">
                {name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-[11px] uppercase font-bold text-purple-100/85 tracking-wider">
                  {t.accControl}
                </p>
                <h4 className="font-extrabold text-sm mt-0.5">{t.manageProf}</h4>
              </div>
            </div>
            <ChevronRightIcon className="w-5 h-5 text-white rtl:rotate-180" />
          </button>
        </div>

        {/* Right Column: Bookings & Favorites */}
        <div className="lg:col-span-7 space-y-4">
          {/* Real planning statistics (GET /api/dashboard) */}
          <PlanningSummary />

          <div className="flex justify-between items-center pt-2">
            <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">{t.myFavs}</h3>
            <button
              type="button"
              onClick={() => navigate("/saved")}
              className="text-[#8c3ddd] dark:text-fuchsia-300 text-xs sm:text-sm font-bold hover:underline flex items-center gap-1"
            >
              {t.viewAll}
              <ChevronRightIcon className="w-4 h-4 rtl:rotate-180" />
            </button>
          </div>

          {bookings.length === 0 ? (
            <div className="bg-white dark:bg-[#150c2e]/90 rounded-2xl p-8 text-center border border-gray-100 dark:border-purple-500/20">
              <p className="text-xs text-gray-500 dark:text-purple-200/75">{t.noBookingsYet}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {bookings.map((bk) => {
                const srv = services.find((s) => s.id === bk.serviceId) || services[0];
                return (
                  <div
                    key={bk.id}
                    className="bg-white dark:bg-[#150c2e]/90 rounded-2xl shadow-sm border border-gray-100 dark:border-purple-500/20 overflow-hidden flex flex-col"
                  >
                    <div className="h-36 bg-gray-200 relative">
                      <img
                        src={srv.img}
                        alt={srv.title[language]}
                        onError={handleImgError}
                        className="w-full h-full object-cover"
                      />
                      <span
                        className={`absolute top-2.5 end-2.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full shadow ${statusBadge(
                          bk.status
                        )}`}
                      >
                        ★ {t[bk.status]}
                      </span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="font-extrabold text-sm text-gray-900 dark:text-white">
                          {srv.title[language]}
                        </h4>
                        <p className="text-xs text-gray-500 dark:text-purple-200/75 flex items-center gap-1.5 mt-1.5">
                          <CalendarIcon className="w-3.5 h-3.5 text-[#8c3ddd] dark:text-fuchsia-300" />
                          {bk.date} • {bk.guests} {t.guestsLabel}
                        </p>
                      </div>
                      <div className="flex justify-between items-center mt-4 pt-3 border-t border-gray-100 dark:border-purple-500/15">
                        <span className="text-[11px] text-gray-400 font-mono">ID: {bk.id}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedService(srv)}
                          className="border border-gray-200 dark:border-purple-500/30 hover:border-[#8c3ddd] text-gray-700 dark:text-purple-100 text-xs font-bold px-3.5 py-1.5 rounded-lg transition"
                        >
                          {t.details}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Profile & Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4 animate-fade-in"
          onClick={closeSettings}
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                {t.profileTitle}
              </h3>
              <button
                type="button"
                onClick={closeSettings}
                disabled={settingsBusy}
                className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20 disabled:opacity-50"
                aria-label={t.close}
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} noValidate className="space-y-3.5">
              <div>
                <label htmlFor="profile-name" className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                  {t.nameLabel}
                </label>
                <input
                  id="profile-name"
                  type="text"
                  dir="auto"
                  maxLength={NAME_MAX}
                  autoComplete="name"
                  value={profileForm.name}
                  onChange={updateProfileField("name")}
                  aria-invalid={profileError.field === "name"}
                  className={profileFieldClass("name")}
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                  {pt.emailLabel}
                </label>
                <input
                  id="profile-email"
                  type="email"
                  dir="ltr"
                  value={user?.email || ""}
                  readOnly
                  aria-readonly="true"
                  aria-describedby="profile-email-hint"
                  className={`${settingsInputClass} text-left opacity-75 cursor-not-allowed`}
                />
                <p id="profile-email-hint" className="text-[11px] text-gray-400 dark:text-purple-300/60 mt-1">
                  {pt.emailReadOnly}
                </p>
              </div>

              <div>
                <label htmlFor="profile-phone" className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                  {t.phoneLabel}{" "}
                  <span className="text-[11px] text-gray-400 dark:text-purple-300/60 font-normal">{pt.optional}</span>
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={PHONE_MAX}
                  placeholder={pt.phonePlace}
                  value={profileForm.phone}
                  onChange={updateProfileField("phone")}
                  aria-invalid={profileError.field === "phone"}
                  className={`${profileFieldClass("phone")} text-left`}
                />
              </div>

              <div>
                <label htmlFor="profile-city" className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1">
                  {t.cityLabel}{" "}
                  <span className="text-[11px] text-gray-400 dark:text-purple-300/60 font-normal">{pt.optional}</span>
                </label>
                <input
                  id="profile-city"
                  type="text"
                  dir="auto"
                  maxLength={CITY_MAX}
                  autoComplete="address-level2"
                  placeholder={pt.cityPlace}
                  value={profileForm.city}
                  onChange={updateProfileField("city")}
                  aria-invalid={profileError.field === "city"}
                  className={profileFieldClass("city")}
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs font-bold text-gray-700 dark:text-purple-200">
                  {t.appearanceLabel}
                </span>
                <ThemeButton showLabel />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-700 dark:text-purple-200">
                  {t.languageLabel}
                </span>
                <LanguageButton />
              </div>

              {profileError.message && (
                <p role="alert" className="text-xs text-red-500 dark:text-rose-400 font-semibold">
                  {profileError.message}
                </p>
              )}

              <button
                type="submit"
                disabled={profileSaving}
                aria-busy={profileSaving}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {profileSaving ? pt.saving : t.save}
              </button>
            </form>

            {/* Change password */}
            <form
              onSubmit={handleChangePassword}
              noValidate
              className="pt-4 border-t border-gray-100 dark:border-purple-500/20 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-extrabold text-gray-900 dark:text-white">{pt.passwordTitle}</h4>
                  <p className="text-[11px] text-gray-500 dark:text-purple-200/70 mt-0.5 leading-relaxed">
                    {pt.passwordDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswords((v) => !v)}
                  className="p-1.5 rounded-full text-gray-400 hover:text-[#8c3ddd] hover:bg-gray-100 dark:hover:bg-purple-500/20 shrink-0"
                  aria-label={showPasswords ? pt.hidePassword : pt.showPassword}
                  aria-pressed={showPasswords}
                  title={showPasswords ? pt.hidePassword : pt.showPassword}
                >
                  {showPasswords ? <EyeOffIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
                </button>
              </div>

              {[
                { id: "currentPassword", label: pt.currentPassword, autoComplete: "current-password" },
                { id: "newPassword", label: pt.newPassword, autoComplete: "new-password", hint: pt.passwordHint },
                { id: "confirmPassword", label: pt.confirmPassword, autoComplete: "new-password" },
              ].map((field) => (
                <div key={field.id}>
                  <label
                    htmlFor={`profile-${field.id}`}
                    className="text-xs font-bold text-gray-700 dark:text-purple-200 block mb-1"
                  >
                    {field.label}
                  </label>
                  <input
                    id={`profile-${field.id}`}
                    type={showPasswords ? "text" : "password"}
                    dir="ltr"
                    autoComplete={field.autoComplete}
                    value={passwordForm[field.id]}
                    onChange={updatePasswordField(field.id)}
                    aria-invalid={passwordError.field === field.id}
                    className={`${passwordFieldClass(field.id)} text-left`}
                  />
                  {field.hint && (
                    <p className="text-[11px] text-gray-400 dark:text-purple-300/60 mt-1">{field.hint}</p>
                  )}
                </div>
              ))}

              {passwordError.message && (
                <p role="alert" className="text-xs text-red-500 dark:text-rose-400 font-semibold">
                  {passwordError.message}
                </p>
              )}

              <button
                type="submit"
                disabled={passwordSaving}
                aria-busy={passwordSaving}
                className="w-full py-2.5 rounded-xl border border-[#8c3ddd]/40 dark:border-fuchsia-400/40 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold hover:bg-purple-50 dark:hover:bg-purple-500/15 transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {passwordSaving ? pt.changingPassword : pt.changePasswordBtn}
              </button>
            </form>

            <div className="pt-4 border-t border-gray-100 dark:border-purple-500/20 space-y-2.5">
              <button
                type="button"
                onClick={handleRoleSwitch}
                className="w-full py-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/15 text-[#8c3ddd] dark:text-fuchsia-200 text-xs font-bold hover:bg-purple-100 dark:hover:bg-purple-500/25 transition"
              >
                {isProvider ? t.switchToCustomer : t.switchToProvider}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full py-2.5 rounded-xl border border-red-200 dark:border-rose-500/30 text-red-500 dark:text-rose-400 text-xs font-bold hover:bg-red-50 dark:hover:bg-rose-500/15 flex items-center justify-center gap-2 transition"
              >
                <LogoutIcon className="w-4 h-4" />
                {t.logoutBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
