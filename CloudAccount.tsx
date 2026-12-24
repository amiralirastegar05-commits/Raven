import { useEffect, useState } from "react";
import { Btn, Panel, PanelHead } from "./common";
import { Icon } from "./icons";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { addCoins, addGems, useSave } from "./storage";
import { authUser, claimGrants, signIn, signOut, signUp } from "./cloud";
import { pullCloud, pushCloud, syncNow, syncState, onSync, type SyncState } from "./sync";

const row = "flex items-center justify-between rounded-[8px] border border-white/10 bg-white/5 px-2 py-[5px] text-[11px]";

export default function CloudAccount({ back, onSocial }: { back: () => void; start?: string; onSocial?: () => void }) {
  const fa = useLang() === "fa";
  const t = (a: string, b: string) => (fa ? a : b);
  const save = useSave();
  const [user, setUser] = useState(authUser());
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [st, setSt] = useState<SyncState>(syncState().state);

  useEffect(() => { const off = onSync(setSt); return () => { off(); }; }, []);

  const doAuth = async (kind: "in" | "up") => {
    if (!email.includes("@") || pass.length < 6) {
      setMsg(t("ایمیل و رمز (حداقل ۶ کاراکتر) را بزن", "enter an email and a 6+ char password"));
      sfx.error();
      return;
    }
    setBusy(true);
    try {
      const u = kind === "in" ? await signIn(email, pass) : await signUp(email, pass);
      setUser(u);
      setMsg(t("وارد شدی — ذخیرهٔ ابری وصل است", "signed in — cloud save connected"));
      sfx.buy();
      await syncNow();
    } catch (e) {
      setMsg(String((e as Error)?.message || t("ناموفق بود", "failed")));
      sfx.error();
    }
    setBusy(false);
  };

  return (
    <div className="c-account absolute inset-0 z-40 flex flex-col p-2" dir={fa ? "rtl" : "ltr"} style={{ background: "linear-gradient(180deg,#0a1224,#05070f)" }}>
      <Panel className="flex min-h-0 flex-1 flex-col p-2">
        <PanelHead icon="user" color="#38bdf8" title={t("حساب و ابر", "Account & cloud")} right={
          <button type="button" onClick={() => { sfx.back(); back(); }} className="rounded-full border border-white/20 px-2 py-1 text-[11px] font-black text-white/70">
            {t("بازگشت", "back")}
          </button>
        } />
        <div className="mt-1 flex items-center gap-1.5">
          <span className="pill pill-on px-2 py-[3px] text-[11px] font-black">{t("حساب و ابر", "account & cloud")}</span>
          {onSocial && (
            <button type="button" onClick={() => { sfx.click(); onSocial(); }}
              className="ms-auto rounded-[8px] border border-amber-300/50 bg-amber-300/10 px-2 py-[3px] text-[11px] font-black text-amber-100">
              {t("رتبه‌بندی و دوستان", "ranking & friends")} ›
            </button>
          )}
        </div>
        <div className="scroll-y mt-2 min-h-0 flex-1 space-y-1.5 text-[12px] text-white/80">
          {user ? (
            <>
              <div className={row}><span>{t("ایمیل", "email")}</span><b className="text-white" dir="ltr">{user.email}</b></div>
              <div className={row}><span>{t("همگام‌سازی", "sync")}</span><b className={st === "ok" ? "text-emerald-300" : st === "error" ? "text-red-300" : "text-amber-300"}>{st}</b></div>
              <div className="grid grid-cols-2 gap-1.5">
                <Btn variant="green" silent onClick={async () => { setBusy(true); const ok = await pushCloud(); setMsg(ok ? t("بکاپ ابری ذخیره شد", "cloud backup saved") : t("ناموفق", "failed")); setBusy(false); }} className="py-1.5 text-[12px]">
                  {busy ? "…" : t("بکاپ ابری", "cloud backup")}
                </Btn>
                <Btn variant="orange" silent onClick={async () => { setBusy(true); await pullCloud(); setMsg(t("از ابر بازیابی شد", "restored from cloud")); setBusy(false); }} className="py-1.5 text-[12px]">
                  {t("بازیابی از ابر", "restore")}
                </Btn>
                <Btn variant="dark" silent onClick={async () => { const g = await claimGrants(); if (g.coins) addCoins(g.coins); if (g.gems) addGems(g.gems); setMsg(`${g.coins} + ${g.gems} ◆`); }} className="py-1.5 text-[12px]">
                  {t("دریافت هدیهٔ ادمین", "claim grants")}
                </Btn>
                <Btn variant="dark" silent onClick={async () => { setBusy(true); await syncNow(); setBusy(false); }} className="py-1.5 text-[12px]">
                  {t("همگام‌سازی الان", "sync now")}
                </Btn>
              </div>
              <div className={row}><span>{t("کیف پول محلی", "local wallet")}</span><b className="text-white">{save.coins.toLocaleString()} · {save.gems.toLocaleString()} ◆</b></div>
              <Btn variant="dark" silent onClick={() => { signOut(); setUser(null); setMsg(t("خارج شدی", "signed out")); sfx.back(); }} className="w-full py-1.5 text-[12px]">
                {t("خروج از حساب", "sign out")}
              </Btn>
            </>
          ) : (
            <>
              <div className="rounded-[9px] border border-cyan-400/30 bg-cyan-400/10 px-2 py-1.5 text-[11px] leading-relaxed text-cyan-100">
                {t("با حساب، ری‌کوین و اسکین و سطحت روی ابر ذخیره می‌شود و دوستان/چت خصوصی فعال می‌شوند. بدون حساب هم بازی آفلاین و هدایای ادمین کامل کار می‌کنند.",
                   "with an account your RayCoins, skins and level go to the cloud and friends/DMs unlock. Without one the offline game still works.")}
              </div>
              <input value={email} onChange={(e) => setEmail(e.target.value.trim())} dir="ltr" placeholder="email" className="w-full rounded-[8px] border border-white/15 bg-black/40 px-2 py-1.5 text-[12px]" />
              <input value={pass} onChange={(e) => setPass(e.target.value)} dir="ltr" type="password" placeholder="password" className="w-full rounded-[8px] border border-white/15 bg-black/40 px-2 py-1.5 text-[12px]" />
              <div className="grid grid-cols-2 gap-1.5">
                <Btn variant="green" silent onClick={() => void doAuth("in")} className="py-1.5 text-[12px]">{busy ? "…" : t("ورود", "sign in")}</Btn>
                <Btn variant="orange" silent onClick={() => void doAuth("up")} className="py-1.5 text-[12px]">{t("ثبت‌نام", "sign up")}</Btn>
              </div>
            </>
          )}
          <div className="h-4 text-[11px] font-bold text-[#fde68a]">{msg}</div>
        </div>
      </Panel>
      <div className="pointer-events-none absolute left-2 top-2 opacity-30"><Icon name="globe" size={16} color="#38bdf8" /></div>
    </div>
  );
}
