import { useId } from "react";
import type { SkinDef } from "./skins";

/**
 * A painted stage that belongs to one character.
 *
 * Every scene is pure SVG + gradients (no bitmaps, no emoji) so it scales to any
 * card and follows the character's own theme colours instead of a generic
 * background.
 */
export type SceneKind =
  | "night" | "city" | "vice" | "desert" | "harbor"
  | "neon" | "snow" | "dojo" | "fire" | "ring" | "fair" | "arena" | "jungle" | "tower";

const LOT_STYLE: Record<SceneKind, { sky: [string, string]; glow: string; motif: SceneKind }> = {
  night: { sky: ["#0b1220", "#111c33"], glow: "#3b82f6", motif: "night" },
  city: { sky: ["#f97316", "#7c2d12"], glow: "#fdba74", motif: "city" },
  vice: { sky: ["#7e22ce", "#f472b6"], glow: "#f9a8d4", motif: "vice" },
  desert: { sky: ["#d97706", "#fcd34d"], glow: "#fde68a", motif: "desert" },
  harbor: { sky: ["#0e7490", "#082f49"], glow: "#22d3ee", motif: "harbor" },
  neon: { sky: ["#1e1b4b", "#a21caf"], glow: "#e879f9", motif: "neon" },
  snow: { sky: ["#0ea5e9", "#e0f2fe"], glow: "#bae6fd", motif: "snow" },
  dojo: { sky: ["#7f1d1d", "#fbbf24"], glow: "#fbbf24", motif: "dojo" },
  fire: { sky: ["#450a0a", "#dc2626"], glow: "#f97316", motif: "fire" },
  ring: { sky: ["#052e16", "#166534"], glow: "#4ade80", motif: "ring" },
  fair: { sky: ["#4c1d95", "#a855f7"], glow: "#22c55e", motif: "fair" },
  arena: { sky: ["#1e293b", "#475569"], glow: "#67e8f9", motif: "arena" },
  jungle: { sky: ["#065f46", "#052e16"], glow: "#34d399", motif: "jungle" },
  tower: { sky: ["#6b21a8", "#fb923c"], glow: "#fdba74", motif: "tower" },
};

/** which stage belongs to which guest — anything unlisted keeps the painted arena */
export const SCENE_OF: Record<string, SceneKind> = {
  rookie: "arena", ninja: "dojo", soldier: "arena", zombie: "fire", robot: "neon",
  pirate: "harbor", astro: "night", samurai: "neon", frost: "snow", king: "dojo",
  spectre: "night", raider: "desert",
  lucia: "city", ghostf: "night", legendir: "night", spidey: "city", ironman: "fire",
  chief: "ring", wick: "night", kratos: "snow", joker: "fair", scorpion: "dojo",
  naruto: "dojo", tracker: "night", cj: "harbor", jason: "night", marsh: "jungle",
  pishro: "arena", ronaldo: "ring", messi: "ring", lara: "jungle", valkyrie: "snow",
  nyx: "night", kira: "neon", zara: "desert", ravenqueen: "fire", mia: "city", sara: "arena",
  batman: "night", michael: "city", franklin: "city", trevor: "desert",
  claude: "harbor", tommy: "vice", niko: "harbor",
};

function Skyline({ y, fill, seed, w = 320, windows }: { y: number; fill: string; seed: number; w?: number; windows?: boolean }) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bars: { x: number; w: number; h: number }[] = [];
  let x = -10;
  while (x < w + 10) {
    const bw = 14 + rnd() * 26;
    bars.push({ x, w: bw, h: 24 + rnd() * 78 });
    x += bw + 4 + rnd() * 8;
  }
  return (
    <g>
      {bars.map((b, i) => (
        <rect key={i} x={b.x} y={y - b.h} width={b.w} height={b.h} fill={fill} rx={1} />
      ))}
      {windows &&
        bars.map((b, i) => (
          <g key={"w" + i} opacity={0.5}>
            {Array.from({ length: 3 }).map((_, r) =>
              Array.from({ length: 2 }).map((__, c) => (
                <rect
                  key={`${r}-${c}`}
                  x={b.x + 3 + c * (b.w / 2.4)}
                  y={y - b.h + 6 + r * 12}
                  width={Math.max(2, b.w / 6)}
                  height={4}
                  fill="#fde68a"
                  opacity={0.35 + ((i * 7 + r * 3 + c) % 5) / 8}
                />
              ))
            )}
          </g>
        ))}
    </g>
  );
}

