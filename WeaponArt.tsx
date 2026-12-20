import type { WeaponId } from "./weapons";

/* ------------------------------------------------------------------ */
/* hand drawn side views — no emoji, no bitmaps, scales to any size     */
/* ------------------------------------------------------------------ */

type Parts = {
  /** overall silhouette kind */
  body: "bolt" | "bullpup" | "heavy" | "rail" | "rifle" | "pump" | "pistol";
  metal: string;
  dark: string;
  wood?: string;
  accent: string;
};

const LOOK: Record<WeaponId, Parts> = {
  awm: { body: "bolt", metal: "#6b7480", dark: "#232830", wood: "#7a5631", accent: "#6ad0ff" },
  rail: { body: "rail", metal: "#a9e2ef", dark: "#1f3b45", accent: "#7ef0ff" },
  heavy: { body: "heavy", metal: "#9a8a68", dark: "#312a20", wood: "#5b4326", accent: "#ffb12e" },
  viper: { body: "bullpup", metal: "#46614f", dark: "#16241d", accent: "#34d399" },
  nova: { body: "bolt", metal: "#9a9ee4", dark: "#22233d", accent: "#a78bfa" },
  titan: { body: "heavy", metal: "#d8b354", dark: "#362d1c", wood: "#7a5c22", accent: "#f59e0b" },
  havoc: { body: "rifle", metal: "#8a545c", dark: "#241619", accent: "#fb7185" },
  ghost: { body: "rifle", metal: "#68784f", dark: "#1b2216", accent: "#a3e635" },
  breacher: { body: "pump", metal: "#64686f", dark: "#1d2024", wood: "#6b4526", accent: "#fb923c" },
  sidearm: { body: "pistol", metal: "#9aa4b4", dark: "#191c21", accent: "#cbd5e1" },
};

/** length of the barrel per silhouette, in viewBox units */
/** hex helpers so the metal never crushes to pure black on dark cards */
const toRgb = (c: string) => {
  const h = c.replace("#", "");
  const n = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)] as const;
};
const mix = (a: string, b: string, t: number) => {
  const A = toRgb(a);
  const B = toRgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};

const REACH: Record<Parts["body"], number> = { bolt: 84, rail: 92, heavy: 86, bullpup: 78, rifle: 80, pump: 78, pistol: 62 };

