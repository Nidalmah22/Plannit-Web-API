// Inline cosmic SVG fallback so broken or offline images never show ugly browser error icons
const SVG_FALLBACK = `
<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#190a40"/>
      <stop offset="50%" stop-color="#5b21e6"/>
      <stop offset="100%" stop-color="#a21caf"/>
    </linearGradient>
    <radialGradient id="glow" cx="75%" cy="25%" r="55%">
      <stop offset="0%" stop-color="#f0abfc" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#190a40" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="800" height="500" fill="url(#bg)"/>
  <rect width="800" height="500" fill="url(#glow)"/>
  <ellipse cx="400" cy="250" rx="220" ry="62" transform="rotate(-18 400 250)" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2.5"/>
  <circle cx="150" cy="120" r="2.5" fill="#fff" opacity="0.8"/>
  <circle cx="640" cy="110" r="3" fill="#f0abfc" opacity="0.9"/>
  <circle cx="220" cy="390" r="2" fill="#e9d5ff" opacity="0.7"/>
  <circle cx="600" cy="360" r="2.5" fill="#fff" opacity="0.8"/>
  <text x="400" y="262" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="38" font-weight="800" letter-spacing="8" fill="#ffffff" opacity="0.95">PLANNIT</text>
</svg>
`.trim();

export const FALLBACK_IMG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(SVG_FALLBACK)}`;

export function handleImgError(e) {
  e.currentTarget.onerror = null;
  e.currentTarget.src = FALLBACK_IMG;
}
