<<<<<<< HEAD
import { useEffect, useState } from "react";
import { sfx } from "./audio";
import { Btn, IconCheck } from "./common";
import { useLang } from "./i18n";
import { updateSave, useSave } from "./storage";
=======
import { Btn } from "./common";
import { useLang } from "./i18n";
>>>>>>> origin/main

/** the developer / creator channels shown inside the game */
export const CREATOR_CHANNELS = [
  {
    id: "ali",
    name: "Ali Grapph",
    fa: "علی گراف",
    handle: "@Ali_Grapph",
    url: "https://eitaa.com/Ali_Grapph",
    emoji: "🎮",
    color: "#38bdf8",
  },
  {
    id: "parsa",
    name: "Parsa Noo AI",
    fa: "پارسا نو | هوش مصنوعی",
    handle: "@parsanoo_ai",
    url: "https://eitaa.com/parsanoo_ai",
    emoji: "🤖",
    color: "#a78bfa",
  },
] as const;

<<<<<<< HEAD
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

=======
>>>>>>> origin/main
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
<<<<<<< HEAD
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
    <div className="absolute inset-0 z-[95] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm anim-fade">
      <div className="anim-pop relative w-[min(470px,94vw)] rounded-2xl border-2 border-[#38bdf8] bg-[#0b1224] p-3 shadow-2xl">
        {flash && (
          <div className="anim-pop pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded-full bg-[#facc15] px-4 py-1 text-lg font-black text-black shadow-lg">
            🪙 {flash}
          </div>
        )}

