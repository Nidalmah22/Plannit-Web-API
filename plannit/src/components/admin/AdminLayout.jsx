import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { CosmicStarfield } from "../CosmicBackdrop";
import LanguageButton from "../LanguageButton";
import ThemeButton from "../ThemeButton";
import { BriefcaseIcon, ClipboardIcon, CompassIcon, HomeIcon, LogoutIcon, SparklesIcon, UserIcon, UsersIcon } from "../Icons";
import logo3 from "../../assets/logo3.png";
import { adminText } from "../../i18n/adminMessages";
import { manageText } from "../../i18n/adminManageMessages";
import { businessText } from "../../i18n/adminBusinessMessages";

const navLinkClass = ({ isActive }) =>
  `flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition-all ${
    isActive
      ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white shadow-cosmic"
      : "text-gray-600 dark:text-purple-200/80 hover:bg-purple-50 dark:hover:bg-purple-500/15 hover:text-[#8c3ddd] dark:hover:text-white"
  }`;

const mobileNavClass = ({ isActive }) =>
  `flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
    isActive
      ? "bg-gradient-to-r from-[#6036de] to-[#9b2fd9] text-white"
      : "text-gray-600 dark:text-purple-200/80 bg-gray-50 dark:bg-white/5"
  }`;

/**
 * Layout of the admin area (/admin/...): its own navigation, separate from the customer
 * and provider AppShell. Access is decided by the route (role "admin" from the server)
 * and, for every request, by the backend.
 */
export default function AdminLayout({ title, subtitle, actions, children }) {
  const { language } = useLanguage();
  const text = adminText(language);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const nav = manageText(language).nav;
  const navItems = [
    { to: "/admin", label: nav.overview, Icon: SparklesIcon, end: true },
    { to: "/admin/listings", label: nav.listings, Icon: BriefcaseIcon },
    { to: "/admin/users", label: nav.users, Icon: UsersIcon },
    { to: "/admin/providers", label: nav.providers, Icon: UserIcon },
    { to: "/admin/businesses", label: businessText(language).navBusinesses, Icon: HomeIcon },
    { to: "/admin/bookings", label: nav.bookings, Icon: ClipboardIcon },
    { to: "/admin/categories", label: nav.categories, Icon: CompassIcon },
  ];

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <div className="min-h-[100dvh] bg-[#fcfcfd] dark:bg-[#070414] text-gray-900 dark:text-purple-50 relative flex">
      <CosmicStarfield />

      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 lg:w-72 shrink-0 sticky top-0 h-[100dvh] z-20 bg-white/95 dark:bg-[#110828]/85 backdrop-blur-xl border-e border-gray-100 dark:border-purple-500/20 px-5 py-6 justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate("/admin")}
            className="flex items-center gap-3 mb-2 focus:outline-none"
          >
            <img
              src={logo3}
              alt="PLANNIT"
              className="h-12 object-contain dark:brightness-[1.65] dark:saturate-[1.15] dark:drop-shadow-[0_0_16px_rgba(217,70,239,0.55)]"
            />
          </button>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#8c3ddd] dark:text-fuchsia-300 mb-6 px-1">
            {text.adminTitle}
          </p>

          <nav className="space-y-1.5" aria-label={text.adminTitle}>
            {navItems.map(({ to, label, Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={navLinkClass}>
                <Icon className="w-5 h-5" />
                {label}
              </NavLink>
            ))}
            <NavLink to="/home" className={navLinkClass({ isActive: false })}>
              <HomeIcon className="w-5 h-5" />
              {text.navBackToApp}
            </NavLink>
          </nav>
        </div>

        <div className="space-y-3 pt-4 border-t border-gray-100 dark:border-purple-500/20">
          <div className="flex items-center justify-between gap-2">
            <LanguageButton />
            <ThemeButton showLabel />
          </div>
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-gray-50 dark:bg-[#190e38] border border-gray-100 dark:border-purple-500/20">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#6036de] to-[#c026d3] text-white font-bold text-sm flex items-center justify-center shrink-0">
                {(user?.name || "A").charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p dir="auto" className="text-xs font-bold text-gray-900 dark:text-white truncate">
                  {user?.name}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-purple-300/70 truncate">{text.adminBadge}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title={text.logout}
              aria-label={text.logout}
              className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 transition"
            >
              <LogoutIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col relative">
        <header className="sticky top-0 z-20 bg-white/90 dark:bg-[#0e0722]/85 backdrop-blur-xl border-b border-gray-100 dark:border-purple-500/20">
          {/* Mobile top bar */}
          <div className="md:hidden px-4 pt-3 pb-2 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img src={logo3} alt="PLANNIT" className="h-8 object-contain dark:brightness-[1.65]" />
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#8c3ddd] dark:text-fuchsia-300">
                  {text.adminTitle}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <LanguageButton />
                <ThemeButton />
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label={text.logout}
                  className="p-2 rounded-xl text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/15 transition"
                >
                  <LogoutIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
            <nav className="flex gap-2 overflow-x-auto" aria-label={text.adminTitle}>
              {navItems.map(({ to, label, Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={mobileNavClass}>
                  <Icon className="w-4 h-4" />
                  {label}
                </NavLink>
              ))}
              <NavLink to="/home" className={mobileNavClass({ isActive: false })}>
                <HomeIcon className="w-4 h-4" />
                {text.navBackToApp}
              </NavLink>
            </nav>
          </div>

          {/* Page heading */}
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 md:py-4 flex flex-wrap items-center justify-between gap-3 border-t md:border-t-0 border-gray-100 dark:border-purple-500/15">
            <div className="min-w-0">
              <h1 className="text-lg md:text-xl font-extrabold text-gray-900 dark:text-white tracking-tight truncate">{title}</h1>
              {subtitle && <p className="text-xs text-gray-500 dark:text-purple-200/70 mt-0.5">{subtitle}</p>}
            </div>
            {actions}
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-10">{children}</main>
      </div>
    </div>
  );
}
