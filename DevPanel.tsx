import { useState } from "react";
import { Icon } from "./icons";
import { Btn, Coin, Gem, Panel, PanelHead, TabStrip } from "./common";
import { SKINS } from "./skins";
import { WEAPONS } from "./weapons";
import { DANCES } from "./dances";
import { MODES } from "./modes";
import { addCoins, addGems, addXp, getSave, levelInfo, updateSave, updateSettings, useSave, WEAPON_MAX_LEVEL } from "./storage";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { BUILD_TAG } from "./build";
import RootConsole, { ROOT_PASSWORD } from "./RootConsole";
import {
  adminGrant, adminPlayers, authUser, chatWipe, claimPeriodPrize, fetchCloudStats, fetchPeriodBoard,
  formatBoardValue, type AdminPlayerRow, type BoardPeriod, type BoardRow, type CloudStats,
} from "./cloud";
import { probeServer } from "./net";

/** secret developer password — the senior console has a different one */
export const ADMIN_PASSWORD = "14051405";

const row = "flex items-center justify-between rounded-[8px] border border-white/10 bg-white/5 px-2 py-[5px] text-[11px]";
const box = "rounded-[9px] border border-white/10 bg-white/5 px-2 py-1";

type Tab = "live" | "players" | "board" | "economy" | "unlocks" | "system";

const PERIODS: { id: BoardPeriod; fa: string; en: string }[] = [
  { id: "day", fa: "روز", en: "day" },
  { id: "week", fa: "هفته", en: "week" },
  { id: "month", fa: "ماه", en: "month" },
  { id: "year", fa: "سال", en: "year" },
  { id: "all", fa: "کل", en: "all" },
];

