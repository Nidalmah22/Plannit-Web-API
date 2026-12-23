import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useAppData } from "../context/AppDataContext";
import { useLanguage } from "../context/LanguageContext";
import { OrbitalDecor } from "../components/CosmicBackdrop";
import LanguageButton from "../components/LanguageButton";
import ThemeButton from "../components/ThemeButton";
import {
  BriefcaseIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  SparklesIcon,
  UserIcon,
  XIcon,
} from "../components/Icons";
import logo1 from "../assets/logo1.png";
import { authText, getAuthErrorMessage, takeSessionNotice, validateAuthForm } from "../i18n/authMessages";
import { homePathFor, homeText } from "../i18n/homeMessages";

// Client-side checks mirror the backend (validators/auth.validators.js)
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BUSINESS_NAME_MAX = 120;

const inputClass =
  "w-full bg-gray-50 dark:bg-[#1e1240] border border-transparent dark:border-purple-500/25 p-3.5 ps-11 pe-11 rounded-xl text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-purple-300/45 outline-none focus:ring-2 focus:ring-[#8c3ddd] dark:focus:ring-fuchsia-400 transition";

function Field({ label, icon: IconComp, right, endSlot, ...inputProps }) {
  return (
    <div>
      <div className="flex justify-between items-center mb-1.5">
        <label
          htmlFor={inputProps.id}
          className="text-xs font-bold text-gray-700 dark:text-purple-100 block"
        >
          {label}
        </label>
        {right}
      </div>
      <div className="relative">
        <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none">
          <IconComp className="h-5 w-5 text-gray-400 dark:text-purple-300/60" />
        </div>
        <input {...inputProps} className={inputClass} />
        {endSlot && (
          <div className="absolute inset-y-0 end-0 pe-3 flex items-center">{endSlot}</div>
        )}
      </div>
    </div>
  );
}

