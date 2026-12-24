import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { useLang } from "./i18n";
import { Icon } from "./icons";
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
      data-variant={variant}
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
    <div className={`pill pill-gold relative shrink-0 gap-1.5 px-2.5 py-[2px] font-display text-outline ${className}`} style={{ fontSize: "clamp(12px, 3.5vh, 19px)" }}>
      <span dir="ltr" className="tabular-nums">{save.coins.toLocaleString()}</span>
      <Coin size={18} />
    </div>
  );
}

/** violet gem pill — the shop header pairs it with the coin chip */
export function GemChip({ className = "" }: { className?: string }) {
  const save = useSave();
  return (
    <div className={`pill pill-violet relative shrink-0 gap-1.5 px-2.5 py-[2px] font-display text-outline ${className}`} style={{ fontSize: "clamp(12px, 3.5vh, 19px)" }}>
      <span dir="ltr" className="tabular-nums">{save.gems.toLocaleString()}</span>
      <Gem size={17} />
    </div>
  );
}

export function RarityTag({ rarity }: { rarity: Rarity }) {
  return (
    <span className="rounded px-1.5 py-px text-[10px] font-extrabold uppercase tracking-wider" style={{ background: RARITY_COLOR[rarity] + "33", color: RARITY_COLOR[rarity], border: `1px solid ${RARITY_COLOR[rarity]}` }}>
      {useLang()==="fa"?({Common:"معمولی",Uncommon:"غیرمعمول",Rare:"کمیاب",Epic:"اپیک",Legendary:"لجندری",Mythic:"متیک"})[rarity]:rarity}
    </span>
  );
}

export function ScreenFrame({ title, onBack, children, right }: { title: string; onBack: () => void; children: ReactNode; right?: ReactNode }) {
  const fa = useLang() === "fa";
  return (
    <div className="rv-frame absolute inset-0 flex flex-col overflow-hidden">
      <header className="rv-head">
        <button type="button" className="rv-back" onClick={()=>{sfx.back();onBack();}} aria-label={fa?"بازگشت":"Back"}><ArrowLeft/></button>
        <h1>{title}</h1><i/>
        <div className="rv-extras">{right}<CoinChip/></div>
      </header>
      <div className="rv-body relative flex-1 min-h-0 scroll-y">{children}</div>
    </div>
  );
}

export function Panel({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`pn pn-edge relative overflow-hidden rounded-[13px] ${className}`} style={style}>
      {children}
    </div>
  );
}

export function PanelHead({ icon, color = "#9fc0ff", title, right }: { icon: string; color?: string; title: string; right?: ReactNode }) {
  return (
    <div className="pn-head flex shrink-0 items-center gap-1.5 px-2 py-[5px]">
      <span
        className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]"
        style={{ background: `linear-gradient(180deg, ${color}, ${color}aa)`, boxShadow: `inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px ${color}66` }}
      >
        <Icon name={icon} size={11} color="#08101f" />
      </span>
      <span className="truncate text-[11px] font-black tracking-wide text-white/85">{title}</span>
      <span className="flex-1" />
      {right}
    </div>
  );
}

