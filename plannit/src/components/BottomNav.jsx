import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {
  BriefcaseIcon,
  CalendarIcon,
  CompassIcon,
  HeartIcon,
  HomeIcon,
  SparklesIcon,
  UserIcon,
} from "./Icons";
import { eventText } from "../i18n/eventMessages";

export default function BottomNav() {
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const isProvider = user?.role === "provider";

  const items = isProvider
    ? [
        { to: "/provider", labelKey: "navProvider", Icon: BriefcaseIcon },
        { to: "/explore", labelKey: "navExplore", Icon: CompassIcon },
        { to: "/chat", labelKey: "navChat", Icon: SparklesIcon },
        { to: "/dashboard", labelKey: "navAccount", Icon: UserIcon },
      ]
    : [
        { to: "/home", labelKey: "navHome", Icon: HomeIcon },
        { to: "/events", label: eventText(language).navEvents, Icon: CalendarIcon },
        { to: "/explore", labelKey: "navExplore", Icon: CompassIcon },
        { to: "/chat", labelKey: "navChat", Icon: SparklesIcon },
        { to: "/saved", labelKey: "navSaved", Icon: HeartIcon },
        { to: "/dashboard", labelKey: "navAccount", Icon: UserIcon },
      ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#110828]/90 backdrop-blur-xl border-t border-gray-100 dark:border-purple-500/20 px-3 pt-2 pb-safe flex justify-around items-center shadow-[0_-8px_24px_rgba(15,10,40,0.06)] dark:shadow-[0_-8px_30px_rgba(0,0,0,0.45)]"
    >
      {items.map(({ to, labelKey, label, Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center min-w-[56px] py-1 rounded-xl transition ${
              isActive
                ? "text-[#8c3ddd] dark:text-fuchsia-300"
                : "text-gray-400 dark:text-purple-300/60 hover:text-gray-600 dark:hover:text-purple-200"
            }`
          }
        >
          {({ isActive }) => (
            <>
              <div
                className={`p-1 rounded-xl transition ${
                  isActive ? "bg-purple-50 dark:bg-purple-500/20" : ""
                }`}
              >
                <Icon
                  className="w-5 h-5"
                  fill={
                    isActive && Icon !== CompassIcon && Icon !== SparklesIcon && Icon !== CalendarIcon
                      ? "currentColor"
                      : "none"
                  }
                />
              </div>
              <span className="text-[11px] font-bold mt-0.5">{label ?? t[labelKey]}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