export default function WeaponArt({ id, className = "", level = 1 }: { id: WeaponId; className?: string; level?: number }) {
  const L = LOOK[id] ?? LOOK.awm;
  const u = `w-${id}`;
  const reach = REACH[L.body];
  const gold = level >= 5;
  return (
    <svg viewBox="0 0 128 44" className={className} preserveAspectRatio="xMidYMid meet" role="img" aria-label={id}>
      <defs>
        <linearGradient id={`${u}-metal`} x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.16" stopColor={L.metal} />
          <stop offset="0.62" stopColor={mix(L.metal, L.dark, 0.5)} />
          <stop offset="1" stopColor={mix(L.dark, "#8fa6c4", 0.38)} />
        </linearGradient>
        <linearGradient id={`${u}-dark`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix(L.dark, L.metal, 0.35)} />
          <stop offset="1" stopColor={mix(L.dark, "#8fa6c4", 0.3)} />
        </linearGradient>
        <linearGradient id={`${u}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={L.wood ?? L.dark} />
          <stop offset="1" stopColor={mix(L.wood ?? L.dark, "#2a1a08", 0.55)} />
        </linearGradient>
        <radialGradient id={`${u}-lens`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.28" stopColor={L.accent} />
          <stop offset="1" stopColor="#04121a" />
        </radialGradient>
        <filter id={`${u}-glow`} x="-30%" y="-60%" width="170%" height="230%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* soft shadow so the rifle sits on the card instead of floating */}
      <ellipse cx="64" cy="39" rx="46" ry="3" fill="#000" opacity="0.45" />

      <g filter={level >= 3 ? `url(#${u}-glow)` : undefined}>
        {/* ---------------- stock ---------------- */}
        {L.body === "pump" ? (
          <path d="M2 21 L16 19 L18 27 L4 29 Z" fill={`url(#${u}-wood)`} stroke="#00000066" strokeWidth="0.8" />
        ) : L.body === "pistol" ? null : L.body === "bullpup" ? (
          <path d="M6 18 L30 16 L32 26 L8 28 Z" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.8" />
        ) : (
          <>
            <path d="M3 20 L17 17.5 L19 26 L7 28.5 Z" fill={`url(#${u}-wood)`} stroke="#00000066" strokeWidth="0.8" />
            <path d="M3 20 L8 19.5 L9 27 L7 28.5 Z" fill="#00000044" />
            {/* cheek rest */}
            <rect x="10" y="15.5" width="9" height="2.6" rx="1.2" fill={L.dark} stroke="#00000055" strokeWidth="0.6" />
          </>
        )}

        {/* ---------------- receiver ---------------- */}
        {L.body === "pistol" ? (
          <>
            <rect x="24" y="14" width="40" height="9" rx="1.6" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.8" />
            <rect x="26" y="15.4" width="34" height="1.5" rx="0.7" fill="#ffffff" opacity="0.22" />
            {/* slide serrations */}
            {Array.from({ length: 4 }).map((_, i) => (
              <rect key={i} x={30 + i * 3.4} y="17.4" width="1" height="4.4" fill="#00000055" />
            ))}
            <path d="M28 22.4 L25.5 36 L37 36 L39.5 22.4 Z" fill={`url(#${u}-dark)`} stroke="#00000066" strokeWidth="0.7" />
            <path d="M31 25 L30 33" stroke="#ffffff" strokeWidth="0.7" opacity="0.18" />
            <rect x="38" y="22.6" width="3" height="1.4" rx="0.4" fill={L.dark} />
          </>
        ) : (
          <>
            <rect x="14" y="15.6" width="40" height="9.4" rx="1.7" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.8" />
            <rect x="15" y="16.8" width="38" height="1.6" rx="0.8" fill="#ffffff" opacity="0.2" />
            {/* ejection port + charging handle */}
            <rect x="26" y="18.6" width="10" height="3.2" rx="0.8" fill="#05070c" opacity="0.75" />
            <rect x="24" y="18.2" width="2.4" height="4" rx="0.6" fill={L.metal} opacity="0.8" />
            {/* fire selector */}
            <circle cx="20" cy="22" r="1.1" fill={L.accent} opacity="0.9" />
            {/* rail on top of the receiver */}
            {Array.from({ length: 9 }).map((_, i) => (
              <rect key={i} x={17 + i * 3.4} y="14.2" width="2.2" height="1.5" rx="0.3" fill="#05070c" opacity="0.65" />
            ))}
          </>
        )}

        {/* ---------------- barrel assembly ---------------- */}
        {L.body === "pump" ? (
          <>
            <rect x="50" y="15.8" width={reach - 46} height="5.4" rx="1" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.7" />
            <rect x="44" y="21.4" width="30" height="5.6" rx="2.2" fill={`url(#${u}-wood)`} stroke="#00000055" strokeWidth="0.6" />
            <rect x="47" y="22.6" width="24" height="1.1" rx="0.5" fill="#ffffff" opacity="0.16" />
            <rect x={reach - 2} y="15" width="7" height="7" rx="1" fill={`url(#${u}-dark)`} />
            <circle cx={reach + 6} cy="18.5" r="1.7" fill="#05070c" />
          </>
        ) : L.body === "pistol" ? (
          <>
            <rect x="62" y="15.6" width="8" height="6.2" rx="1" fill={`url(#${u}-dark)`} />
            <circle cx="70.6" cy="18.7" r="1.9" fill="#05070c" stroke={L.accent} strokeWidth="0.5" opacity="0.9" />
          </>
        ) : (
          <>
            {/* main tube */}
            <rect x="50" y="16.6" width={reach - 46} height="5.2" rx="1" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.7" />
            <rect x="50" y="17.4" width={reach - 46} height="1.1" rx="0.5" fill="#ffffff" opacity="0.18" />
            {/* suppressor / muzzle brake */}
            {L.body === "bolt" || L.body === "rail" ? (
              <rect x={reach} y="15.4" width="12" height="7.6" rx="2.4" fill={`url(#${u}-dark)`} stroke="#00000066" strokeWidth="0.7" />
            ) : (
              <>
                <rect x={reach - 2} y="15.2" width="8" height="8" rx="1" fill={`url(#${u}-dark)`} />
                {Array.from({ length: 3 }).map((_, i) => (
                  <rect key={i} x={reach} y={16.4 + i * 2.2} width="5.4" height="0.9" rx="0.4" fill="#ffffff" opacity="0.16" />
                ))}
              </>
            )}
            <circle cx={reach + 6} cy="19.2" r="1.8" fill="#05070c" stroke={L.accent} strokeWidth="0.45" opacity="0.85" />

            {/* handguard vents */}
            {L.body === "rifle" || L.body === "bullpup" ? (
              <g fill="#05070c" opacity="0.6">
                {Array.from({ length: 5 }).map((_, i) => (
                  <rect key={i} x={56 + i * 5.2} y="18.4" width="3" height="1.8" rx="0.6" />
                ))}
              </g>
            ) : null}

            {/* under-barrel rail + bipod on the heavies */}
            {L.body === "heavy" && (
              <>
                <rect x="58" y="22" width="30" height="2.4" rx="0.8" fill={`url(#${u}-dark)`} />
                <path d="M64 24.4 L60 32 M80 24.4 L84 32" stroke={L.metal} strokeWidth="1.4" strokeLinecap="round" />
              </>
            )}
            {L.body === "bullpup" && <rect x="30" y="12.2" width="18" height="3.6" rx="1.2" fill={`url(#${u}-dark)`} />}
            {/* bolt handle */}
            {L.body === "bolt" && (
              <>
                <rect x="58" y="19.8" width="9" height="2.2" rx="1" fill={L.dark} />
                <circle cx="67.6" cy="20.9" r="2.4" fill={L.metal} stroke="#00000066" strokeWidth="0.6" />
              </>
            )}
          </>
        )}

        {/* ---------------- scope ---------------- */}
        {L.body !== "pistol" && (
          <>
            <rect x="26" y="7.6" width="30" height="7.4" rx="3.2" fill={`url(#${u}-dark)`} stroke="#00000077" strokeWidth="0.8" />
            <rect x="28" y="8.6" width="26" height="1.4" rx="0.7" fill="#ffffff" opacity="0.22" />
            {/* turrets */}
            <rect x="38" y="5" width="5" height="3" rx="1" fill={L.metal} />
            <rect x="39.4" y="3.6" width="2.2" height="2" rx="0.8" fill={L.metal} />
            {/* lenses */}
            <circle cx="57" cy="11.3" r="3.7" fill={`url(#${u}-lens)`} stroke="#05070c" strokeWidth="0.8" />
            <circle cx="25.4" cy="11.3" r="3" fill={`url(#${u}-lens)`} stroke="#05070c" strokeWidth="0.8" opacity="0.85" />
            <circle cx="56" cy="10.2" r="0.9" fill="#fff" opacity="0.9" />
            {/* mounts */}
            <rect x="32" y="13.6" width="3" height="2.2" fill={L.dark} />
            <rect x="48" y="13.6" width="3" height="2.2" fill={L.dark} />
          </>
        )}

        {/* ---------------- magazine, grip, trigger ---------------- */}
        {L.body !== "pump" && L.body !== "pistol" && (
          <>
            <path d="M24 25 L29.5 25 L28.4 36.4 L22.4 36.4 Z" fill={`url(#${u}-dark)`} stroke="#00000066" strokeWidth="0.7" />
            <path d="M25 26.4 L27.6 26.4 L27 30" stroke="#ffffff" strokeWidth="0.6" opacity="0.16" />
            <rect x="36" y="24.6" width="6.6" height="8.4" rx="1.4" fill={`url(#${u}-dark)`} stroke="#00000066" strokeWidth="0.6" />
            <path d="M33.6 24.6 Q34.4 28 33 29.4" stroke={L.metal} strokeWidth="1.5" fill="none" strokeLinecap="round" />
            {/* bolt-on carry handle */}
            {L.body === "heavy" && <rect x="44" y="19.6" width="10" height="1.6" rx="0.8" fill={L.accent} opacity="0.55" />}
          </>
        )}
      </g>

      {/* upgrade tier: a small gem that brightens with every level */}
      {level >= 2 && (
        <g>
          <rect x="14" y="15.6" width="40" height="9.4" rx="1.7" fill={L.accent} opacity={level >= 4 ? 0.2 : 0.1} />
        </g>
      )}
      {level >= 3 && (
        <g filter={`url(#${u}-glow)`}>
          <path d="M118 8 l3.2 3.4 -3.2 3.4 -3.2 -3.4 Z" fill={gold ? "#ffe27a" : L.accent} opacity="0.95" />
        </g>
      )}
      {Array.from({ length: Math.max(0, level - 3) }).map((_, i) => (
        <circle key={i} cx={116 + i * 4} cy="19.4" r="1.5" fill={gold ? "#ffd54f" : L.accent} opacity="0.9" />
      ))}
    </svg>
  );
}
