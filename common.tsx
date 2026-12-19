import type { CSSProperties, ReactNode } from "react";
import { sfx } from "./audio";
import { faceURL, getSkin, RARITY_COLOR, type Rarity } from "./skins";
import { useSave } from "./storage";

/* ---------------------------- icons ---------------------------- */
type IconProps = { size?: number; className?: string };
const svg = (size: number, className: string | undefined, children: ReactNode, vb = "0 0 24 24") => (
  <svg width={size} height={size} viewBox={vb} className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
export const IconBack = ({ size = 22, className }: IconProps) => svg(size, className, <path d="M15 5l-7 7 7 7" />);
export const IconGear = ({ size = 22, className }: IconProps) =>
  svg(
    size,
    className,
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M5.2 18.8l2.1-2.1M16.7 7.3l2.1-2.1" />
    </>
  );
export const IconPause = ({ size = 22, className }: IconProps) =>
  svg(size, className, <>
    <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
    <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
  </>);
export const IconPlay = ({ size = 22, className }: IconProps) => svg(size, className, <path d="M7 4.5l13 7.5-13 7.5z" fill="currentColor" />);
export const IconMap = ({ size = 22, className }: IconProps) =>
  svg(size, className, <>
    <path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z" />
    <path d="M9 4v13.5M15 6.5V20" />
  </>);
export const IconUser = ({ size = 22, className }: IconProps) =>
  svg(size, className, <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
  </>);
export const IconBag = ({ size = 22, className }: IconProps) =>
  svg(size, className, <>
    <path d="M5 8h14l-1 12H6z" />
    <path d="M9 8V6a3 3 0 016 0v2" />
  </>);
export const IconLock = ({ size = 22, className }: IconProps) =>
  svg(size, className, <>
    <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" />
    <path d="M8 11V8a4 4 0 018 0v3" />
  </>);
export const IconCheck = ({ size = 22, className }: IconProps) => svg(size, className, <path d="M4 12.5l5 5L20 6.5" />);
export const IconUp = ({ size = 28, className }: IconProps) => svg(size, className, <path d="M12 19V6M6 12l6-6 6 6" strokeWidth={3.4} />);
export const IconFlame = ({ size = 20, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className}>
    <path d="M12 2c1 3.5-1.5 5-3 7.5C7.6 12 8 14 9.5 15.5 9 13 11 12 12 10c1 2 3 3 3 5.5 0 1-.3 1.8-.8 2.5C17 17 18.5 14.5 18 12c-.5-3-3-4-3.5-6.5-.2-1.2.3-2.5-.5-3.5z" fill="#ff8a1f" />
    <path d="M12 21c-2.8 0-4.5-2-4.5-4.2 0-1.6 1-2.6 2-3.8.3 1.4 1.2 2 2 2.4.2-1 .9-1.8 1.4-2.6 1.2 1.2 3.6 2.4 3.6 4.2 0 2.2-1.7 4-4.5 4z" fill="#ffd34d" />
  </svg>
);
export const IconSkull = ({ size = 24, className }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="currentColor">
    <path d="M12 2C7 2 3.5 5.5 3.5 10c0 2.6 1.3 4.5 3 5.6V19a1 1 0 001 1H9v-2h1.5v2h3v-2H15v2h1.5a1 1 0 001-1v-3.4c1.7-1.1 3-3 3-5.6C20.5 5.5 17 2 12 2zM8.5 12.5a2 2 0 112 -2 2 2 0 01-2 2zm7 0a2 2 0 112-2 2 2 0 01-2 2zM12 14l1.2 2h-2.4z" />
  </svg>
);
export const IconTrophy = ({ size = 22, className }: IconProps) =>
  svg(size, className, <>
    <path d="M7 4h10v5a5 5 0 01-10 0z" fill="currentColor" />
    <path d="M7 6H4a3 3 0 003 4M17 6h3a3 3 0 01-3 4M12 14v4M8 20h8" />
  </>);
export const IconGift = ({ size = 22, className }: IconProps) =>
  svg(size, className, <>
    <rect x="3" y="9" width="18" height="12" rx="2" />
    <path d="M3 13h18M12 9v12M12 9c-2-4-6-3-5 0M12 9c2-4 6-3 5 0" />
  </>);

export const Coin = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <circle cx="12" cy="12" r="10.5" fill="#fbbf24" stroke="#b45309" strokeWidth="2" />
    <circle cx="12" cy="12" r="7" fill="none" stroke="#f59e0b" strokeWidth="1.6" />
    <text x="12" y="16.3" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#92400e" fontFamily="Nunito, sans-serif">$</text>
  </svg>
);

