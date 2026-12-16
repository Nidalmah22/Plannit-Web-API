// Subtle space & orbital ambient accents for PLANNIT's celestial identity.
// Renders rich deep-space starfield + violet-magenta nebula in Dark Mode,
// and delicate orbital accents inside cosmic cards in both themes.
export function CosmicStarfield({ className = "" }) {
  return (
    <div className={`pointer-events-none fixed inset-0 z-0 overflow-hidden hidden dark:block ${className}`} aria-hidden="true">
      <div className="absolute inset-0 cosmic-bg-dark" />
      <div className="absolute inset-0 starfield-layer opacity-80" />
      {/* Nebula glow clouds */}
      <div className="absolute -top-24 -start-24 w-96 h-96 rounded-full bg-purple-600/20 blur-[110px]" />
      <div className="absolute top-1/3 -end-24 w-80 h-80 rounded-full bg-fuchsia-600/15 blur-[110px]" />
      <div className="absolute -bottom-24 start-1/3 w-96 h-96 rounded-full bg-indigo-700/20 blur-[120px]" />
      {/* Four-point twinkling stars matching PLANNIT logo star */}
      <span className="absolute top-[12%] start-[18%] text-fuchsia-300/70 text-xs animate-twinkle">✦</span>
      <span className="absolute top-[24%] end-[22%] text-purple-200/75 text-sm animate-twinkle-slow">✦</span>
      <span className="absolute bottom-[28%] start-[10%] text-purple-300/60 text-[10px] animate-twinkle">✦</span>
      <span className="absolute bottom-[18%] end-[14%] text-pink-300/70 text-xs animate-twinkle-slow">✦</span>
    </div>
  );
}

export function OrbitalDecor({ className = "" }) {
  return (
    <svg
      className={`pointer-events-none select-none ${className}`}
      viewBox="0 0 400 220"
      fill="none"
      aria-hidden="true"
    >
      <ellipse
        cx="210"
        cy="110"
        rx="175"
        ry="52"
        transform="rotate(-14 210 110)"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="6 6"
        opacity="0.32"
      />
      <ellipse
        cx="210"
        cy="110"
        rx="125"
        ry="34"
        transform="rotate(-14 210 110)"
        stroke="currentColor"
        strokeWidth="1"
        opacity="0.2"
      />
      <path
        d="M342 42l3.5 9.5L355 55l-9.5 3.5L342 68l-3.5-9.5L329 55l9.5-3.5L342 42z"
        fill="currentColor"
        opacity="0.85"
      />
      <circle cx="72" cy="148" r="2.5" fill="currentColor" opacity="0.65" />
      <circle cx="310" cy="166" r="2" fill="currentColor" opacity="0.55" />
    </svg>
  );
}