export default function Login() {
  const { t, language } = useLanguage();
  const { signIn, signUp } = useAuth();
  const { pushToast } = useAppData();
  const navigate = useNavigate();
  const authMsg = authText(language);
  // Links from the homepage can open the sign-up tab (?mode=signup) and pre-select
  // the provider account type (?type=provider). The server still decides the role.
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState(() => (searchParams.get("mode") === "signup" ? "signUp" : "signIn"));
  const [accountType, setAccountType] = useState(() =>
    searchParams.get("type") === "provider" ? "provider" : "customer"
  );
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", businessName: "" });
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forgot password modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetSent, setResetSent] = useState(false);
  const [resetErr, setResetErr] = useState("");

  // Signed out because the account was suspended: say so once
  const [blockedNotice, setBlockedNoticeShown] = useState(false);
  useEffect(() => {
    if (takeSessionNotice() === "blocked") setBlockedNoticeShown(true);
  }, []);
  useEffect(() => {
    if (blockedNotice) setFormError(authText(language).errAccountBlocked);
  }, [blockedNotice, language]);

  const update = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const goAfterAuth = (role) => {
    navigate(homePathFor(role), { replace: true });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const errorKey = validateAuthForm({ mode, accountType, ...form });
    if (errorKey) {
      setFormError(authMsg[errorKey]);
      return;
    }

    setFormError("");
    setIsSubmitting(true);
    try {
      // Sign-up sends the chosen account type; the server creates the matching role
      // (customer or provider, never admin). Sign-in uses the role stored on the server.
      // Providers also send their business name, which the server saves to the provider profile.
      const sessionUser =
        mode === "signUp"
          ? await signUp({
              name: form.name,
              email: form.email,
              password: form.password,
              accountType,
              ...(accountType === "provider" ? { businessName: form.businessName } : {}),
            })
          : await signIn({ email: form.email, password: form.password });

      // Redirect by the role the server returned, not by the selector
      goAfterAuth(sessionUser.role);
    } catch (err) {
      setFormError(getAuthErrorMessage(err, language));
      setIsSubmitting(false);
    }
  };

  const handleResetSubmit = (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(resetEmail.trim())) {
      setResetErr(t.errEmail);
      return;
    }
    setResetErr("");
    setResetSent(true);
    pushToast(t.resetSentMsg, "success");
  };

  const accountTypes = [
    { id: "customer", label: t.customer, Icon: UserIcon },
    { id: "provider", label: t.provider, Icon: BriefcaseIcon },
  ];

  return (
    <div className="min-h-[100dvh] w-full relative overflow-x-hidden bg-gradient-to-b from-[#6036de] via-[#4a2db8] to-[#2d2a7c] dark:cosmic-bg-dark flex flex-col">
      {/* Space starfield & nebula glow */}
      <div className="pointer-events-none fixed inset-0 starfield-layer opacity-40 dark:opacity-85" aria-hidden="true" />
      <div className="pointer-events-none fixed -top-32 -start-32 w-96 h-96 rounded-full bg-fuchsia-500/20 blur-[120px]" aria-hidden="true" />
      <div className="pointer-events-none fixed -bottom-32 -end-32 w-96 h-96 rounded-full bg-purple-400/20 dark:bg-purple-600/25 blur-[120px]" aria-hidden="true" />

      {/* Top Controls */}
      <div className="relative z-10 w-full max-w-6xl mx-auto px-5 pt-5 flex items-center justify-end gap-2.5">
        <Link
          to="/"
          data-testid="login-back-home"
          className="me-auto text-xs sm:text-sm font-bold text-white/90 hover:text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-full px-4 py-2 backdrop-blur-md transition"
        >
          {homeText(language).backToHome}
        </Link>
        <ThemeButton variant="glass" />
        <LanguageButton variant="glass" />
      </div>

      {/* Main Responsive Layout: Stacked Mobile, Split Showcase Desktop */}
      <div className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-5 py-6 flex flex-col lg:flex-row items-center justify-center gap-8 lg:gap-16">
        {/* Brand Showcase Side */}
        <div className="flex flex-col items-center lg:items-start text-center lg:text-start max-w-md relative">
          <OrbitalDecor className="hidden lg:block w-80 text-fuchsia-200/60 absolute -top-16 -end-16" />

          <div className="relative w-[116px] h-[116px] lg:w-[136px] lg:h-[136px] rounded-[30px] border border-white/35 dark:border-fuchsia-400/30 bg-white/95 dark:bg-[#1a0d3d]/55 p-3 shadow-2xl dark:shadow-[0_0_45px_rgba(192,38,211,0.35)] flex items-center justify-center mb-4 backdrop-blur-xl animate-float-slow">
            <span
              className="pointer-events-none hidden dark:block absolute inset-2 rounded-full bg-fuchsia-500/25 blur-xl"
              aria-hidden="true"
            />
            <img
              src={logo1}
              alt="PLANNIT"
              className="relative w-full h-full object-contain dark:brightness-[1.7] dark:saturate-[1.15] dark:drop-shadow-[0_0_18px_rgba(232,121,249,0.65)]"
            />
          </div>

          <p className="text-white/90 text-sm font-semibold tracking-wide">{t.appDesc}</p>

          <div className="hidden lg:block mt-6 space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-purple-100 text-xs font-bold backdrop-blur-md">
              <SparklesIcon className="w-3.5 h-3.5 text-fuchsia-300" />
              {t.aiBannerBadge}
            </span>
            <h1 className="text-4xl font-extrabold text-white leading-tight">
              {t.cosmicTagline}
            </h1>
            <p className="text-purple-100/80 text-sm leading-relaxed">{t.cosmicSub}</p>
          </div>
        </div>

        {/* Auth Form Card */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="w-full max-w-md bg-white dark:bg-[#140b2c]/90 dark:backdrop-blur-2xl dark:border dark:border-purple-500/30 rounded-[36px] p-6 sm:p-8 flex flex-col shadow-2xl"
        >
          {/* Sign In / Sign Up Tabs */}
          <div className="flex justify-between mb-7 border-b border-gray-100 dark:border-purple-500/20">
            {[
              { id: "signIn", label: t.signInTab },
              { id: "signUp", label: t.signUpTab },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setFormError("");
                }}
                className={`w-1/2 pb-3 font-bold text-base transition border-b-2 -mb-[1px] ${
                  mode === tab.id
                    ? "text-[#8c3ddd] dark:text-fuchsia-300 border-[#8c3ddd] dark:border-fuchsia-400"
                    : "text-gray-400 dark:text-purple-300/50 border-transparent hover:text-gray-600 dark:hover:text-purple-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Account Type: chosen only when creating an account (sign-in uses the stored role) */}
          {mode === "signUp" && (
            <>
              <p className="text-xs font-bold text-gray-500 dark:text-purple-300/80 mb-2.5 uppercase tracking-wider">
                {t.accType}
              </p>
              <div className="grid grid-cols-2 bg-gray-50 dark:bg-[#1d113d] rounded-2xl mb-5 p-1 gap-1.5">
                {accountTypes.map(({ id, label, Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAccountType(id)}
                    aria-pressed={accountType === id}
                    className={`py-2.5 rounded-xl text-sm flex items-center justify-center gap-2 transition-all ${
                      accountType === id
                        ? "bg-white dark:bg-[#8c3ddd] text-[#8c3ddd] dark:text-white font-bold shadow-sm"
                        : "text-gray-500 dark:text-purple-200/70 font-medium hover:text-gray-700 dark:hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="space-y-4">
            {mode === "signUp" && (
              <Field
                id="name"
                label={t.nameLabel}
                icon={UserIcon}
                type="text"
                autoComplete="name"
                placeholder={t.namePlace}
                value={form.name}
                onChange={update("name")}
              />
            )}

            <Field
              id="email"
              label={t.emailLabel}
              icon={MailIcon}
              type="email"
              autoComplete="email"
              placeholder="alex@example.com"
              value={form.email}
              onChange={update("email")}
            />

            <Field
              id="password"
              label={t.passLabel}
              icon={LockIcon}
              type={showPass ? "text" : "password"}
              autoComplete={mode === "signIn" ? "current-password" : "new-password"}
              placeholder="••••••••"
              value={form.password}
              onChange={update("password")}
              right={
                mode === "signIn" && (
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(form.email);
                      setResetSent(false);
                      setResetErr("");
                      setForgotOpen(true);
                    }}
                    className="text-xs text-[#8c3ddd] dark:text-fuchsia-300 font-bold hover:underline"
                  >
                    {t.forgot}
                  </button>
                )
              }
              endSlot={
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="text-gray-400 hover:text-[#8c3ddd] dark:hover:text-fuchsia-300 p-1"
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <EyeOffIcon className="w-4 h-4" /> : <EyeIcon className="w-4 h-4" />}
                </button>
              }
            />

            {mode === "signUp" && accountType === "provider" && (
              <div>
                <Field
                  id="businessName"
                  label={authMsg.businessNameLabel}
                  icon={BriefcaseIcon}
                  type="text"
                  autoComplete="organization"
                  maxLength={BUSINESS_NAME_MAX}
                  required
                  aria-describedby="businessName-hint"
                  placeholder={authMsg.businessNamePlace}
                  value={form.businessName}
                  onChange={update("businessName")}
                />
                <p
                  id="businessName-hint"
                  className="mt-1.5 text-[11px] text-gray-400 dark:text-purple-300/60 leading-relaxed"
                >
                  {authMsg.businessNameHint}
                </p>
              </div>
            )}

            {formError && (
              <p role="alert" className="text-xs text-red-500 dark:text-rose-400 font-semibold">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="w-full bg-gradient-to-r from-[#7b2fe0] to-[#9b2fd9] text-white font-bold py-3.5 rounded-xl shadow-cosmic hover:opacity-95 active:scale-[0.99] transition mt-1 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? authMsg.pleaseWait : mode === "signIn" ? t.signInBtn : t.signUpBtn}
            </button>
          </div>
        </form>
      </div>

      {/* Footer brand */}
      <footer className="relative z-10 text-center py-4">
        <p className="text-white/70 text-[10px] font-bold tracking-[0.2em] uppercase">
          {t.footerBrand}
        </p>
      </footer>

      {/* Forgot Password Modal */}
      {forgotOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setForgotOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-white dark:bg-[#150c2e] border border-gray-100 dark:border-purple-500/30 rounded-3xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-gray-900 dark:text-white">
                {t.forgotTitle}
              </h3>
              <button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="p-1.5 rounded-full text-gray-400 hover:bg-gray-100 dark:hover:bg-purple-500/20"
                aria-label={t.close}
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-gray-500 dark:text-purple-200/75 leading-relaxed">
              {t.forgotDesc}
            </p>

            {resetSent ? (
              <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-500/15 text-xs font-bold text-[#8c3ddd] dark:text-fuchsia-200">
                {t.resetSentMsg}
              </div>
            ) : (
              <form onSubmit={handleResetSubmit} className="space-y-3">
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="alex@example.com"
                  className="w-full bg-gray-50 dark:bg-[#1e1240] border border-gray-200 dark:border-purple-500/25 rounded-xl px-4 py-3 text-sm text-gray-900 dark:text-white outline-none focus:ring-2 focus:ring-[#8c3ddd]"
                />
                {resetErr && <p className="text-xs text-red-500 font-semibold">{resetErr}</p>}
                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white text-xs font-bold shadow-cosmic"
                >
                  {t.sendResetBtn}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
