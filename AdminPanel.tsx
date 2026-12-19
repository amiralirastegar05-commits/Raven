import { Icon } from "./icons";
import { useEffect, useState } from "react";
import { Btn, Coin } from "./common";
import { SKINS } from "./skins";
import { levelInfo, updateSave, useSave } from "./storage";
import { WEAPONS } from "./weapons";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { adminGrant, adminPlayers, type AdminPlayerRow } from "./cloud";
import { addGems } from "./storage";

/** secret developer password */
const ADMIN_PASSWORD = "14051405";

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5">
    <span className="text-[12px] font-extrabold text-white/80">{label}</span>
    <div className="flex shrink-0 items-center gap-1">{children}</div>
  </div>
);

export default function AdminPanel({ onClose }: { onClose: () => void }) {
  const save = useSave();
  const lang = useLang();
  const fa = lang === "fa";
  const L = (en: string, per: string) => (fa ? per : en);

  const [pass, setPass] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [amount, setAmount] = useState("1000");
  // credit a signed-in player's account from here (server checks the admin code)
  const [mail, setMail] = useState("");
  const [credit, setCredit] = useState("5000");
  const [creditGems, setCreditGems] = useState("0");
  const [creditMsg, setCreditMsg] = useState("");
  const [players, setPlayers] = useState<AdminPlayerRow[] | null>(null);
  const [listBusy, setListBusy] = useState(false);
  const [wrong, setWrong] = useState(false);

  const loadPlayers = () => {
    setListBusy(true);
    void adminPlayers(ADMIN_PASSWORD, 60).then((rows) => {
      setPlayers(rows);
      setListBusy(false);
    });
  };

  useEffect(() => {
    if (unlocked && !players) loadPlayers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked]);

  const tryPass = () => {
    if (pass.trim() === ADMIN_PASSWORD) {
      sfx.buy();
      setUnlocked(true);
      setWrong(false);
    } else {
      sfx.error();
      setWrong(true);
    }
  };

  const add = (n: number) => {
    sfx.coin();
    updateSave({ coins: Math.max(0, Math.round(save.coins + n)) });
  };
  const setCoins = (n: number) => {
    sfx.coin();
    updateSave({ coins: Math.max(0, Math.round(n)) });
  };

  return (
    <div className="absolute inset-0 z-[90] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm anim-fade">
      <div className="anim-pop w-[min(460px,94vw)] rounded-2xl border-2 border-[#22d3ee] bg-[#0b1224] p-3 shadow-2xl">
        <div className="mb-2 flex items-center justify-between">
          <div className="font-display flex items-center gap-1.5 text-xl text-[#67e8f9]"><Icon name="gear" size={18} /> {L("ADMIN PANEL", "پنل مدیریت")}</div>
          <Btn variant="dark" silent className="px-2 py-0.5 text-xs" onClick={onClose}>
            <Icon name="cross" size={14} stroke={2.6} />
          </Btn>
        </div>

        {!unlocked ? (
          <div className="flex flex-col gap-2">
            <div className="text-[12px] font-bold text-white/60">{L("Enter the developer password.", "رمز توسعه‌دهنده را وارد کن.")}</div>
            <input
              autoFocus
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") tryPass();
              }}
              type="password"
              inputMode="numeric"
              placeholder="••••••••"
              className={`w-full rounded-xl border-2 bg-black/60 px-3 py-2 text-center font-display tracking-[0.4em] text-white outline-none ${
                wrong ? "border-red-500" : "border-white/20 focus:border-[#22d3ee]"
              }`}
            />
            {wrong && <div className="text-center text-[11px] font-bold text-red-300">{L("Wrong password", "رمز اشتباه است")}</div>}
            <Btn variant="blue" className="w-full py-1.5 text-lg" onClick={tryPass}>
              {L("UNLOCK", "باز کن")}
            </Btn>
          </div>
        ) : (
          <div className="flex max-h-[64vh] flex-col gap-1.5 overflow-y-auto pr-1">
            <div className="flex items-center justify-between rounded-xl border border-[#fbbf24]/40 bg-[#fbbf24]/10 px-2 py-1.5">
              <span className="text-[12px] font-extrabold text-[#fde68a]">{L("Coins", "سکه‌ها")}</span>
              <span className="flex items-center gap-1 font-display text-lg text-[#fde68a]">
                <Coin size={16} /> {save.coins.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1">
              {[-1000, -100, 100, 1000].map((n) => (
                <Btn key={n} variant={n > 0 ? "green" : "red"} silent className="py-1 text-xs" onClick={() => add(n)}>
                  {n > 0 ? `+${n}` : n}
                </Btn>
              ))}
              {[10000, 100000, 1000000].map((n) => (
                <Btn key={n} variant="orange" silent className="py-1 text-xs" onClick={() => add(n)}>
                  +{n / 1000}k
                </Btn>
              ))}
              <Btn variant="gray" silent className="py-1 text-xs" onClick={() => setCoins(0)}>
                =0
              </Btn>
            </div>

            <Field label={L("Set coins", "تنظیم سکه")}>
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, "").slice(0, 9))}
                inputMode="numeric"
                className="w-24 rounded-lg border-2 border-white/20 bg-black/60 px-2 py-1 text-right text-sm font-extrabold outline-none focus:border-[#22d3ee]"
              />
              <Btn variant="blue" silent className="px-2 py-1 text-xs" onClick={() => setCoins(Number(amount) || 0)}>
                SET
              </Btn>
            </Field>

            <Field label={L("Experience", "تجربه")}>
              <span className="font-display text-sm text-[#7dd3fc]">
                {L("LV", "سطح")} {levelInfo(save.xp).level} · {save.xp} XP
              </span>
              <Btn variant="purple" silent className="px-2 py-1 text-xs" onClick={() => updateSave({ xp: save.xp + 500 })}>
                +500
              </Btn>
            </Field>

            <Field label={L("All skins", "همه اسکین‌ها")}>
              <span className="text-[11px] font-bold text-white/50">
                {save.unlocked.length}/{SKINS.length}
              </span>
              <Btn
                variant="green"
                silent
                className="px-2 py-1 text-xs"
                onClick={() => {
                  sfx.buy();
                  updateSave({ unlocked: SKINS.map((s) => s.id), weapons: WEAPONS.map((w) => w.id) });
                }}
              >
                {L("UNLOCK ALL", "همه را باز کن")}
              </Btn>
            </Field>

            <div className="rounded-xl border border-[#67e8f9]/40 bg-[#22d3ee]/10 p-1.5">
              <div className="mb-1 flex items-center gap-1 text-[11px] font-black text-[#a5f3fc]">
                <Icon name="gem" size={12} color="#a5f3fc" /> {L("Credit an account", "واریز به حساب")}
              </div>
              <input
                value={mail}
                onChange={(e) => setMail(e.target.value)}
                placeholder={L("player@mail.com", "player@mail.com")}
                autoCapitalize="none"
                inputMode="email"
                className="w-full rounded-lg border-2 border-white/20 bg-black/60 px-2 py-1 text-[12px] font-bold text-white outline-none focus:border-[#22d3ee]"
              />
              <div className="mt-1 flex items-center gap-1">
                <span className="flex flex-1 items-center gap-1 rounded-lg bg-black/45 px-1.5">
                  <Coin size={13} />
                  <input
                    value={credit}
                    onChange={(e) => setCredit(e.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
                    inputMode="numeric"
                    className="w-full bg-transparent py-1 text-[12px] font-extrabold text-[#fde68a] outline-none"
                  />
                </span>
                <span className="flex flex-1 items-center gap-1 rounded-lg bg-black/45 px-1.5">
                  <Icon name="gem" size={13} color="#c4b5fd" />
                  <input
                    value={creditGems}
                    onChange={(e) => setCreditGems(e.target.value.replace(/[^0-9]/g, "").slice(0, 8))}
                    inputMode="numeric"
                    className="w-full bg-transparent py-1 text-[12px] font-extrabold text-[#ddd6fe] outline-none"
                  />
                </span>
                <Btn
                  variant="blue"
                  className="shrink-0 px-2 py-1 text-xs"
                  onClick={() => {
                    const c = Number(credit) || 0;
                    const g = Number(creditGems) || 0;
                    if (!mail.includes("@") || (!c && !g)) {
                      sfx.error();
                      setCreditMsg(L("Enter an email and an amount", "ایمیل و مقدار را بنویس"));
                      return;
                    }
                    setCreditMsg(L("Sending…", "در حال ارسال…"));
                    void adminGrant(ADMIN_PASSWORD, mail.trim(), c, g).then((r) => {
                      if (r.ok) {
                        sfx.buy();
                        setCreditMsg(L("Sent — it lands the moment the player is in the game", "ثبت شد — همان لحظه که بازیکن در بازی باشد می‌نشیند"));
                        setMail("");
                        loadPlayers();
                      } else {
                        sfx.error();
                        setCreditMsg(r.reason === "no_player" ? L("No account with that email", "حسابی با این ایمیل نیست") : L("Failed", "نشد"));
                      }
                    });
                  }}
                >
                  {L("SEND", "بفرست")}
                </Btn>
              </div>
              <div className="mt-1 flex items-center justify-between text-[9px] font-bold text-white/40">
                <span>{L("max 1,000,000,000 coins · 100,000,000 gems", "سقف ۱٬۰۰۰٬۰۰۰٬۰۰۰ سکه · ۱۰۰٬۰۰۰٬۰۰۰ الماس")}</span>
                <button type="button" onClick={loadPlayers} className="flex items-center gap-1 text-[#a5f3fc]" style={{ touchAction: "manipulation" }}>
                  <Icon name="reload" size={10} color="#a5f3fc" /> {listBusy ? L("loading", "در حال گرفتن") : L("refresh", "بروزرسانی")}
                </button>
              </div>
              {creditMsg && <div className="mt-1 text-[10px] font-bold text-[#a5f3fc]">{creditMsg}</div>}
              <div className="mt-1 max-h-[22vh] overflow-y-auto rounded-lg bg-black/35" style={{ border: "1px solid rgba(255,255,255,.1)" }}>
                {players === null && <div className="px-2 py-1 text-[10px] font-bold text-white/40">{L("loading players…", "در حال گرفتن بازیکن‌ها…")}</div>}
                {players !== null && players.length === 0 && <div className="px-2 py-1 text-[10px] font-bold text-white/40">{L("no accounts yet", "هنوز حسابی نیست")}</div>}
                {(players ?? []).map((p) => (
                  <button
                    key={p.email}
                    type="button"
                    onClick={() => { setMail(p.email); sfx.click(); }}
                    className="flex w-full items-center gap-1 border-b border-white/5 px-1.5 py-[3px] text-start last:border-0"
                    style={{ background: mail === p.email ? "rgba(34,211,238,.16)" : "transparent", touchAction: "manipulation" }}
                  >
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: p.online ? "#4ade80" : "#64748b" }} />
                    <span className="min-w-0 flex-1 truncate text-[10px] font-extrabold text-white">{p.name}</span>
                    {p.pending > 0 && (
                      <span className="shrink-0 rounded bg-[#f59e0b]/25 px-1 text-[8px] font-black text-[#fde68a]">{p.pending}</span>
                    )}
                    <span className="min-w-0 max-w-[46%] shrink-0 truncate text-[9px] font-bold text-white/45">{p.email}</span>
                  </button>
                ))}
              </div>
            </div>

            <Field label={L("Gems (this device)", "الماس (این دستگاه)")}>
              <span className="font-display text-sm text-[#ddd6fe]">{save.gems.toLocaleString()}</span>
              <Btn variant="purple" silent className="px-2 py-1 text-xs" onClick={() => { sfx.coin(); addGems(50); }}>
                +50
              </Btn>
            </Field>

            <Field label={L("Reset progress", "ریست پیشرفت")}>
              <Btn
                variant="red"
                silent
                className="px-2 py-1 text-xs"
                onClick={() => {
                  localStorage.removeItem("blockstrike.save.v1");
                  location.reload();
                }}
              >
                {L("RESET", "ریست")}
              </Btn>
            </Field>

            <div className="mt-1 text-center text-[10px] font-bold text-white/35">
              {L("Keep this panel private.", "این پنل را مخفی نگه دار.")}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
