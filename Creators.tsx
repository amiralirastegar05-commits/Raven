import { Btn } from "./common";
import { useLang } from "./i18n";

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

  return (
    <div className="absolute inset-0 z-[95] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm anim-fade">
      <div className="anim-pop w-[min(460px,94vw)] rounded-2xl border-2 border-[#38bdf8] bg-[#0b1224] p-3 shadow-2xl">
        <div className="mb-1 flex items-center justify-between">
          <div className="font-display text-xl text-[#7dd3fc]">{fa ? "📢 کانال‌های سازنده" : "📢 CREATOR CHANNELS"}</div>
          <Btn variant="dark" silent className="px-2 py-0.5 text-xs" onClick={onClose}>
            ✕
          </Btn>
        </div>
        <div className="mb-2 text-[12px] font-bold leading-snug text-white/60">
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
        </div>
      </div>
    </div>
  );
}
