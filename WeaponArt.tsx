import type { WeaponId } from "./weapons";

/* ------------------------------------------------------------------ */
/* hand drawn side views — no emoji, scales to any size                */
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
  awm: { body: "bolt", metal: "#5c6470", dark: "#2c3138", wood: "#6b4a2b", accent: "#6ad0ff" },
  rail: { body: "rail", metal: "#9fd8e6", dark: "#25404a", accent: "#7ef0ff" },
  heavy: { body: "heavy", metal: "#8a7b5e", dark: "#3a3126", wood: "#5b4326", accent: "#ffb12e" },
  viper: { body: "bullpup", metal: "#3f5748", dark: "#1c2a24", accent: "#34d399" },
  nova: { body: "bolt", metal: "#8b8fd8", dark: "#2a2b4a", accent: "#a78bfa" },
  titan: { body: "heavy", metal: "#c9a349", dark: "#3d3320", wood: "#7a5c22", accent: "#f59e0b" },
  havoc: { body: "rifle", metal: "#7b4a52", dark: "#2a1b1f", accent: "#fb7185" },
  ghost: { body: "rifle", metal: "#5c6b4a", dark: "#232b1c", accent: "#a3e635" },
  breacher: { body: "pump", metal: "#5b5f66", dark: "#23262b", wood: "#6b4526", accent: "#fb923c" },
  sidearm: { body: "pistol", metal: "#8a93a3", dark: "#1e2126", accent: "#cbd5e1" },
};

export default function WeaponArt({ id, className = "", level = 1 }: { id: WeaponId; className?: string; level?: number }) {
  const L = LOOK[id] ?? LOOK.awm;
  const glow = level >= 3 ? L.accent : "transparent";
  return (
    <svg viewBox="0 0 120 40" className={className} preserveAspectRatio="xMidYMid meet" role="img" aria-label={id}>
      <defs>
        <linearGradient id={`g-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={L.metal} />
          <stop offset="1" stopColor={L.dark} />
        </linearGradient>
      </defs>
      {/* stock */}
      {L.body !== "pistol" && (
        <path d="M4 20 L16 18 L18 25 L8 27 Z" fill={L.wood ?? L.dark} stroke="#00000055" strokeWidth="1" />
      )}
      {/* receiver */}
      <rect x="16" y="16" width="34" height="9" rx="1.5" fill={`url(#g-${id})`} stroke="#00000055" strokeWidth="1" />
      {/* barrel */}
      {L.body === "pump" ? (
        <>
          <rect x="48" y="15" width="46" height="7" rx="1" fill={`url(#g-${id})`} stroke="#00000055" strokeWidth="1" />
          <rect x="44" y="23" width="30" height="5" rx="1.5" fill={L.wood ?? L.dark} />
          <rect x="94" y="14" width="6" height="9" rx="1" fill={L.dark} />
        </>
      ) : L.body === "pistol" ? (
        <>
          <rect x="30" y="14" width="40" height="8" rx="1.5" fill={`url(#g-${id})`} stroke="#00000055" strokeWidth="1" />
          <rect x="34" y="21" width="16" height="4" rx="1" fill={L.dark} />
          <path d="M34 22 L32 36 L44 36 L46 22 Z" fill={L.dark} stroke="#00000055" strokeWidth="1" />
        </>
      ) : (
        <>
          <rect x="46" y="17" width={L.body === "heavy" ? 52 : L.body === "rail" ? 62 : 54} height="5" rx="1" fill={`url(#g-${id})`} stroke="#00000055" strokeWidth="1" />
          {L.body === "heavy" && <rect x="58" y="23" width="26" height="3" rx="1" fill={L.dark} />}
          {L.body === "bullpup" && <rect x="30" y="12" width="18" height="4" rx="1" fill={L.dark} />}
          {L.body === "rifle" && (
            <>
              <rect x="52" y="23" width="10" height="8" rx="1" fill={L.dark} />
              <rect x="70" y="24" width="18" height="3" rx="1" fill={L.dark} />
            </>
          )}
          <rect x="84" y="15" width="10" height="9" rx="1" fill={L.dark} />
        </>
      )}
      {/* scope */}
      {L.body !== "pistol" && (
        <>
          <rect x="30" y="9" width="26" height="6" rx="2.5" fill={L.dark} stroke="#00000055" strokeWidth="1" />
          <circle cx="56" cy="12" r="3" fill={L.accent} opacity="0.95" />
        </>
      )}
      {/* magazine + grip */}
      {L.body !== "pump" && L.body !== "pistol" && (
        <>
          <rect x="26" y="25" width="7" height="9" rx="1" fill={L.dark} />
          <rect x="38" y="24" width="6" height="7" rx="1" fill={L.dark} opacity="0.9" />
        </>
      )}
      {/* upgrade glow */}
      {level >= 2 && (
        <rect x="16" y="16" width="34" height="9" rx="1.5" fill={glow} opacity={level >= 3 ? 0.35 : 0.16} />
      )}
      {level >= 3 && <circle cx="112" cy="19.5" r="2.6" fill={L.accent} />}
    </svg>
  );
}