=======

  return (
    <div className="absolute inset-0 z-[95] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm anim-fade">
      <div className="anim-pop w-[min(460px,94vw)] rounded-2xl border-2 border-[#38bdf8] bg-[#0b1224] p-3 shadow-2xl">
>>>>>>> origin/main
        <div className="mb-1 flex items-center justify-between">
          <div className="font-display text-xl text-[#7dd3fc]">{fa ? "📢 کانال‌های سازنده" : "📢 CREATOR CHANNELS"}</div>
          <Btn variant="dark" silent className="px-2 py-0.5 text-xs" onClick={onClose}>
            ✕
          </Btn>
        </div>
        <div className="mb-2 text-[12px] font-bold leading-snug text-white/60">
<<<<<<< HEAD
          {fa
            ? `عضو کانال‌های سازنده شو و جایزه سکه بگیر — هر کانال ${n(CHANNEL_REWARD)} سکه + ${n(BONUS_REWARD)} سکه جایزه عضویت در هر دو.`
            : `Join the creator channels and earn coins — ${n(CHANNEL_REWARD)} per channel + ${n(BONUS_REWARD)} bonus for both.`}
        </div>

        <div className="flex flex-col gap-2">
          {CREATOR_CHANNELS.map((c) => {
            const done = !!claimed[c.id];
            const openedAt = opened[c.id] || 0;
            const waitLeft = Math.max(0, WAIT_MS - (now - openedAt));
            const ready = !done && waitLeft <= 0 && openedAt > 0;
            return (
              <div
                key={c.id}
                className="rounded-xl border-2 bg-white/5 p-2"
                style={{ borderColor: c.color + "88", boxShadow: `0 0 18px ${c.color}22` }}
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl" style={{ background: c.color + "22" }}>
                    {c.emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-extrabold text-white">{fa ? c.fa : c.name}</div>
                    <div className="truncate text-[11px] font-bold text-white/50" dir="ltr">
                      eitaa.com/{c.handle.replace("@", "")}
                    </div>
                  </div>
                  <div
                    className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black"
                    style={{ background: "#facc1522", color: "#facc15" }}
                  >
                    🪙 {n(CHANNEL_REWARD)}
                  </div>
                </div>

                <div className="mt-1.5 flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openChannel(c)}
                    className="btn-3d flex flex-1 items-center justify-center gap-1 rounded-lg border-2 px-2 py-1.5 text-[12px] font-extrabold"
                    style={{ borderColor: c.color, color: c.color, touchAction: "manipulation" }}
                  >
                    {fa ? "ورود به کانال" : "Open channel"} <ExternalIcon size={13} />
                  </button>

                  {done ? (
                    <div className="flex flex-1 items-center justify-center gap-1 rounded-lg border-2 border-[#22c55e]/60 bg-[#22c55e]/15 px-2 py-1.5 text-[12px] font-extrabold text-[#86efac]">
                      <IconCheck size={14} /> {fa ? "دریافت شد" : "Claimed"}
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => pay(c.id, CHANNEL_REWARD)}
                      className="btn-3d flex flex-1 items-center justify-center gap-1 rounded-lg border-2 px-2 py-1.5 text-[12px] font-extrabold disabled:opacity-40"
                      style={{ borderColor: "#facc15", color: "#fde68a", background: ready ? "#facc1522" : "transparent", touchAction: "manipulation" }}
                    >
                      {openedAt > 0 && !ready
                        ? `${Math.ceil(waitLeft / 1000)}s ⏳`
                        : `🎁 ${fa ? "دریافت جایزه" : "Claim reward"}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2 flex items-center gap-2 rounded-xl border-2 border-dashed border-[#facc15]/50 bg-[#facc15]/5 p-2">
          <span className="text-xl">🏆</span>
          <div className="min-w-0 flex-1 text-[12px] font-extrabold leading-tight text-white/80">
            {fa ? "جایزه عضویت در هر دو کانال" : "Bonus for joining both"}
            <span className="ms-1 text-[#facc15]">+{n(BONUS_REWARD)} 🪙</span>
          </div>
          {claimed.both ? (
            <div className="flex items-center gap-1 rounded-lg border-2 border-[#22c55e]/60 px-2 py-1 text-[12px] font-extrabold text-[#86efac]">
              <IconCheck size={14} /> {fa ? "دریافت شد" : "Claimed"}
            </div>
          ) : (
            <Btn
              variant="orange"
              silent
              className="px-2 py-1 text-[12px] disabled:opacity-40"
              onClick={() => bothClaimed && pay("both", BONUS_REWARD)}
            >
              {bothClaimed ? (fa ? "دریافت جایزه" : "Claim bonus") : fa ? "هر دو کانال" : "Both channels"}
            </Btn>
          )}
        </div>

        <div className="mt-2 text-center text-[10px] font-bold text-white/35">
          {fa ? "هر جایزه فقط یک بار قابل دریافت است" : "Each reward can be claimed once"}
=======
          {fa ? "برای دیدن آپدیت‌ها، خبرهای بازی و پشتیبانی عضو این کانال‌ها شو:" : "Follow the channels for updates, news and support:"}
        </div>

        <div className="flex flex-col gap-2">
          {CREATOR_CHANNELS.map((c) => (
            <a
              key={c.id}
              href={c.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-3d flex items-center gap-2 rounded-xl border-2 bg-white/5 px-2.5 py-2 no-underline"
              style={{ borderColor: c.color + "88", boxShadow: `0 0 18px ${c.color}22` }}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xl" style={{ background: c.color + "22" }}>
                {c.emoji}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-extrabold text-white">{fa ? c.fa : c.name}</span>
                <span className="block truncate text-[11px] font-bold text-white/50" dir="ltr">
                  eitaa.com/{c.handle.replace("@", "")}
                </span>
              </span>
              <span className="shrink-0 text-white/70" style={{ color: c.color }}>
                <ExternalIcon />
              </span>
            </a>
          ))}
        </div>

        <div className="mt-2 text-center text-[10px] font-bold text-white/35">
          {fa ? "ایتا · اتصال از طریق مرورگر یا اپ ایتا باز می‌شود" : "Eitaa · opens in the browser or the Eitaa app"}
>>>>>>> origin/main
        </div>
      </div>
    </div>
  );
}
