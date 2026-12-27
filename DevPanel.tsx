import { useEffect, useState } from "react";
import { Icon } from "./icons";
import { Btn, Coin, Gem, Panel, PanelHead, Pick, TabStrip, copyText } from "./common";
import { SKINS } from "./skins";
import { WEAPONS } from "./weapons";
import { DANCES } from "./dances";
import { BOARD_MODES, MODES } from "./modes";
import { addCoins, addGems, addXp, getSave, levelInfo, updateSave, updateSettings, useSave, WEAPON_MAX_LEVEL } from "./storage";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { BUILD_TAG } from "./build";
import RootConsole from "./RootConsole";
import {
  adminDeposit, adminGiftCreate, adminGiftDelete, adminGiftList, adminGiftSet, adminGrantLog, adminPlayers,
  authUser, chatWipe, claimPeriodPrize, fetchCloudStats,
  fetchPeriodBoard, formatBoardValue, giftNewCode, globalWipe,
  type AdminGrantRow, type AdminPlayerRow, type BoardPeriod, type BoardRow, type CloudStats, type GiftCodeRow,
} from "./cloud";
import { probeServer } from "./net";

const row = "flex items-center justify-between rounded-[8px] border border-white/10 bg-white/5 px-2 py-[5px] text-[11px]";
const box = "rounded-[9px] border border-white/10 bg-white/5 px-2 py-1";

