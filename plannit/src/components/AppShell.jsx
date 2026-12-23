import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import BottomNav from "./BottomNav";
import { CosmicStarfield } from "./CosmicBackdrop";
import HeaderActions from "./HeaderActions";
import LanguageButton from "./LanguageButton";
import ThemeButton from "./ThemeButton";
import {
  BriefcaseIcon,
  CalendarIcon,
  ClipboardIcon,
  CompassIcon,
  HeartIcon,
  HomeIcon,
  LogoutIcon,
  SparklesIcon,
  UserIcon,
} from "./Icons";
import logo3 from "../assets/logo3.png";
import { eventText } from "../i18n/eventMessages";
import { adminText } from "../i18n/adminMessages";
import { bookingText } from "../i18n/bookingMessages";

export default function AppShell({ title, subtitle, showMobileLogo = false, children }) {
  const { t, language } = useLanguage();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const isProvider = user?.role === "provider";

  const navItems = isProvider
    ? [
        { to: "/provider", label: t.navProvider, Icon: BriefcaseIcon },
        { to: "/home", label: t.navHome, Icon: HomeIcon },
        { to: "/explore", label: t.navExplore, Icon: CompassIcon },
        { to: "/chat", label: t.navChat, Icon: SparklesIcon },
        { to: "/saved", label: t.navSaved, Icon: HeartIcon },
        { to: "/dashboard", label: t.navAccount, Icon: UserIcon },
      ]
    : [
        { to: "/home", label: t.navHome, Icon: HomeIcon },
        { to: "/events", label: eventText(language).navEvents, Icon: CalendarIcon },
        { to: "/explore", label: t.navExplore, Icon: CompassIcon },
        // Real booking requests (customers only; the route and the backend check the role)
        ...(user?.role === "customer"
          ? [{ to: "/bookings", label: bookingText(language).myBookingsTitle, Icon: ClipboardIcon }]
          : []),
        { to: "/chat", label: t.navChat, Icon: SparklesIcon },
        { to: "/saved", label: t.navSaved, Icon: HeartIcon },
        { to: "/dashboard", label: t.navAccount, Icon: UserIcon },
      ];

  // Administrators also get a link to the admin area (shown only for the "admin" role)
  if (user?.role === "admin") {
    navItems.unshift({ to: "/admin", label: adminText(language).adminTitle, Icon: BriefcaseIcon });
  }

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-[100dvh] bg-[#fcfcfd] dark:bg-[#070414] text-gray-900 dark:text-purple-50 relative flex">
      <CosmicStarfield />

      {/* Desktop & Tablet Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 shrink-0 sticky top-0 h-[100dvh] z-20 bg-white/95 dark:bg-[#110828]/85 backdrop-blur-xl border-e border-gray-100 dark:border-purple-500/20 px-5 py-6 justify-between">
        <div>
          {/* Brand Logo */}
          <button
            type="button"
            onClick={() => navigate(isProvider ? "/provider" : "/home")}
            className="flex items-center gap-3 mb-8 group focus:outline-none relative"
          >
            <span
              className="pointer-events-none hidden dark:block absolute -inset-3 rounded-full bg-fuchsia-500/20 blur-xl opacity-75 group-hover:opacity-100 transition"
              aria-hidden="true"
            />
            <img
              src={logo3}
              alt="PLANNIT"
              className="relative h-12 object-contain transition-transform duration-300 group-hover:scale-[1.03] dark:brightness-[1.65] dark:saturate-[1.15] dark:drop-shadow-[0_0_16px_rgba(217,70,239,0.55)]"
            />
          </button>

          {/* Primary Navigation */}
          <nav className="space-y-1.5" aria-label="Sidebar navigation">
            {navItems.map(({ to, label, Icon, badge }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-bold transition-all ${
                    isActive
                      ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
                      : "text-gray-600 dark:text-purple-200/80 hover:bg-purple-50 dark:hover:bg-purple-500/15 hover:text-[#8c3ddd] dark:hover:text-white"
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-5 h-5" />
                  {label}
                </span>
                {typeof badge === "number" && badge > 0 && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-[#8c3ddd] dark:bg-purple-900/70 dark:text-purple-100">
                    {badge}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Bottom Controls + User Card */}
        <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-purple-500/20">
          <div className="flex items-center justify-between gap-2">
            <LanguageButton />
            <ThemeButton showLabel />
          </div>

          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-gray-50 dark:bg-[#190e38] border border-gray-100 dark:border-purple-500/20">
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="flex items-center gap-2.5 min-w-0 text-start"
            >
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#6036de] to-[#c026d3] text-white font-bold text-sm flex items-center justify-center shrink-0">
                {(user?.name || "R").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                  {user?.name || "Reem"}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-purple-300/70 truncate">
                  {isProvider ? t.providerBadge : t.pro}
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title={t.logoutBtn}
              aria-label={t.logoutBtn}
              className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 transition"
            >
              <LogoutIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#0e0722]/85 backdrop-blur-xl border-b border-gray-100 dark:border-purple-500/20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
            {/* Mobile Left: Language */}
            <div className="flex items-center gap-2 md:hidden">
              <LanguageButton />
            </div>

            {/* Mobile Center: Logo or Title */}
            <div className="flex md:hidden items-center justify-center flex-1 min-w-0">
              {showMobileLogo ? (
                <div className="relative flex items-center justify-center">
                  <span
                    className="pointer-events-none hidden dark:block absolute -inset-2 rounded-full bg-fuchsia-500/20 blur-lg"
                    aria-hidden="true"
                  />
                  <img
                    src={logo3}
                    alt="PLANNIT"
                    className="relative h-10 object-contain dark:brightness-[1.65] dark:saturate-[1.15] dark:drop-shadow-[0_0_14px_rgba(217,70,239,0.55)]"
                  />
                </div>
              ) : (
                <h1 className="text-base font-bold text-gray-900 dark:text-white truncate">
                  {title}
                </h1>
              )}
            </div>

            {/* Desktop Left: Page Heading */}
            <div className="hidden md:block min-w-0">
              {title && (
                <h1 className="text-xl font-extrabold text-gray-900 dark:text-white tracking-tight truncate">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="text-xs text-gray-500 dark:text-purple-200/70 mt-0.5 truncate">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Right Actions: Theme (mobile), Search, Notifications */}
            <HeaderActions showTheme />
          </div>
        </header>

        {/* Scrollable Page Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:pb-10">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