export default function DevPanel({ onClose }: { onClose: () => void }) {
  const fa = useLang() === "fa";
  const t = (a: string, b: string) => (fa ? a : b);
  const save = useSave();
  const [tab, setTab] = useState<Tab>("live");
  const [msg, setMsg] = useState("");
  const [root, setRoot] = useState(false);
  const [cloud, setCloud] = useState<CloudStats | null>(null);
  const [players, setPlayers] = useState<AdminPlayerRow[]>([]);
  const [query, setQuery] = useState("");
  const [grantCoin, setGrantCoin] = useState("10000");
  const [grantGem, setGrantGem] = useState("500");
  const [board, setBoard] = useState<BoardRow[]>([]);
  const [mode, setMode] = useState("ffa");
  const [period, setPeriod] = useState<BoardPeriod>("day");
  const [net, setNet] = useState<{ ok: boolean; ms: number; via: string; links: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const signedIn = !!authUser();

  const loadLive = async () => {
    setBusy(true);
    setCloud(await fetchCloudStats());
    setBusy(false);
  };
  const loadPlayers = async () => {
    setBusy(true);
    setPlayers(await adminPlayers(ADMIN_PASSWORD, 60));
    setBusy(false);
  };
  const loadBoard = async () => {
    setBusy(true);
    setBoard(await fetchPeriodBoard(mode, period, 25));
    setBusy(false);
  };
  const lv = levelInfo(save.xp || 0);

  const give = (c: number, g: number) => {
    if (c) addCoins(c);
    if (g) addGems(g);
    sfx.coin();
    setMsg(fa ? `${c ? c.toLocaleString() + " سکه " : ""}${g ? g + " الماس " : ""}اضافه شد` : `+${c} coins +${g} gems`);
  };

  const unlockAll = () => {
    updateSave({
      unlocked: Array.from(new Set([...save.unlocked, ...SKINS.map((s) => s.id)])),
      weapons: Array.from(new Set([...save.weapons, ...WEAPONS.map((w) => w.id)])),
      dances: Array.from(new Set([...save.dances, ...DANCES.map((d) => d.id)])),
      weaponLevels: Object.fromEntries(WEAPONS.map((w) => [w.id, WEAPON_MAX_LEVEL])),
    });
    sfx.buy();
    setMsg(fa ? "همهٔ اسکین‌ها، سلاح‌ها و حرکات باز شد" : "everything unlocked");
  };

  const shown = players.filter((p) => {
    const q = query.trim().toLowerCase();
    return !q || p.name.toLowerCase().includes(q) || (p.email || "").toLowerCase().includes(q);
  });

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2" style={{ background: "rgba(3,6,14,.9)" }} dir={fa ? "rtl" : "ltr"}>
      <div className="flex h-full w-full max-w-[620px] flex-col gap-2">
        <Panel className="flex min-h-0 flex-1 flex-col p-2" style={{ borderColor: "rgba(34,211,238,.45)" }}>
          <PanelHead icon="gear" color="#22d3ee" title={t("پنل توسعه‌دهنده", "Developer panel")} right={
            <button type="button" onClick={() => { sfx.back(); onClose(); }} className="rounded-full border border-white/20 px-2 py-1 text-[11px] font-black text-white/70">
              {t("بستن", "close")}
            </button>
          } />
          <TabStrip<Tab>
            value={tab}
            onChange={(v) => { sfx.click(); setTab(v); setMsg(""); }}
            options={[
              { v: "live", label: t("وضعیت", "live") },
              { v: "players", label: t("بازیکن‌ها", "players") },
              { v: "board", label: t("رتبه‌بندی", "board") },
              { v: "economy", label: t("اقتصاد", "economy") },
              { v: "unlocks", label: t("بازکردن‌ها", "unlocks") },
              { v: "system", label: t("سیستم", "system") },
            ]}
          />
          <div className="scroll-y mt-2 min-h-0 flex-1 space-y-2 text-[12px] text-white/80">
            {tab === "live" && (
              <>
                <div className={row}><span>{t("نسخه", "build")}</span><b className="text-cyan-300" dir="ltr">{BUILD_TAG}</b></div>
                <div className={row}><span>{t("حساب ابری", "cloud account")}</span><b className={signedIn ? "text-emerald-300" : "text-amber-300"} dir="ltr">{authUser()?.email ?? t("وارد نشده", "signed out")}</b></div>
                <div className={row}><span>{t("بازیکن‌های ثبت‌شده", "players")}</span><b className="text-white">{cloud ? (cloud.players ?? 0).toLocaleString() : "—"}</b></div>
                <div className={row}><span>{t("رکوردها", "scores")}</span><b className="text-white">{cloud ? (cloud.scores ?? 0).toLocaleString() : "—"}</b></div>
                <div className={row}>
                  <span>{t("لینک بازی چندنفره", "multiplayer link")}</span>
                  <b className={net ? (net.ok ? "text-emerald-300" : "text-red-300") : "text-white/50"} dir="ltr">
                    {net ? `${net.ok ? "ok" : "down"} · ${net.via} · ${net.ms}ms` : "—"}
                  </b>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="dark" silent onClick={() => void loadLive()} className="py-1.5 text-[12px]">{busy ? "…" : t("بارگذاری از ابر", "load cloud")}</Btn>
                  <Btn variant="dark" silent onClick={async () => { setBusy(true); const r = await probeServer(); setNet(r); setBusy(false); setMsg(r.ok ? t("اتصال سالم است", "link is up") : t("اتصال قطع است", "link is down")); }} className="py-1.5 text-[12px]">
                    {t("تست اتصال", "probe link")}
                  </Btn>
                </div>
                <div className={row}><span>{t("کیف پول این دستگاه", "device wallet")}</span><b className="text-white">{save.coins.toLocaleString()} · {save.gems.toLocaleString()} ◆</b></div>
                <div className={row}><span>{t("سطح", "level")}</span><b className="text-white">LV {lv.level} · {(save.xp || 0).toLocaleString()} XP</b></div>
                <Btn variant="dark" silent onClick={async () => { await chatWipe(); setMsg(t("چت جهانی پاک شد", "global chat wiped")); }} className="w-full py-1.5 text-[12px]">
                  {t("پاک کردن چت جهانی", "wipe global chat")}
                </Btn>
              </>
            )}

            {tab === "players" && (
              <>
                <div className="flex items-center gap-1.5">
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("جست‌وجوی نام یا ایمیل", "name or email")} className="flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                  <Btn variant="dark" silent onClick={() => void loadPlayers()} className="px-2 py-1 text-[11px]">{busy ? "…" : t("بازخوانی", "reload")}</Btn>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className={box}><span className="text-[10px] text-white/50">{t("سکه", "coins")}</span>
                    <input value={grantCoin} onChange={(e) => setGrantCoin(e.target.value.replace(/\D/g, ""))} dir="ltr" className="w-full bg-transparent text-[12px] font-black text-amber-200 outline-none" /></label>
                  <label className={box}><span className="text-[10px] text-white/50">{t("الماس", "gems")}</span>
                    <input value={grantGem} onChange={(e) => setGrantGem(e.target.value.replace(/\D/g, ""))} dir="ltr" className="w-full bg-transparent text-[12px] font-black text-fuchsia-200 outline-none" /></label>
                </div>
                {!signedIn && <div className="text-[11px] text-amber-200/80">{t("گرنت به حساب واردشدهٔ خودت می‌رسد؛ اول از صفحهٔ حساب وارد شو.", "grants go through the signed-in admin account; sign in first.")}</div>}
                {shown.length === 0 && <div className="py-3 text-center text-[11px] text-white/40">{t("لیست را بازخوانی کن", "press reload")}</div>}
                <div className="max-h-[42vh] space-y-1 overflow-y-auto">
                  {shown.map((pl) => (
                    <div key={pl.email || pl.name} className="flex items-center gap-1 rounded-[8px] border border-white/10 bg-white/5 px-2 py-[4px] text-[11px]">
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: pl.online ? "#34d399" : "#475569" }} />
                      <span className="min-w-0 flex-1 truncate" dir="ltr">{pl.name} <span className="text-white/35">{pl.email}</span></span>
                      <span className="shrink-0 text-white/55" dir="ltr">{pl.coins.toLocaleString()}·{pl.gems.toLocaleString()}◆</span>
                      <button type="button" className="shrink-0 rounded-[6px] border border-emerald-400/40 px-1.5 text-[10px] text-emerald-200"
                        onClick={async () => {
                          const r = await adminGrant(ADMIN_PASSWORD, pl.email, Number(grantCoin || 0), Number(grantGem || 0));
                          setMsg(r.ok ? t("گرنت شد", "granted") : r.reason || "error");
                          await loadPlayers();
                        }}>
                        {t("گرنت", "grant")}
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === "board" && (
              <>
                <div className="flex items-center gap-1.5">
                  <select value={mode} onChange={(e) => setMode(e.target.value)} className="flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px] text-white">
                    {MODES.map((m) => <option key={m.id} value={m.id}>{fa ? m.fa : m.name}</option>)}
                  </select>
                  <Btn variant="dark" silent onClick={() => void loadBoard()} className="px-2 py-1 text-[11px]">{busy ? "…" : t("بازخوانی", "reload")}</Btn>
                </div>
                <div className="flex gap-1">
                  {PERIODS.map((p) => (
                    <button key={p.id} type="button" onClick={() => { setPeriod(p.id); }}
                      className="flex-1 rounded-[7px] border px-1 py-[3px] text-[10px] font-black"
                      style={{ borderColor: period === p.id ? "rgba(34,211,238,.8)" : "rgba(255,255,255,.14)", background: period === p.id ? "rgba(34,211,238,.16)" : "transparent", color: period === p.id ? "#a5f3fc" : "rgba(255,255,255,.55)" }}>
                      {fa ? p.fa : p.en}
                    </button>
                  ))}
                </div>
                <Btn variant="green" silent onClick={async () => { const r = await claimPeriodPrize(mode, period); setMsg(r.ok ? t(`جایزه: ${r.coins ?? 0} سکه + ${r.gems ?? 0} الماس`, `prize: ${r.coins ?? 0} coins + ${r.gems ?? 0} gems`) : r.reason || "error"); if (r.coins) addCoins(r.coins); if (r.gems) addGems(r.gems); }} className="w-full py-1.5 text-[12px]">
                  {t("دریافت جایزهٔ این دوره", "claim this period's prize")}
                </Btn>
                {board.length === 0 && <div className="py-3 text-center text-[11px] text-white/40">{t("چیزی ثبت نشده", "nothing yet")}</div>}
                {board.map((r) => (
                  <div key={`${r.rank}-${r.name}`} className={row} style={{ borderColor: r.isMe ? "rgba(34,211,238,.6)" : undefined }}>
                    <span className="flex items-center gap-1.5"><b className="text-white/55">#{r.rank}</b> {r.name}</span>
                    <b className="text-cyan-300" dir="ltr">{formatBoardValue(mode, r.value)}</b>
                  </div>
                ))}
              </>
            )}

            {tab === "economy" && (
              <>
                <div className="flex items-center justify-between rounded-[10px] border border-white/10 bg-white/5 px-2 py-1.5">
                  <span className="flex items-center gap-1"><Coin size={15} /> {save.coins.toLocaleString()}</span>
                  <span className="flex items-center gap-1"><Gem size={15} /> {save.gems.toLocaleString()}</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="dark" silent onClick={() => give(1000, 0)} className="py-1.5 text-[12px]">+1,000 <Coin size={13} /></Btn>
                  <Btn variant="dark" silent onClick={() => give(10000, 0)} className="py-1.5 text-[12px]">+10,000 <Coin size={13} /></Btn>
                  <Btn variant="dark" silent onClick={() => give(0, 50)} className="py-1.5 text-[12px]">+50 <Gem size={13} /></Btn>
                  <Btn variant="dark" silent onClick={() => give(0, 500)} className="py-1.5 text-[12px]">+500 <Gem size={13} /></Btn>
                </div>
                <Btn variant="green" silent onClick={() => { updateSave({ coins: 0, gems: 0 }); sfx.back(); setMsg(t("کیف پول خالی شد", "wallet cleared")); }} className="w-full py-1.5 text-[12px]">
                  {t("خالی کردن کیف پول", "clear wallet")}
                </Btn>
              </>
            )}

            {tab === "unlocks" && (
              <>
                <Btn variant="green" silent onClick={unlockAll} className="w-full py-1.5 text-[12px]">
                  {t("باز کردن همه‌چیز", "unlock everything")}
                </Btn>
                <div className="grid grid-cols-3 gap-1.5">
                  <Btn variant="dark" silent onClick={() => { updateSave({ skin: SKINS[0].id }); sfx.click(); }} className="py-1.5 text-[11px]">{t("اسکین اول", "skin #1")}</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ weapon: WEAPONS[0].id }); sfx.click(); }} className="py-1.5 text-[11px]">{t("سلاح اول", "gun #1")}</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ mode: "ffa", map: "island" }); sfx.click(); }} className="py-1.5 text-[11px]">{t("ریست حالت", "reset mode")}</Btn>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="dark" silent onClick={() => { addXp(2500); sfx.buy(); setMsg(t("+۲۵۰۰ تجربه", "+2500 xp")); }} className="py-1.5 text-[12px]">+2,500 XP</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ stats: { ...getSave().stats, kills: 0, deaths: 0, matches: 0, wins: 0, bestStreak: 0, headshots: 0 } }); sfx.back(); setMsg(t("آمار صفر شد", "stats zeroed")); }} className="py-1.5 text-[12px]">{t("صف کردن آمار", "zero stats")}</Btn>
                </div>
                <div className={row}><span>{t("کشته / مرگ", "kills / deaths")}</span><b className="text-white" dir="ltr">{save.stats?.kills ?? 0} / {save.stats?.deaths ?? 0}</b></div>
                <div className="text-[11px] leading-relaxed text-white/50">
                  {t("قفل‌ها روی ذخیرهٔ محلی همین دستگاه اعمال می‌شوند.", "unlocks are applied to this device's local save.")}
                </div>
              </>
            )}

            {tab === "system" && (
              <>
                <div className={box} dir="ltr">build: <b className="text-cyan-300">{BUILD_TAG}</b></div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="dark" silent onClick={() => { updateSettings({ quality: save.settings.quality === "low" ? "high" : "low" }); sfx.click(); setMsg(t("کیفیت عوض شد", "quality toggled")); }} className="py-1.5 text-[12px]">
                    {t("کیفیت", "quality")}: {save.settings.quality}
                  </Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ thirdPerson: !save.thirdPerson }); sfx.click(); setMsg(t("دوربین عوض شد", "camera toggled")); }} className="py-1.5 text-[12px]">
                    {save.thirdPerson ? "TPS" : "FPS"}
                  </Btn>
                </div>
                <textarea
                  dir="ltr"
                  className="h-24 w-full rounded-[9px] border border-white/12 bg-black/40 p-1.5 font-mono text-[10px] text-white/70"
                  value={JSON.stringify(getSave()).slice(0, 100000)}
                  readOnly
                />
                <Btn variant="orange" silent onClick={() => {
                  const k = window.prompt(t("کد ارشد", "senior key"));
                  if (k === ROOT_PASSWORD) { sfx.buy(); setRoot(true); }
                  else if (k !== null) sfx.error();
                }} className="w-full py-1.5 text-[12px]">
                  <Icon name="lock" size={12} color="#fff" /> {t("کنسول ارشد", "senior console")}
                </Btn>
              </>
            )}
            <div className="h-4 text-[11px] font-bold text-[#fde68a]">{msg}</div>
          </div>
        </Panel>
      </div>
      {root && <RootConsole onClose={() => setRoot(false)} />}
    </div>
  );
}