/** wide segmented tabs — the selected one turns gold like the reference */
export function TabStrip<T extends string>({
  value, options, onChange,
}: { value: T; options: { v: T; label: string; icon?: string; color?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="rv-tabs grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => {
        const on = o.v === value;
        return (
          <button
            key={o.v}
            aria-pressed={on}
            type="button"
            onClick={() => { sfx.click(); onChange(o.v); }}
            className={`card-lift flex items-center justify-center gap-1 rounded-[9px] border px-2 py-[5px] text-[11px] font-black ${on ? "pill-on border-transparent" : "border-white/15"}`}
            style={{
              touchAction: "manipulation",
              background: on ? undefined : "linear-gradient(180deg, rgba(26,36,72,.92), rgba(8,12,26,.94))",
              color: on ? "#40230a" : "rgba(255,255,255,.7)",
              boxShadow: on ? undefined : "inset 0 1px 0 rgba(255,255,255,.1)",
            }}
          >
            {o.icon && <Icon name={o.icon} size={12} color={on ? "#40230a" : o.color ?? "#9fc0ff"} />}
            <span className="truncate">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** glowing progress rail */
export function Meter({ value, color = "#38bdf8", height = 7, className = "" }: { value: number; color?: string; height?: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, value * 100));
  return (
    <span
      className={`relative block w-full overflow-hidden rounded-full ${className}`}
      style={{ height, background: "rgba(3,8,20,.92)", boxShadow: "inset 0 1px 3px rgba(0,0,0,.9), 0 0 0 1px rgba(255,255,255,.06)" }}
    >
      <span
        className="absolute inset-y-0 start-0 rounded-full transition-[width] duration-500"
        style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}cc, ${color})`, boxShadow: `0 0 10px ${color}bb` }}
      />
      <span className="pointer-events-none absolute inset-0 rounded-full" style={{ background: "linear-gradient(180deg, rgba(255,255,255,.28), transparent 55%)" }} />
    </span>
  );
}

/** square stat tile used on the profile screen */
export function StatTile({ icon, color, value, label }: { icon: string; color: string; value: string | number; label: string }) {
  return (
    <div className="pn relative flex flex-col items-center justify-center gap-[2px] rounded-[11px] px-1 py-[6px]">
      <Icon name={icon} size={14} color={color} />
      <span className="font-display text-[15px] leading-none text-white">{value}</span>
      <span className="w-full truncate text-center text-[9px] font-bold text-white/50">{label}</span>
    </div>
  );
}

/** rank medal for the leaderboard rows */
export function RankPlate({ rank }: { rank: number }) {
  const medal = rank <= 3 ? ["#ffd34d", "#d7dee8", "#e08a4b"][rank - 1] : null;
  return (
    <span
      className="grid h-[26px] w-[24px] shrink-0 place-items-center"
      style={{
        clipPath: "polygon(50% 0%, 100% 16%, 100% 60%, 50% 100%, 0% 60%, 0% 16%)",
        background: medal ? `linear-gradient(180deg, ${medal}, ${medal}88)` : "linear-gradient(180deg, rgba(120,145,200,.4), rgba(60,75,110,.5))",
        boxShadow: medal ? `0 0 12px ${medal}88` : undefined,
      }}
    >
      <span className="font-display text-[12px] leading-none" style={{ color: medal ? "#3a2400" : "rgba(255,255,255,.8)", textShadow: medal ? "0 1px 0 rgba(255,255,255,.6)" : undefined }}>
        {rank}
      </span>
    </span>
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

/* ------------------------------------------------------------------ */
/* Pick — a styled dropdown (the native <select> popup was a white slab) */
/* ------------------------------------------------------------------ */
export function Pick<T extends string>({
  value, options, onChange, className = "", label, disabled,
}: {
  value: T;
  options: { v: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  className?: string;
  /** small caption above the chosen value */
  label?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.v === value);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={box} className={`rv-pick ${className}`} data-open={open || undefined}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => { sfx.click(); setOpen((v) => !v); }}
        className="rv-pick-face"
      >
        <span className="rv-pick-text">
          {label && <small>{label}</small>}
          <b>{current?.label ?? "—"}</b>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden className="rv-pick-arrow"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div role="listbox" className="rv-pick-menu">
          {options.map((o) => (
            <button
              key={o.v}
              type="button"
              role="option"
              aria-selected={o.v === value}
              onClick={() => { sfx.click(); onChange(o.v); setOpen(false); }}
              className="rv-pick-opt"
              data-on={o.v === value || undefined}
            >
              <span>{o.label}{o.hint && <small>{o.hint}</small>}</span>
              {o.v === value && (
                <svg viewBox="0 0 24 24" aria-hidden className="rv-pick-tick"><path d="M4 12.5l5 5L20 6.5" /></svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** copy plain text reliably across mobile WebView and desktop browsers */
export async function copyText(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fallback below */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