/** filled violet gem, drawn rather than an emoji */
export const Gem = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <defs>
      <linearGradient id="gemA" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0%" stopColor="#f3e8ff" />
        <stop offset="42%" stopColor="#c084fc" />
        <stop offset="100%" stopColor="#7c3aed" />
      </linearGradient>
      <linearGradient id="gemB" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#a855f7" />
        <stop offset="100%" stopColor="#5b21b6" />
      </linearGradient>
    </defs>
    <path d="M12 2.2l4.9 4.1L12 21.8 7.1 6.3z" fill="url(#gemA)" stroke="#ede9fe" strokeWidth="0.9" strokeLinejoin="round" />
    <path d="M12 2.2l4.9 4.1H12z" fill="#ffffff" opacity="0.55" />
    <path d="M7.1 6.3h9.8L12 21.8z" fill="url(#gemB)" opacity="0.45" />
    <path d="M9.1 8.4L12 17.9l2.9-9.5" stroke="#f5f3ff" strokeWidth="0.6" opacity="0.5" fill="none" />
  </svg>
);

/* ---------------------------- buttons ---------------------------- */
const VARIANTS: Record<string, string> = {
  green: "bg-gradient-to-b from-[#4ade80] to-[#16a34a] border-[#0f6b2f] text-white",
  orange: "bg-gradient-to-b from-[#ffb12e] to-[#f97316] border-[#a8420a] text-white",
  red: "bg-gradient-to-b from-[#ff5a5a] to-[#dc2626] border-[#8f1313] text-white",
  blue: "bg-gradient-to-b from-[#3b82f6] to-[#1d4ed8] border-[#16348f] text-white",
  dark: "bg-gradient-to-b from-[#2b3556] to-[#1a2140] border-[#0b1020] text-white",
  gray: "bg-gradient-to-b from-[#6b7280] to-[#4b5563] border-[#2b3039] text-white",
  purple: "bg-gradient-to-b from-[#a855f7] to-[#7e22ce] border-[#4c1480] text-white",
};

export function Btn({
  children, onClick, variant = "dark", className = "", disabled, style, silent, title,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: keyof typeof VARIANTS | string;
  className?: string;
  disabled?: boolean;
  style?: CSSProperties;
  silent?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={() => {
        if (disabled) return;
        if (!silent) sfx.click();
        onClick?.();
      }}
      style={{ touchAction: "manipulation", ...style }}
      className={`btn-3d font-display select-none rounded-xl border-b-[5px] shadow-lg shadow-black/40 text-outline ${VARIANTS[variant] || VARIANTS.dark} ${className}`}
    >
      {children}
    </button>
  );
}

export function Avatar({ skinId, size = 40, ring, className = "" }: { skinId: string; size?: number; ring?: string; className?: string }) {
  return (
    <img
      src={faceURL(getSkin(skinId))}
      alt=""
      draggable={false}
      className={`pixel rounded-md shrink-0 ${className}`}
      style={{ width: size, height: size, boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }}
    />
  );
}

export function CoinChip({ className = "" }: { className?: string }) {
  const save = useSave();
  return (
    <div className={`flex items-center gap-1.5 rounded-full bg-black/50 border-2 border-[#22c55e] px-3 py-0.5 font-display text-[#b7ffcf] text-outline ${className}`} style={{ fontSize: "clamp(13px, 3.8vh, 20px)" }}>
      <Coin size={20} />
      <span>{save.coins.toLocaleString()}</span>
    </div>
  );
}

export function RarityTag({ rarity }: { rarity: Rarity }) {
  return (
    <span className="rounded px-1.5 py-px text-[10px] font-extrabold uppercase tracking-wider" style={{ background: RARITY_COLOR[rarity] + "33", color: RARITY_COLOR[rarity], border: `1px solid ${RARITY_COLOR[rarity]}` }}>
      {rarity}
    </span>
  );
}

export function ScreenFrame({ title, onBack, children, right }: { title: string; onBack: () => void; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col overflow-hidden anim-fade" style={{ background: "radial-gradient(ellipse at 20% 0%, #1b2a5e 0%, #0b1020 55%, #070b16 100%)" }}>
      <div className="safe-pad flex items-center gap-3 shrink-0" style={{ paddingBottom: 4 }}>
        <Btn onClick={() => { sfx.back(); onBack(); }} variant="dark" silent className="flex items-center justify-center" style={{ width: "clamp(38px,11vh,50px)", height: "clamp(38px,11vh,50px)" }}>
          <IconBack />
        </Btn>
        <h1 className="font-display text-outline flex-1 truncate" style={{ fontSize: "clamp(20px,6.5vh,34px)" }}>{title}</h1>
        {right}
        <CoinChip />
      </div>
      <div
        className="flex-1 min-h-0 relative safe-pad scroll-y"
        style={{ paddingTop: 2, paddingBottom: "clamp(12px, 3.4vh, 30px)", WebkitOverflowScrolling: "touch" }}
      >
        {children}
      </div>
    </div>
  );
}

export function enterFullscreen() {
  try {
    if (!window.matchMedia("(pointer:coarse)").matches) return;
    const el = document.documentElement;
    if (document.fullscreenElement) return;
    const p = el.requestFullscreen?.();
    const lock = () => {
      const o = screen.orientation as unknown as { lock?: (o: string) => Promise<void> };
      o?.lock?.("landscape")?.catch(() => {});
    };
    if (p && typeof p.then === "function") p.then(lock).catch(() => {});
    else lock();
  } catch {
    /* ignore */
  }
}

export const fmtTime = (s: number) => {
  const t = Math.max(0, Math.ceil(s));
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
