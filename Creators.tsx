import { Icon } from "./icons";
import { useEffect, useState } from "react";
import { sfx } from "./audio";
import showcaseBg from "./assets/showcase-bg.webp";
import { Coin, IconCheck } from "./common";
import { useLang } from "./i18n";
import { updateSave, useSave } from "./storage";

/** the developer / creator channels shown inside the game */
export const CREATOR_CHANNELS = [
  {
    id: "ali",
    name: "Ali Grapph",
    fa: "علی گراف",
    handle: "@Ali_Grapph",
    url: "https://eitaa.com/Ali_Grapph",
    icon: "play",
    color: "#38bdf8",
  },
  {
    id: "parsa",
    name: "Parsanoo AI",
    fa: "پارسانو | هوش مصنوعی",
    handle: "@parsanoo_ai",
    url: "https://eitaa.com/parsanoo_ai",
    icon: "globe",
    color: "#a78bfa",
  },
] as const;

/** coin rewards for joining the creator channels */
export const CHANNEL_REWARD = 1500;
export const BONUS_REWARD = 1500;
/** short "verification" wait after the channel is opened */
const WAIT_MS = 6000;
const OPEN_KEY = "blockstrike.channels.open.v1";

type OpenMap = Record<string, number>;

function readOpened(): OpenMap {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY) || "{}") as OpenMap;
  } catch {
    return {};
  }
}

const ExternalIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4h6v6" />
    <path d="M20 4l-9 9" />
    <path d="M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5" />
  </svg>
);