function Palms({ y, fill, w = 320 }: { y: number; fill: string; w?: number }) {
  const tree = (cx: number, s: number, key: number) => (
    <g key={key} fill={fill} transform={`translate(${cx} ${y}) scale(${s})`}>
      <rect x={-1.6} y={-52} width={3.2} height={52} rx={1.4} />
      {[-1, 1].map((d) =>
        [0, 1, 2].map((k) => (
          <ellipse key={`${d}-${k}`} cx={d * (11 + k * 5)} cy={-52 - 3 + k * 4} rx={13 - k * 2} ry={3.4} transform={`rotate(${d * (10 + k * 14)} ${d * (11 + k * 5)} ${-52})`} />
        ))
      )}
    </g>
  );
  return (
    <g opacity={0.9}>
      {[16, 92, 168, 244, 306].map((x, i) => tree(x, 0.7 + ((i * 37) % 40) / 90, i))}
      <rect x={0} y={y} width={w} height={70} fill={fill} />
    </g>
  );
}

/** painted backdrop for a character stage; `flat` drops the vignette for tiny cards */
export default function SkinScene({ skin, scene, className = "", flat = false }: { skin: SkinDef; scene?: SceneKind; className?: string; flat?: boolean }) {
  const id = useId().replace(/:/g, "");
  const kind: SceneKind = scene ?? SCENE_OF[skin.id] ?? "arena";
  const look = LOT_STYLE[kind];
  const [top, bottom] = skin.theme ?? look.sky;
  const accent = look.glow;

  const moon = kind !== "city" && kind !== "desert" && kind !== "vice";

  return (
    <svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <defs>
        <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="0.55" stopColor={bottom} />
          <stop offset="1" stopColor="#050814" />
        </linearGradient>
        <radialGradient id={`glow${id}`} cx="0.5" cy="0.88" r="0.6">
          <stop offset="0" stopColor={accent} stopOpacity="0.55" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`fog${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={accent} stopOpacity="0" />
          <stop offset="1" stopColor={accent} stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id={`vig${id}`} cx="0.5" cy="0.55" r="0.75">
          <stop offset="0.55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.62" />
        </radialGradient>
      </defs>

      <rect width="320" height="180" fill={`url(#sky${id})`} />

      {/* stars on the dark stages */}
      {(kind === "night" || kind === "neon" || kind === "fair" || kind === "ring") && (
        <g fill="#e0f2fe">
          {Array.from({ length: 34 }).map((_, i) => (
            <circle key={i} cx={(i * 61) % 318 + 1} cy={((i * 37) % 92) + 3} r={i % 5 === 0 ? 1.1 : 0.7} opacity={0.3 + ((i * 13) % 60) / 100} />
          ))}
        </g>
      )}

      {moon && <circle cx={kind === "snow" ? 250 : 58} cy={38} r={kind === "snow" ? 20 : 15} fill={accent} opacity={0.35} />}
      {moon && <circle cx={kind === "snow" ? 250 : 58} cy={38} r={kind === "snow" ? 13 : 9} fill="#fef9c3" opacity={0.85} />}
      {(kind === "city" || kind === "desert" || kind === "vice") && <circle cx="236" cy="46" r="22" fill="#fde68a" opacity={0.75} />}

      {kind === "city" && (
        <>
          <Skyline y={126} fill="#0b1220" seed={11} />
          <Skyline y={142} fill="#131c2e" seed={71} windows />
        </>
      )}
      {kind === "night" && (
        <>
          <Skyline y={128} fill="#0a1120" seed={29} />
          <Skyline y={146} fill="#0e1730" seed={7} windows />
        </>
      )}
      {kind === "harbor" && (
        <>
          <g fill="#082f49" opacity={0.95}>
            <rect x="200" y="46" width="5" height="96" />
            <rect x="150" y="46" width="110" height="5" />
            <rect x="168" y="51" width="3" height="26" />
          </g>
          <rect x="0" y="120" width="320" height="60" fill="#0b1220" />
          {[12, 62, 112, 178, 228, 278].map((x, i) => (
            <rect key={i} x={x} y={106 - (i % 3) * 12} width={38} height={26 + (i % 3) * 12} rx={2} fill={["#b91c1c", "#0e7490", "#f59e0b", "#15803d"][i % 4]} opacity={0.85} />
          ))}
        </>
      )}
      {kind === "desert" && (
        <>
          <path d="M0 120 Q 60 92 120 116 T 240 108 T 320 122 L320 180 L0 180Z" fill="#a16207" opacity={0.9} />
          <path d="M0 140 Q 80 114 160 138 T 320 132 L320 180 L0 180Z" fill="#78350f" opacity={0.9} />
          <g fill="#451a03" opacity={0.8}>
            <rect x="268" y="74" width="8" height="60" rx="3" />
            <ellipse cx="272" cy="72" rx="16" ry="7" />
          </g>
        </>
      )}
      {kind === "vice" && (
        <>
          <Palms y={150} fill="#3b0764" />
          <Skyline y={120} fill="#4c1d95" seed={41} />
          <rect x="0" y="150" width="320" height="30" fill="#1e1b4b" />
          <g stroke="#f9a8d4" strokeWidth="2" opacity={0.7}>
            <line x1="0" y1="150" x2="320" y2="150" />
            <line x1="160" y1="150" x2="160" y2="180" />
            <line x1="0" y1="164" x2="320" y2="164" opacity={0.4} />
          </g>
        </>
      )}
      {kind === "neon" && (
        <>
          <g stroke={accent} strokeWidth="0.8" opacity={0.35}>
            {Array.from({ length: 9 }).map((_, i) => (
              <line key={i} x1={0} y1={96 + i * 10} x2={320} y2={96 + i * 10} />
            ))}
            {Array.from({ length: 13 }).map((_, i) => (
              <line key={"v" + i} x1={160 + (i - 6) * 26} y1={92} x2={160 + (i - 6) * 60} y2={180} />
            ))}
          </g>
          <rect x="0" y="176" width="320" height="4" fill={accent} opacity={0.5} />
        </>
      )}
      {kind === "snow" && (
        <>
          <path d="M0 128 L 48 88 L 104 132 L 156 96 L 220 134 L 268 104 L 320 136 L 320 180 L 0 180Z" fill="#1e3a8a" opacity={0.75} />
          <path d="M0 148 L 62 118 L 128 152 L 200 122 L 268 154 L 320 138 L 320 180 L 0 180Z" fill="#e2e8f0" opacity={0.85} />
          <g fill="#fff">
            {Array.from({ length: 22 }).map((_, i) => (
              <circle key={i} cx={(i * 47) % 316} cy={(i * 29) % 150} r={1.3} opacity={0.6} />
            ))}
          </g>
        </>
      )}
      {kind === "dojo" && (
        <>
          <g fill="#450a0a">
            <rect x="34" y="72" width="9" height="108" />
            <rect x="277" y="72" width="9" height="108" />
            <rect x="22" y="60" width="276" height="10" />
            <rect x="22" y="52" width="276" height="5" fill="#78350f" />
          </g>
          <g fill="#111827" opacity={0.85}>
            <rect x="116" y="86" width="88" height="58" rx="3" />
            <rect x="108" y="80" width="104" height="8" rx="2" fill="#7f1d1d" />
          </g>
          <circle cx="160" cy="116" r="17" fill="none" stroke={accent} strokeWidth="2" opacity={0.75} />
          <rect x="0" y="150" width="320" height="30" fill="#1c1917" />
        </>
      )}
      {kind === "fire" && (
        <>
          <rect x="0" y="110" width="320" height="70" fill="#1c0a0a" />
          {Array.from({ length: 16 }).map((_, i) => (
            <ellipse key={i} cx={12 + i * 20} cy={152 - (i % 4) * 7} rx={9 + (i % 3) * 4} ry={16 + (i % 5) * 6} fill={i % 2 ? "#f97316" : "#dc2626"} opacity={0.35} />
          ))}
        </>
      )}
      {kind === "ring" && (
        <>
          <rect x="0" y="128" width="320" height="52" fill="#0f172a" />
          <ellipse cx="160" cy="150" rx="128" ry="22" fill="none" stroke={accent} strokeWidth="6" opacity={0.6} />
          <ellipse cx="160" cy="146" rx="128" ry="22" fill="none" stroke="#0f172a" strokeWidth="3" />
          <path d="M0 60 Q 160 8 320 60" stroke={accent} strokeWidth="2" opacity={0.25} fill="none" />
        </>
      )}
      {kind === "fair" && (
        <>
          <Skyline y={132} fill="#2e1065" seed={53} windows />
          <g stroke={accent} fill="none" strokeWidth="2" opacity={0.8}>
            <circle cx="66" cy="96" r="26" />
            <circle cx="66" cy="96" r="4" fill={accent} />
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i / 8) * Math.PI * 2;
              return <line key={i} x1={66} y1={96} x2={66 + Math.cos(a) * 26} y2={96 + Math.sin(a) * 26} strokeWidth="0.9" />;
            })}
            <line x1="66" y1="122" x2="52" y2="150" />
            <line x1="66" y1="122" x2="80" y2="150" />
          </g>
          <rect x="0" y="150" width="320" height="30" fill="#160a24" />
        </>
      )}
      {kind === "jungle" && (
        <>
          <g fill="#022c22">
            <rect x="26" y="40" width="10" height="140" />
            <rect x="120" y="24" width="8" height="156" />
            <rect x="212" y="48" width="11" height="132" />
            <rect x="286" y="34" width="9" height="146" />
          </g>
          <g fill="#064e3b" opacity={0.9}>
            <path d="M0 118 Q 80 96 160 120 T 320 112 L320 180 L0 180Z" />
          </g>
          <rect x="0" y="152" width="320" height="28" fill="#052e16" />
        </>
      )}
      {kind === "tower" && (
        <>
          <Skyline y={150} fill="#3b0764" seed={83} windows />
          <g fill="#e2e8f0" opacity={0.92}>
            <path d="M156 24 L164 24 L172 132 L148 132Z" />
            <ellipse cx="160" cy="46" rx="17" ry="6" />
            <ellipse cx="160" cy="78" rx="12" ry="4.5" />
            <ellipse cx="160" cy="106" rx="8.5" ry="3.5" />
            <rect x="159" y="8" width="2" height="18" />
          </g>
          <circle cx="160" cy="8" r="3" fill="#ef4444">
            <animate attributeName="opacity" values="1;0.25;1" dur="2.4s" repeatCount="indefinite" />
          </circle>
        </>
      )}
      {kind === "arena" && (
        <>
          <Skyline y={120} fill="#0f172a" seed={19} />
          <rect x="0" y="132" width="320" height="48" fill="#111827" />
          <g fill="#1f2937">
            {[24, 74, 124, 196, 246, 296].map((x, i) => (
              <rect key={i} x={x} y={118 - (i % 2) * 8} width={26} height={16} rx={2} />
            ))}
          </g>
          <ellipse cx="160" cy="156" rx="52" ry="10" fill="none" stroke={accent} strokeWidth="2.5" opacity={0.7} />
        </>
      )}

      <rect y="120" width="320" height="60" fill={`url(#fog${id})`} />
      <ellipse cx="160" cy="168" rx="130" ry="46" fill={`url(#glow${id})`} />
      {!flat && <rect width="320" height="180" fill={`url(#vig${id})`} />}
    </svg>
  );
}
