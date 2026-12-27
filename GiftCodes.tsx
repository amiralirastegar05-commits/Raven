import { useState } from "react";
import { Gift, Ticket, Check, Loader2 } from "lucide-react";
import { Btn, Coin, Gem, ScreenFrame } from "./common";
import { useLang } from "./i18n";
import { sfx } from "./audio";
import { addCoins, addGems, updateSave, useSave } from "./storage";
import { claimGrants, giftNorm, giftRedeem } from "./cloud";

/**
 * «کد هدیه» — one short code, a fixed pile of RayCoins and gems.
 * The creator mints codes from the developer panel; here a player types one.
 * The reward is queued server-side and paid out by the normal grant loop, so a
 * code can never be redeemed twice on the same account.
 */
const REASONS: Record<string, [string, string]> = {
  not_found: ["چنین کدی وجود ندارد؛ حرف‌ها را دقیق وارد کن.", "No such code — check the letters."],
  already: ["این کد قبلاً روی همین حساب استفاده شده است.", "This code was already used on this account."],
  used_up: ["ظرفیت این کد تمام شده است.", "This code has run out of uses."],
  expired: ["این کد منقضی شده است.", "This code has expired."],
  inactive: ["این کد توسط سازنده غیرفعال شده است.", "The creator switched this code off."],
  bad_code: ["کد را کامل وارد کن.", "Type the whole code."],
  no_player: ["اتصال حساب برقرار نشد؛ یک بار دیگر تلاش کن.", "Could not reach your account — try again."],
  offline: ["برای دریافت کد هدیه باید آنلاین باشی.", "You need a connection to redeem a gift code."],
  error: ["ارتباط با سرور برقرار نشد؛ بعداً تلاش کن.", "Could not reach the server — try later."],
};