type Tab = "live" | "deposit" | "gift" | "board" | "economy" | "unlocks" | "system";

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
  const [note, setNote] = useState("");
  /* who the next deposit goes to: an email, a name, a friend code, or exact picked player_key */
  const [target, setTarget] = useState("");
  const [picked, setPicked] = useState<AdminPlayerRow | null>(null);
  const [ledger, setLedger] = useState<AdminGrantRow[]>([]);
  const [depBusy, setDepBusy] = useState(false);
  const [listed, setListed] = useState(false);
  const [board, setBoard] = useState<BoardRow[]>([]);
  const [mode, setMode] = useState<string>(BOARD_MODES[0]);
  const [period, setPeriod] = useState<BoardPeriod>("day");
  const [net, setNet] = useState<{ ok: boolean; ms: number; via: string; links: number } | null>(null);
  const [busy, setBusy] = useState(false);
  /* gift codes (کد هدیه) — minted here, redeemed by players in the lobby */
  const [gCode, setGCode] = useState("");
  const [gCoins, setGCoins] = useState("2500");
  const [gGems, setGGems] = useState("25");
  const [gUses, setGUses] = useState("1");
  const [gDays, setGDays] = useState("");
  const [giftRows, setGiftRows] = useState<GiftCodeRow[]>([]);
  const [gBusy, setGBusy] = useState(false);
  const signedIn = !!authUser();

  const loadLive = async () => {
    setBusy(true);
    setCloud(await fetchCloudStats());
    setBusy(false);
  };
  /** directory + ledger in one go, so a fresh deposit shows up everywhere */
  const refreshCredits = async () => {
    setDepBusy(true);
    const [rows, log] = await Promise.all([adminPlayers(60), adminGrantLog(20)]);
    setPlayers(rows);
    setLedger(log);
    setListed(true);
    setDepBusy(false);
  };
  useEffect(() => {
    if (tab === "deposit" && !listed) void refreshCredits();
  }, [tab, listed]);
  const loadGifts = async () => {
    setGBusy(true);
    setGiftRows(await adminGiftList(40));
    setGBusy(false);
  };
  useEffect(() => {
    if (tab === "gift") void loadGifts();
  }, [tab]);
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
    setMsg(fa ? `${c ? c.toLocaleString() + " ری‌کوین " : ""}${g ? g + " الماس " : ""}اضافه شد` : `+${c} RayCoins +${g} gems`);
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

  /** credit the picked target; exact player_key avoids collisions for duplicate guest names */
  const pay = async (to: string, exactKey?: string) => {
    const coins = Number(grantCoin || 0);
    const gems = Number(grantGem || 0);
    if (!to.trim() && !exactKey) {
      setMsg(fa ? "اول کاربر را انتخاب یا شناسه‌اش را بنویس" : "pick a player first");
      sfx.error();
      return;
    }
    if (!coins && !gems) {
      setMsg(fa ? "مقدار ری‌کوین یا الماس را وارد کن" : "enter a RayCoin or gem amount");
      sfx.error();
      return;
    }
    setDepBusy(true);
    const r = await adminDeposit(to.trim(), coins, gems, note.trim() || "admin", exactKey);
    if (r.ok) {
      try { window.dispatchEvent(new Event("raven-claim-now")); } catch { /* ignore */ }
    }
    const log = await Promise.all([adminPlayers(60), adminGrantLog(20)]);
    setPlayers(log[0]);
    setLedger(log[1]);
    setListed(true);
    setDepBusy(false);
    if (r.ok) {
      sfx.buy();
      const who = r.name || to;
      const tail = r.player_key ? ` (#${r.player_key.slice(-4)})` : "";
      setMsg(
        fa
          ? `برای ${who}${tail} ثبت شد: ${coins ? coins.toLocaleString() + " ری‌کوین" : ""}${coins && gems ? " + " : ""}${gems ? gems.toLocaleString() + " الماس" : ""} · ${r.online ? "آنلاین (ظرف ۱۵ ثانیه دریافت می‌شود)" : "در انتظار باز کردن بازی توسط بازیکن"}`
          : `deposited ${coins} RayCoins / ${gems} gems to ${who}${tail}`,
      );
    } else {
      sfx.error();
      setMsg(
        r.reason === "no_player"
          ? fa ? "کاربری با این شناسه پیدا نشد" : "no player with that id"
          : r.reason === "empty"
            ? fa ? "مقدار صفر است" : "amount is zero"
            : r.reason === "forbidden"
              ? fa ? "دسترسی سازنده تأیید نشد" : "creator access rejected"
              : fa ? `واریز انجام نشد · ${r.reason || "اتصال را چک کن"}` : `deposit failed · ${r.reason || "check the link"}`,
      );
    }
  };

  const ago = (iso: string) => {
    const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (mins < 1) return fa ? "همین حالا" : "now";
    if (mins < 60) return fa ? `${mins} دقیقه پیش` : `${mins}m ago`;
    if (mins < 1440) return fa ? `${Math.round(mins / 60)} ساعت پیش` : `${Math.round(mins / 60)}h ago`;
    return fa ? `${Math.round(mins / 1440)} روز پیش` : `${Math.round(mins / 1440)}d ago`;
  };
  const COIN_STEPS = [10000, 100000, 1000000, 10000000];
  const GEM_STEPS = [100, 1000, 10000];
  const chip = (on: boolean) =>
    "rounded-[7px] border px-1.5 py-[3px] text-[10px] font-black " +
    (on ? "border-cyan-300/80 bg-cyan-300/15 text-cyan-100" : "border-white/15 text-white/55");

  const shown = players.filter((p) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      p.name.toLowerCase().includes(q) ||
      (p.email || "").toLowerCase().includes(q) ||
      (p.friend_code || "").toLowerCase().includes(q) ||
      p.player_key.toLowerCase().includes(q)
    );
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
              { v: "deposit", label: t("واریز", "deposit") },
              { v: "gift", label: t("کد هدیه", "gift code") },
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
                <Btn variant="dark" silent onClick={async () => {
                  const [ok] = await Promise.all([globalWipe(), chatWipe()]);
                  setMsg(ok ? t("چت جهانی پاک شد", "global chat wiped") : t("خطا در پاک کردن چت", "wipe failed"));
                }} className="w-full py-1.5 text-[12px]">
                  {t("پاک کردن چت جهانی", "wipe global chat")}
                </Btn>
              </>
            )}

            {tab === "deposit" && (
              <>
                <div className="flex items-center gap-1.5">
                  <input value={target} onChange={(e) => { setTarget(e.target.value); setPicked(null); }}
                    placeholder={t("ایمیل، نام یا کد دوستی", "email, name or friend code")}
                    className="min-w-0 flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" dir="ltr" />
                  <Btn variant="green" silent onClick={() => void pay(target, picked?.player_key)} className="shrink-0 px-2 py-1 text-[11px]">
                    {depBusy ? "…" : t("واریز", "pay")}
                  </Btn>
                  <Btn variant="dark" silent onClick={() => void refreshCredits()} className="shrink-0 px-2 py-1 text-[11px]">
                    {t("بازخوانی", "reload")}
                  </Btn>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <label className={box}><span className="text-[10px] text-white/50">{t("ری‌کوین", "RayCoins")}</span>
                    <input value={grantCoin} onChange={(e) => setGrantCoin(e.target.value.replace(/\D/g, ""))} dir="ltr" inputMode="numeric"
                      className="w-full bg-transparent text-[13px] font-black text-amber-200 outline-none" /></label>
                  <label className={box}><span className="text-[10px] text-white/50">{t("الماس", "gems")}</span>
                    <input value={grantGem} onChange={(e) => setGrantGem(e.target.value.replace(/\D/g, ""))} dir="ltr" inputMode="numeric"
                      className="w-full bg-transparent text-[13px] font-black text-fuchsia-200 outline-none" /></label>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex flex-wrap gap-1">
                    {COIN_STEPS.map((v) => (
                      <button key={v} type="button" onClick={() => { setGrantCoin(String(v)); sfx.click(); }} className={chip(grantCoin === String(v))}>
                        {(v / 1000).toLocaleString()}K
                      </button>
                    ))}
                    <button type="button" onClick={() => { setGrantCoin("0"); sfx.click(); }} className={chip(grantCoin === "0")}>{t("ری‌کوین ۰", "no RayCoins")}</button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {GEM_STEPS.map((v) => (
                      <button key={v} type="button" onClick={() => { setGrantGem(String(v)); sfx.click(); }} className={chip(grantGem === String(v))}>
                        {v.toLocaleString()}◆
                      </button>
                    ))}
                    <button type="button" onClick={() => { setGrantGem("0"); sfx.click(); }} className={chip(grantGem === "0")}>{t("الماس ۰", "no gems")}</button>
                  </div>
                </div>
                <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 60))}
                  placeholder={t("یادداشت واریز (اختیاری)", "deposit note (optional)")}
                  className="w-full rounded-[8px] border border-white/12 bg-black/40 px-2 py-1 text-[11px] text-white/70" />

                {picked && (
                  <div className="rounded-[9px] border border-emerald-400/40 bg-emerald-400/10 px-2 py-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <b className="truncate" dir="ltr">{picked.name} <span className="text-white/40">{picked.email || picked.friend_code || t("مهمان", "guest")}</span></b>
                      <button type="button" onClick={() => { setPicked(null); setTarget(""); sfx.back(); }} className="shrink-0 text-white/50">✕</button>
                    </div>
                    <Btn variant="green" silent onClick={() => void pay(picked.email || picked.name, picked.player_key)} className="mt-1 w-full py-1.5 text-[12px]">
                      {depBusy
                        ? "…"
                        : t(`واریز ${grantCoin ? Number(grantCoin).toLocaleString() + " ری‌کوین" : ""}${grantCoin && grantGem ? " + " : ""}${grantGem ? Number(grantGem).toLocaleString() + " الماس" : ""} برای ${picked.name}`,
                            `deposit to ${picked.name}`)}
                    </Btn>
                  </div>
                )}

                {!signedIn && <div className="text-[11px] text-amber-200/80">{t("برای واریز باید با حساب سازنده وارد شده باشی.", "sign in with a creator account to deposit.")}</div>}

                <div className="flex items-center gap-1.5">
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("جست‌وجوی نام، ایمیل یا کد دوستی", "name, email or friend code")}
                    className="min-w-0 flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                  <span className="shrink-0 text-[10px] text-white/45">{t("بازیکن‌ها", "players")} · {shown.length}</span>
                </div>
                {shown.length === 0 && <div className="py-2 text-center text-[11px] text-white/40">{depBusy ? "…" : t("لیست خالی است؛ بازخوانی کن", "empty · press reload")}</div>}
                <div className="max-h-[34vh] space-y-1 overflow-y-auto">
                  {shown.map((pl) => {
                    const id = pl.email || pl.friend_code || pl.name;
                    const active = picked?.player_key === pl.player_key;
                    return (
                      <button key={pl.player_key} type="button" onClick={() => { setTarget(id); setPicked(pl); sfx.click(); }}
                        className="flex w-full items-center gap-1 rounded-[8px] border px-2 py-[4px] text-start text-[11px]"
                        style={{ borderColor: active ? "rgba(52,211,153,.7)" : "rgba(255,255,255,.1)", background: active ? "rgba(52,211,153,.12)" : "rgba(255,255,255,.04)" }}>
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: pl.online ? "#34d399" : "#475569" }} />
                        <span className="min-w-0 flex-1 truncate" dir="ltr">
                          {pl.name}{" "}
                          <span className="text-white/35">{pl.email || pl.friend_code || t("مهمان", "guest")}</span>{" "}
                          <span className="text-[9px] text-white/30">#{pl.player_key.slice(-4)}{pl.last_seen ? `·${ago(pl.last_seen)}` : ""}</span>
                        </span>
                        <span className="shrink-0 text-white/55" dir="ltr">{(pl.wallet_coins || pl.coins).toLocaleString()}·{(pl.wallet_gems || pl.gems).toLocaleString()}◆</span>
                        {pl.pending > 0 && (
                          <span className="shrink-0 rounded-[5px] bg-amber-300/20 px-1 text-[9px] font-black text-amber-200" dir="ltr">
                            +{pl.pending_coins.toLocaleString()}/{pl.pending_gems.toLocaleString()}◆
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-white/10 pt-1 text-[11px] text-white/45">{t("آخرین واریزها", "recent deposits")}</div>
                {ledger.length === 0 && <div className="py-2 text-center text-[11px] text-white/35">{t("واریزی ثبت نشده", "nothing deposited yet")}</div>}
                <div className="space-y-1">
                  {ledger.slice(0, 12).map((g, i) => (
                    <div key={`${g.created_at}-${i}`} className="flex items-center gap-1 rounded-[8px] border border-white/10 bg-white/5 px-2 py-[3px] text-[10px]">
                      <span className="min-w-0 flex-1 truncate" dir="ltr">{g.name}</span>
                      <span className="shrink-0 text-amber-200" dir="ltr">{g.coins.toLocaleString()}</span>
                      <span className="shrink-0 text-fuchsia-200" dir="ltr">{g.gems.toLocaleString()}◆</span>
                      <span className="shrink-0" style={{ color: g.claimed ? "#34d399" : "#fbbf24" }}>{g.claimed ? t("دریافت شد", "taken") : t("در انتظار", "pending")}</span>
                      <span className="shrink-0 text-white/35">{ago(g.created_at)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}

            {tab === "gift" && (
              <>
                <div className="flex items-center gap-1.5">
                  <input
                    value={gCode}
                    onChange={(e) => setGCode(e.target.value.toUpperCase())}
                    placeholder="RAVEN-XXXX-XXXX"
                    className="min-w-0 flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-center font-mono text-[12px] tracking-widest"
                    dir="ltr"
                    spellCheck={false}
                  />
                  <Btn variant="dark" silent onClick={() => { setGCode(giftNewCode()); sfx.click(); }} className="shrink-0 px-2 py-1 text-[11px]">
                    {t("تولید", "new")}
                  </Btn>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex items-center gap-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1">
                    <Coin size={13} />
                    <input value={gCoins} onChange={(e) => setGCoins(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric"
                      className="min-w-0 flex-1 bg-transparent text-[12px] outline-none" dir="ltr" placeholder="0" />
                  </label>
                  <label className="flex items-center gap-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1">
                    <Gem size={13} />
                    <input value={gGems} onChange={(e) => setGGems(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric"
                      className="min-w-0 flex-1 bg-transparent text-[12px] outline-none" dir="ltr" placeholder="0" />
                  </label>
                  <label className="flex items-center gap-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[10px] text-white/50">
                    {t("ظرفیت", "uses")}
                    <input value={gUses} onChange={(e) => setGUses(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric"
                      className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none" dir="ltr" placeholder="1" />
                  </label>
                  <label className="flex items-center gap-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[10px] text-white/50">
                    {t("روز اعتبار", "days")}
                    <input value={gDays} onChange={(e) => setGDays(e.target.value.replace(/[^0-9]/g, ""))} inputMode="numeric"
                      className="min-w-0 flex-1 bg-transparent text-[12px] text-white outline-none" dir="ltr" placeholder="∞" />
                  </label>
                </div>
                <Btn
                  variant="green"
                  silent
                  className="w-full py-1.5 text-[12px]"
                  onClick={async () => {
                    const code = (gCode || giftNewCode()).toUpperCase().replace(/\s+/g, "");
                    const coins = Number(gCoins || 0);
                    const gems = Number(gGems || 0);
                    if (!coins && !gems) {
                      sfx.error();
                      setMsg(t("مقدار ری‌کوین یا الماس را وارد کن", "enter a RayCoin or gem amount"));
                      return;
                    }
                    setGBusy(true);
                    const r = await adminGiftCreate(code, coins, gems, Number(gUses || 1), gDays === "" ? null : Number(gDays), "gift");
                    setGBusy(false);
                    if (r.ok) {
                      sfx.buy();
                      setGCode(code);
                      setMsg(t(`کد ${code} ساخته شد`, `code ${code} created`));
                      void loadGifts();
                    } else {
                      sfx.error();
                      setMsg(r.reason === "forbidden" ? t("فقط حساب سازنده می‌تواند کد بسازد", "creator account only") : r.reason || "error");
                    }
                  }}
                >
                  {gBusy ? "…" : t("ساخت کد هدیه", "create gift code")}
                </Btn>
                <div className="flex items-center justify-between text-[11px] text-white/50">
                  <span>{t("کدهای ساخته‌شده", "minted codes")}</span>
                  <button type="button" onClick={() => void loadGifts()} className="rounded-full border border-white/20 px-2 py-[1px] text-[10px] font-black text-white/70">
                    {gBusy ? "…" : t("بازخوانی", "reload")}
                  </button>
                </div>
                {giftRows.length === 0 && <div className="py-3 text-center text-[11px] text-white/35">{t("هنوز کدی ساخته نشده", "no codes yet")}</div>}
                {giftRows.map((g) => (
                  <div key={g.code} className={row} style={{ borderColor: g.active ? "rgba(34,211,238,.45)" : "rgba(248,113,113,.45)" }}>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <b className="truncate font-mono text-[11px] text-cyan-200" dir="ltr">{g.code}</b>
                        <span className="flex items-center gap-0.5 text-amber-200" dir="ltr">{g.coins}<Coin size={11} /></span>
                        {g.gems > 0 && <span className="flex items-center gap-0.5 text-fuchsia-200" dir="ltr">{g.gems}<Gem size={11} /></span>}
                      </div>
                      <div className="text-[10px] text-white/40" dir="ltr">
                        {g.uses}/{g.max_uses} used{g.expires_at ? ` · until ${String(g.expires_at).slice(0, 10)}` : ""}
                        {g.active ? "" : " · OFF"}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button type="button" onClick={async () => { await copyText(g.code); sfx.click(); setMsg(t("کد کپی شد", "code copied")); }}
                        className="rounded-[7px] border border-white/20 px-1.5 py-[2px] text-[10px] font-black text-white/70">
                        {t("کپی", "copy")}
                      </button>
                      <button type="button" onClick={async () => { const ok = await adminGiftSet(g.code, !g.active); if (ok) void loadGifts(); else sfx.error(); }}
                        className="rounded-[7px] border border-white/20 px-1.5 py-[2px] text-[10px] font-black text-white/70">
                        {g.active ? t("خاموش", "off") : t("روشن", "on")}
                      </button>
                      <button type="button" onClick={async () => { const ok = await adminGiftDelete(g.code); if (ok) { sfx.back(); void loadGifts(); } else sfx.error(); }}
                        className="rounded-[7px] border border-red-300/40 px-1.5 py-[2px] text-[10px] font-black text-red-200">
                        ×
                      </button>
                    </div>
                  </div>
                ))}
                <div className="text-[10.5px] leading-relaxed text-white/45">
                  {t(
                    "کدها روی سرور ساخته می‌شوند؛ بازیکن در بخش «کد هدیه» واردش می‌کند و مبلغ همان کد یک بار به کیف پولش واریز می‌شود.",
                    "Codes live on the server. A player redeems one in the gift-code screen and its fixed reward is paid out once."
                  )}
                </div>
              </>
            )}

            {tab === "board" && (
              <>
                <div className="flex items-center gap-1.5">
                  <Pick value={mode} className="flex-1" onChange={(v) => setMode(v)}
                    options={MODES.filter((m) => (BOARD_MODES as readonly string[]).includes(m.id)).map((m) => ({ v: m.id, label: fa ? m.fa : m.name }))} />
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
                <Btn variant="green" silent onClick={async () => { const r = await claimPeriodPrize(mode, period); setMsg(r.ok ? t(`جایزه: ${r.coins ?? 0} ری‌کوین + ${r.gems ?? 0} الماس`, `prize: ${r.coins ?? 0} RayCoins + ${r.gems ?? 0} gems`) : r.reason || "error"); if (r.coins) addCoins(r.coins); if (r.gems) addGems(r.gems); }} className="w-full py-1.5 text-[12px]">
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
                  <Btn variant="dark" silent onClick={() => { updateSave({ stats: { ...getSave().stats, kills: 0, deaths: 0, matches: 0, wins: 0, bestStreak: 0, headshots: 0 } }); sfx.back(); setMsg(t("آمار صفر شد", "stats zeroed")); }} className="py-1.5 text-[12px]">{t("صفر کردن آمار", "zero stats")}</Btn>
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
                <Btn variant="orange" silent onClick={() => { sfx.buy(); setRoot(true); }} className="w-full py-1.5 text-[12px]">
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