export default function CreatorsModal({ onClose }: { onClose: () => void }) {
  const lang = useLang();
  const fa = lang === "fa";
  const save = useSave();
  const claimed: Record<string, number> = save.channels || {};
  const [opened, setOpened] = useState<OpenMap>(readOpened);
  const [now, setNow] = useState(() => Date.now());
  const [flash, setFlash] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 400);
    return () => clearInterval(t);
  }, []);

  const n = (v: number) => v.toLocaleString("en-US");
  const bothClaimed = CREATOR_CHANNELS.every((c) => !!claimed[c.id]);

  const openChannel = (c: (typeof CREATOR_CHANNELS)[number]) => {
    sfx.click();
    try {
      window.open(c.url, "_blank", "noopener,noreferrer");
    } catch {
      /* ignore popup blockers */
    }
    const next: OpenMap = { ...opened, [c.id]: Date.now() };
    setOpened(next);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const pay = (key: string, amount: number) => {
    updateSave({ coins: Math.round(save.coins + amount), channels: { ...claimed, [key]: Date.now() } });
    sfx.coin();
    setFlash(`+${n(amount)}`);
    window.setTimeout(() => setFlash(null), 1200);
  };

  return (
    <div className="absolute inset-0 z-[95] flex items-center justify-center p-3 anim-fade" style={{ background: "rgba(3,6,14,.82)" }}>
      <img src={showcaseBg} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40" />
      <span className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(60,30,120,.35), rgba(3,6,14,.9) 72%)" }} />

      <div className="pn pn-edge anim-pop relative w-[min(500px,96vw)] overflow-hidden rounded-[16px]">
        {flash && (
          <div className="anim-pop pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-full bg-[#facc15] px-4 py-1 text-lg font-black text-black shadow-lg">
            <span className="flex items-center justify-center gap-1"><Icon name="coin" size={16} color="#000" /> {flash}</span>
          </div>
        )}

        <div className="pn-head flex items-center gap-2 px-2.5 py-[7px]">
          <span className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-[6px]" style={{ background: "linear-gradient(180deg,#67e8f9,#0e7490)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(34,211,238,.55)" }}>
            <Icon name="sound" size={12} color="#04212b" />
          </span>
          <span className="font-display truncate text-[15px] text-white">{fa ? "کانال‌های سازنده" : "CREATOR CHANNELS"}</span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={onClose}
            className="pn pn-edge grid h-6 w-6 shrink-0 place-items-center rounded-[7px]"
            style={{ touchAction: "manipulation" }}
            aria-label="close"
          >
            <Icon name="cross" size={13} stroke={2.6} color="#cfe0ff" />
          </button>
        </div>

        <div className="px-2.5 pt-2 text-center text-[11px] font-bold leading-snug text-white/60">
          {fa ? "عضو کانال‌های سازنده شو و سکه جایزه بگیر" : "Join the creator channels and earn coins"}
        </div>

        <div className="flex flex-col gap-2 p-2.5">
          {CREATOR_CHANNELS.map((c) => {
            const done = !!claimed[c.id];
            const openedAt = opened[c.id] || 0;
            const waitLeft = Math.max(0, WAIT_MS - (now - openedAt));
            const ready = !done && waitLeft <= 0 && openedAt > 0;
            return (
              <div
                key={c.id}
                className="pn relative overflow-hidden rounded-[12px] p-2"
                style={{ borderColor: `${c.color}88`, boxShadow: `inset 0 1px 0 rgba(255,255,255,.14), 0 0 20px ${c.color}22` }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px]"
                    style={{ background: `${c.color}24`, border: `1.5px solid ${c.color}88`, boxShadow: `0 0 12px ${c.color}44` }}
                  >
                    <Icon name={c.icon} size={16} color={c.color} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-extrabold text-white">{fa ? c.fa : c.name}</div>
                    <div className="truncate text-[10px] font-bold text-white/45" dir="ltr">
                      eitaa.com/{c.handle.replace("@", "")}
                    </div>
                  </div>
                  <span className="pill pill-gold shrink-0 px-1.5 py-[2px] text-[10px]">
                    <Coin size={10} /> {n(CHANNEL_REWARD)}
                  </span>
                </div>

                <div className="mt-1.5 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openChannel(c)}
                    className="flex flex-1 items-center justify-center gap-1 rounded-[9px] px-2 py-1.5 text-[11px] font-black"
                    style={{
                      touchAction: "manipulation",
                      background: `linear-gradient(180deg, ${c.color}, ${c.color}bb)`,
                      color: "#08101f",
                      boxShadow: `inset 0 1px 0 rgba(255,255,255,.55), 0 0 16px ${c.color}55`,
                    }}
                  >
                    {fa ? "ورود به کانال" : "Open channel"} <ExternalIcon size={12} />
                  </button>

                  {done ? (
                    <div className="pill pill-green flex flex-1 items-center justify-center gap-1 py-1.5 text-[11px]">
                      <IconCheck size={13} /> {fa ? "دریافت شد" : "Claimed"}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => pay(c.id, CHANNEL_REWARD)}
                      className={`flex flex-1 items-center justify-center gap-1 rounded-[9px] px-2 py-1.5 text-[11px] font-black ${ready ? "cta-green text-white" : "pill"}`}
                      style={{ touchAction: "manipulation", opacity: ready ? 1 : 0.55, color: ready ? undefined : "rgba(255,255,255,.55)" }}
                    >
                      {openedAt > 0 && !ready ? (
                        `${Math.ceil(waitLeft / 1000)}s`
                      ) : (
                        <span className="flex items-center gap-1">
                          <Icon name="gift" size={12} color={ready ? "#fff" : "rgba(255,255,255,.55)"} /> {fa ? "دریافت جایزه" : "Claim reward"}
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* both-channels bonus */}
          <div
            className="relative flex items-center gap-2 overflow-hidden rounded-[12px] p-2"
            style={{
              border: "1.5px solid rgba(245,179,1,.75)",
              background: "linear-gradient(100deg, rgba(90,56,4,.9), rgba(30,18,4,.95) 62%, rgba(80,50,4,.9))",
              boxShadow: "inset 0 1px 0 rgba(255,235,170,.35), 0 0 22px rgba(251,191,36,.25)",
            }}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[9px]" style={{ background: "linear-gradient(180deg,#ffd766,#b96a04)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.65), 0 0 16px rgba(245,179,1,.5)" }}>
              <Icon name="trophy" size={17} color="#4a2500" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[12px] font-extrabold text-[#ffe9a8]">
                {fa ? "جایزه عضویت در هر دو کانال" : "Bonus for joining both"}
              </div>
              <div className="flex items-center gap-1 text-[12px] font-black text-[#ffd34d]" dir="ltr">
                +{n(BONUS_REWARD)} <Coin size={12} />
              </div>
            </div>
            {claimed.both ? (
              <div className="pill pill-green shrink-0 px-2 py-1 text-[11px]">
                <IconCheck size={13} /> {fa ? "دریافت شد" : "Claimed"}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => bothClaimed && pay("both", BONUS_REWARD)}
                className="card-lift shrink-0 rounded-[9px] px-2.5 py-1.5 text-[11px] font-black"
                style={{
                  touchAction: "manipulation",
                  background: bothClaimed ? "linear-gradient(180deg,#ffd766,#f0a71b 58%,#b96a04)" : "rgba(0,0,0,.35)",
                  color: bothClaimed ? "#40230a" : "rgba(255,255,255,.45)",
                  boxShadow: bothClaimed ? "inset 0 1px 0 rgba(255,255,255,.75), 0 0 16px rgba(245,179,1,.5)" : "inset 0 1px 0 rgba(255,255,255,.1)",
                }}
              >
                {bothClaimed ? (fa ? "دریافت جایزه" : "Claim bonus") : fa ? "هر دو کانال" : "Both channels"}
              </button>
            )}
          </div>

          <div className="text-center text-[9px] font-bold text-white/35">
            {fa ? "هر جایزه فقط یک بار قابل دریافت است" : "Each reward can be claimed once"}
          </div>
        </div>
      </div>
    </div>
  );
}

