/* ------------------------------------------------------------------ */
/* hand drawn loadout glyphs — the longsword and the tee from the      */
/* reference home art, drawn as vectors so they stay crisp at any size */
/* ------------------------------------------------------------------ */

export function SwordArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="sw-blade" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#d7e6f7" />
          <stop offset="0.72" stopColor="#93a9c4" />
          <stop offset="1" stopColor="#eaf4ff" />
        </linearGradient>
        <linearGradient id="sw-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe9ae" />
          <stop offset="1" stopColor="#c08a1c" />
        </linearGradient>
        <linearGradient id="sw-grip" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4c3b66" />
          <stop offset="1" stopColor="#1b1526" />
        </linearGradient>
      </defs>
      <g transform="rotate(42 32 32)">
        <path
          d="M32 3 L37.6 13 L37.6 37 L26.4 37 L26.4 13 Z"
          fill="url(#sw-blade)"
          stroke="#0b1220"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path d="M32 6 L32 35" stroke="#ffffff" strokeWidth="1.7" opacity="0.9" />
        <path d="M29 15 L29 34" stroke="#7f97b4" strokeWidth="0.9" opacity="0.65" />
        <rect x="16.8" y="36.4" width="30.4" height="4.8" rx="2.4" fill="url(#sw-gold)" stroke="#5c3c06" strokeWidth="0.9" />
        <rect x="28.5" y="41" width="7" height="12" rx="2.5" fill="url(#sw-grip)" stroke="#0b1220" strokeWidth="0.9" />
        <path d="M30 43 L30 51 M34 43 L34 51" stroke="#7a659c" strokeWidth="0.8" opacity="0.85" />
        <circle cx="32" cy="55.4" r="3.6" fill="url(#sw-gold)" stroke="#5c3c06" strokeWidth="0.9" />
      </g>
    </svg>
  );
}

export function ShirtArt({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 60" className={className} role="img" aria-hidden>
      <defs>
        <linearGradient id="sh-body" x1="0.1" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#9deaff" />
          <stop offset="0.48" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0a6f9c" />
        </linearGradient>
        <linearGradient id="sh-arm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c4f5ff" />
          <stop offset="1" stopColor="#128fbe" />
        </linearGradient>
      </defs>
      <path d="M20 9 L8.5 18 L12.8 28.5 L20 25.4 Z" fill="url(#sh-arm)" stroke="#062a3c" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M44 9 L55.5 18 L51.2 28.5 L44 25.4 Z" fill="url(#sh-arm)" stroke="#062a3c" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M20 9 Q32 15.5 44 9 L48 12 L48 49.5 Q32 55 16 49.5 L16 12 Z" fill="url(#sh-body)" stroke="#062a3c" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M23.5 9.2 Q32 18 40.5 9.2" fill="none" stroke="#e8fbff" strokeWidth="2.1" strokeLinecap="round" />
      <path d="M20 15 L20 45" stroke="#e8fbff" strokeWidth="1.7" opacity="0.4" strokeLinecap="round" />
      <path d="M18 46 Q32 50.5 46 46" fill="none" stroke="#0a6a92" strokeWidth="1.7" opacity="0.75" strokeLinecap="round" />
    </svg>
  );
}