export default function GiftCodes({ back }: { back: () => void }) {
  const lang = useLang();
  const fa = lang === "fa";
  const save = useSave();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "ok" | "err" | "wait"; text: string } | null>(null);
  const [got, setGot] = useState<{ code: string; coins: number; gems: number } | null>(null);
  const history = Object.keys(save.storm.giftCodes || {}).slice(-6).reverse();

  const submit = async () => {
    const clean = giftNorm(code);
    if (clean.length < 4) {
      sfx.error();
      setNote({ kind: "err", text: REASONS.bad_code[fa ? 0 : 1] });
      return;
    }
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      sfx.error();
      setNote({ kind: "err", text: REASONS.offline[fa ? 0 : 1] });
      return;
    }
    if (save.storm.giftCodes?.[clean]) {
      sfx.error();
      setNote({ kind: "err", text: REASONS.already[fa ? 0 : 1] });
      return;
    }
    setBusy(true);
    setNote(null);
    const r = await giftRedeem(clean);
    if (r.ok) {
      const coins = Math.max(0, Math.round(r.coins || 0));
      const gems = Math.max(0, Math.round(r.gems || 0));
      updateSave({ storm: { ...save.storm, giftCodes: { ...(save.storm.giftCodes || {}), [clean]: new Date().toISOString() } } });
      sfx.buy();
      setGot({ code: r.code || clean, coins, gems });
      setCode("");
      /* pay it now instead of waiting for the poll: the queue is claimed right
         here, so the wallet really grows while the player is looking at it */
      const paid = await claimGrants();
      if (paid.coins) addCoins(paid.coins);
      if (paid.gems) addGems(paid.gems);
      setBusy(false);
      try {
        window.dispatchEvent(new Event("raven-claim-now"));
      } catch {
        /* ignore */
      }
      const landed = paid.coins > 0 || paid.gems > 0;
      setNote({
        kind: landed ? "ok" : "wait",
        text: landed
          ? fa
            ? `${paid.coins ? paid.coins.toLocaleString("en-US") + " ری‌کوین " : ""}${paid.gems ? "+ " + paid.gems.toLocaleString("en-US") + " الماس " : ""}به کیف پول اضافه شد`
            : `+${paid.coins} RayCoins +${paid.gems} gems added to your wallet`
          : fa
            ? "کد ثبت شد؛ جایزه در صف پرداخت است و تا چند ثانیه آینده به کیف پول می‌رسد."
            : "Code accepted — the reward is queued and lands in your wallet within seconds.",
      });
      return;
    }
    setBusy(false);
    sfx.error();
    const msg = REASONS[r.reason || "error"] || REASONS.error;
    setNote({ kind: "err", text: msg[fa ? 0 : 1] });
  };

  return (
    <ScreenFrame title={fa ? "کد هدیه" : "Gift code"} onBack={back}>
      <div className="mx-auto w-full max-w-[520px] space-y-2 px-3 py-3">
        <div className="relative overflow-hidden rounded-[16px] border border-amber-300/35 bg-[linear-gradient(160deg,#1a1206,#0b1220_62%)] p-3">
          <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-amber-400/10 blur-xl" />
          <div className="flex items-center gap-2 text-amber-200">
            <Gift size={20} />
            <b className="text-[14px]">{fa ? "کد هدیهٔ رِی‌ون" : "Raven gift code"}</b>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-white/60">
            {fa
              ? "کدی که سازنده یا کانال‌های رسمی منتشر می‌کنند را اینجا وارد کن؛ ری‌کوین و الماسِ همان کد مستقیم به کیف پولت می‌نشیند. هر کد فقط یک بار روی هر حساب کار می‌کند."
              : "Enter a code shared by the creator or the official channels. Its fixed RayCoins and gems land straight in your wallet, once per account."}
          </p>
          <div className="mt-2 flex items-center gap-1.5">
            <div className="relative min-w-0 flex-1">
              <Ticket size={15} className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-white/35" />
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void submit();
                }}
                placeholder="RAVEN-XXXX-XXXX"
                spellCheck={false}
                autoCapitalize="characters"
                autoComplete="off"
                dir="ltr"
                className="w-full rounded-[10px] border border-white/15 bg-black/45 py-2 pl-8 pr-2 text-center font-mono text-[13px] tracking-[0.14em] text-amber-100 outline-none placeholder:text-white/25 focus:border-amber-300/60"
              />
            </div>
            <Btn variant="green" silent onClick={() => void submit()} disabled={busy} className="shrink-0 px-3 py-2 text-[12px]">
              {busy ? <Loader2 size={15} className="animate-spin" /> : fa ? "دریافت" : "Redeem"}
            </Btn>
          </div>
          {note && (
            <div
              className={`mt-2 flex items-center gap-1.5 rounded-[9px] border px-2 py-1.5 text-[11px] font-bold ${
                note.kind === "ok"
                  ? "border-emerald-300/45 bg-emerald-400/10 text-emerald-200"
                  : note.kind === "wait"
                    ? "border-amber-300/45 bg-amber-400/10 text-amber-100"
                    : "border-red-300/45 bg-red-400/10 text-red-200"
              }`}
            >
              {note.kind === "ok" && <Check size={14} />}
              {note.kind === "wait" && <Loader2 size={14} className="animate-spin" />}
              <span>{note.text}</span>
            </div>
          )}
        </div>

        {got && (
          <div className="rounded-[14px] border border-white/12 bg-white/5 p-2.5">
            <div className="mb-1 text-[11px] font-black text-white/55" dir="ltr">
              {got.code}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[13px] font-black">
              {got.coins > 0 && (
                <span className="flex items-center gap-1 text-amber-200">
                  <Coin /> +{got.coins.toLocaleString("en-US")}
                </span>
              )}
              {got.gems > 0 && (
                <span className="flex items-center gap-1 text-fuchsia-200">
                  <Gem /> +{got.gems.toLocaleString("en-US")}
                </span>
              )}
              <span className="text-emerald-300 text-[11px]">{fa ? "واریز شد" : "deposited"}</span>
            </div>
          </div>
        )}

        {history.length > 0 && (
          <div className="rounded-[14px] border border-white/10 bg-white/[.03] p-2.5">
            <div className="mb-1 text-[11px] font-black text-white/50">{fa ? "کدهای استفاده‌شده روی این دستگاه" : "codes used on this device"}</div>
            <div className="flex flex-wrap gap-1">
              {history.map((c) => (
                <span key={c} dir="ltr" className="rounded-[7px] border border-white/12 bg-black/35 px-1.5 py-[3px] font-mono text-[10px] text-white/45 line-through">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}

        <p className="px-1 text-[10.5px] leading-relaxed text-white/35">
          {fa
            ? "کد هدیه رایگان است؛ اگر جایی برای گرفتن کد از تو پول یا رمز عبور خواستند، کلاهبرداری است."
            : "Gift codes are free. Anyone asking for money or a password in exchange for a code is scamming you."}
        </p>
      </div>
    </ScreenFrame>
  );
}
