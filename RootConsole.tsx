import { useState } from "react";
import { Btn, Panel, PanelHead, TabStrip } from "./common";
import { SKINS } from "./skins";
import { WEAPONS } from "./weapons";
import { MODES } from "./modes";
import { MAPS } from "./maps";
import { addCoins, addGems, getSave, updateSave, updateSettings, useSave } from "./storage";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { BUILD_TAG } from "./build";
import {
  rootBoard, rootBoardClear, rootBoardDelete, rootLog, rootSearch, rootUpdate,
  type RootLogRow, type RootPlayerRow, type RootScoreRow,
} from "./cloud";

/** the second, deeper key — never the same as the developer panel */
export const ROOT_PASSWORD = "14051984";

type Tab = "cloud" | "board" | "player" | "world" | "danger";

export default function RootConsole({ onClose }: { onClose: () => void }) {
  const fa = useLang() === "fa";
  const save = useSave();
  const [tab, setTab] = useState<Tab>("cloud");
  const [msg, setMsg] = useState("");
  const [coins, setCoins] = useState(String(save.coins));
  const [gems, setGems] = useState(String(save.gems));
  const [bots, setBots] = useState(String(save.botCount ?? 7));
  const [q, setQ] = useState("");
  const [found, setFound] = useState<RootPlayerRow[]>([]);
  const [rows, setRows] = useState<RootScoreRow[]>([]);
  const [log, setLog] = useState<RootLogRow[]>([]);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setBusy(true);
    setFound(await rootSearch(ROOT_PASSWORD, q, 60));
    setBusy(false);
  };
  const loadBoard = async () => {
    setBusy(true);
    setRows(await rootBoard(ROOT_PASSWORD, null, "all", 40));
    setLog(await rootLog(ROOT_PASSWORD, 20));
    setBusy(false);
  };

  const ok = (s: string) => { setMsg(s); sfx.click(); };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-2" style={{ background: "rgba(2,4,10,.92)" }} dir={fa ? "rtl" : "ltr"}>
      <div className="flex h-full w-full max-w-[560px] flex-col gap-2">
        <Panel className="flex min-h-0 flex-1 flex-col p-2" style={{ borderColor: "rgba(168,85,247,.55)" }}>
          <PanelHead icon="shield" color="#a855f7" title={fa ? "کنسول ارشد" : "Senior console"} right={
            <button type="button" onClick={() => { sfx.back(); onClose(); }} className="rounded-full border border-white/20 px-2 py-1 text-[11px] font-black text-white/70">
              {fa ? "بستن" : "close"}
            </button>
          } />
          <TabStrip<Tab>
            value={tab}
            onChange={(v) => { sfx.click(); setTab(v); setMsg(""); }}
            options={[{ v: "cloud", label: fa ? "ابر و لاگ" : "cloud & log" },
              { v: "board", label: fa ? "برد" : "board" },
              { v: "player", label: fa ? "بازیکن" : "player" },
              { v: "world", label: fa ? "دنیا" : "world" },
              { v: "danger", label: fa ? "خطر" : "danger" },
            ]}
          />
          <div className="scroll-y mt-2 min-h-0 flex-1 space-y-2 text-[12px] text-white/80">
            {tab === "cloud" && (
              <>
                <div className="flex items-center gap-1.5">
                  <input value={q} onChange={(e) => setQ(e.target.value)} dir="ltr" placeholder={fa ? "نام یا ایمیل" : "name or email"} className="flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                  <Btn variant="dark" silent onClick={() => void search()} className="px-2 py-1 text-[11px]">{busy ? "…" : fa ? "جست‌وجو" : "search"}</Btn>
                </div>
                <div className="max-h-32 space-y-1 overflow-y-auto">
                  {found.map((pl) => (
                    <div key={pl.id} className="flex items-center justify-between gap-1 rounded-[8px] border border-white/10 bg-white/5 px-2 py-[4px] text-[11px]">
                      <span className="min-w-0 flex-1 truncate" dir="ltr">{pl.name} <span className="text-white/40">{pl.email || "—"}</span></span>
                      <span className="shrink-0 text-white/60">{pl.coins.toLocaleString()} · {pl.gems.toLocaleString()}◆</span>
                      <button type="button" className="shrink-0 rounded-[6px] border border-purple-400/50 px-1.5 text-[10px] text-purple-200"
                        onClick={async () => {
                          const coins = Number(window.prompt(fa ? "سکه" : "coins", "0") || 0);
                          const stamp = Date.now();
                          const r = await rootUpdate(ROOT_PASSWORD, pl.pkey, { data: { coins, rootStamp: stamp } });
                          ok(r.ok ? (fa ? "به‌روزرسانی شد" : "updated") : r.reason || "error");
                          await search();
                        }}>
                        {fa ? "ست کیف پول" : "set wallet"}
                      </button>
                    </div>
                  ))}
                </div>
                <Btn variant="dark" silent onClick={() => void loadBoard()} className="w-full py-1.5 text-[12px]">{fa ? "رکوردها و لاگ" : "scores + log"}</Btn>
                <div className="max-h-32 space-y-1 overflow-y-auto">
                  {rows.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-1 rounded-[8px] border border-white/10 bg-white/5 px-2 py-[4px] text-[11px]">
                      <span className="min-w-0 flex-1 truncate" dir="ltr">#{r.id} {r.name} · {r.mode}</span>
                      <b className="shrink-0 text-cyan-300">{r.value.toLocaleString()}</b>
                      <button type="button" className="shrink-0 rounded-[6px] border border-red-400/40 px-1.5 text-[10px] text-red-200"
                        onClick={async () => { await rootBoardDelete(ROOT_PASSWORD, r.id); await loadBoard(); }}>
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
                <Btn variant="orange" silent onClick={async () => { const m = window.prompt(fa ? "حالت برای پاک‌سازی" : "mode to clear", "ffa"); if (m) { const n = await rootBoardClear(ROOT_PASSWORD, m); ok(`${n} ${fa ? "رکورد پاک شد" : "wiped"}`); await loadBoard(); } }} className="w-full py-1.5 text-[12px]">
                  {fa ? "پاک کردن رکوردهای یک حالت" : "clear one mode"}
                </Btn>
                <div className="space-y-0.5 text-[10px] text-white/45">
                  {log.slice(0, 8).map((l, i) => <div key={i} dir="ltr" className="truncate">{l.created_at} · {l.action} · {l.detail || ""}</div>)}
                </div>
              </>
            )}
            {tab === "board" && (
              <>
                <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1.5" dir="ltr">
                  <b className="text-purple-300">RAVEN · {BUILD_TAG}</b>
                  <div className="text-[10px] text-white/45">offline build · local save only</div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1">{fa ? "اسکین‌ها" : "skins"}: <b className="text-white">{save.unlocked.length}</b>/{SKINS.length}</div>
                  <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1">{fa ? "سلاح‌ها" : "guns"}: <b className="text-white">{save.weapons.length}</b>/{WEAPONS.length}</div>
                  <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1">{fa ? "حالت‌ها" : "modes"}: <b className="text-white">{MODES.filter((m) => m.live).length}</b></div>
                  <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1">{fa ? "مپ‌ها" : "maps"}: <b className="text-white">{MAPS.length}</b></div>
                </div>
                <Btn variant="dark" silent onClick={() => { addCoins(100000); addGems(5000); ok(fa ? "۱۵۰٬۰۰۰ اعتبار اضافه شد" : "granted"); }} className="w-full py-1.5 text-[12px]">
                  {fa ? "گرنت بزرگ (۱۰۰هزار سکه + ۵۰۰۰ الماس)" : "big grant"}
                </Btn>
              </>
            )}
            {tab === "player" && (
              <>
                <label className="block text-[11px] text-white/55">{fa ? "سکه" : "coins"}</label>
                <input value={coins} onChange={(e) => setCoins(e.target.value.replace(/\D/g, "").slice(0, 9))} dir="ltr" className="w-full rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                <label className="block text-[11px] text-white/55">{fa ? "الماس" : "gems"}</label>
                <input value={gems} onChange={(e) => setGems(e.target.value.replace(/\D/g, "").slice(0, 7))} dir="ltr" className="w-full rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                <Btn variant="green" silent onClick={() => { updateSave({ coins: Number(coins) || 0, gems: Number(gems) || 0 }); sfx.buy(); ok(fa ? "ذخیره شد" : "saved"); }} className="w-full py-1.5 text-[12px]">
                  {fa ? "اعمال روی حساب محلی" : "apply to local account"}
                </Btn>
              </>
            )}
            {tab === "world" && (
              <>
                <label className="block text-[11px] text-white/55">{fa ? "تعداد ربات" : "bots"}</label>
                <input value={bots} onChange={(e) => setBots(e.target.value.replace(/\D/g, "").slice(0, 3))} dir="ltr" className="w-full rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="dark" silent onClick={() => { updateSave({ botCount: Math.max(1, Math.min(99, Number(bots) || 7)) }); ok(fa ? "ذخیره شد" : "saved"); }} className="py-1.5 text-[12px]">{fa ? "اعمال" : "apply"}</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSettings({ quality: "low" }); ok(fa ? "کیفیت پایین" : "low quality"); }} className="py-1.5 text-[12px]">{fa ? "کیفیت پایین" : "low quality"}</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ mode: "br", map: "island" }); ok(fa ? "بتل‌رویال جزیره" : "island BR"); }} className="py-1.5 text-[12px]">BR · island</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ mode: "range", map: "arctic" }); ok(fa ? "میدان تمرین" : "firing range"); }} className="py-1.5 text-[12px]">{fa ? "میدان تمرین" : "range"}</Btn>
                </div>
              </>
            )}
            {tab === "danger" && (
              <>
                <div className="rounded-[9px] border border-red-500/40 bg-red-500/10 px-2 py-1.5 text-[11px] leading-relaxed text-red-200">
                  {fa ? "اینجا مستقیم روی ذخیرهٔ همین دستگاه کار می‌کند و برگشت‌پذیر نیست." : "these act directly on this device's save and cannot be undone."}
                </div>
                <Btn variant="orange" silent onClick={() => { updateSave({ records: {}, achieved: [] }); sfx.error(); ok(fa ? "رکوردها و دستاوردها پاک شد" : "records wiped"); }} className="w-full py-1.5 text-[12px]">
                  {fa ? "پاک کردن رکوردها" : "wipe records"}
                </Btn>
                <Btn variant="orange" silent onClick={() => { updateSave({ stats: { kills: 0, deaths: 0, matches: 0, wins: 0, bestStreak: 0, headshots: 0 } }); sfx.error(); ok(fa ? "آمار پاک شد" : "stats wiped"); }} className="w-full py-1.5 text-[12px]">
                  {fa ? "پاک کردن آمار" : "wipe stats"}
                </Btn>
                <textarea dir="ltr" className="h-28 w-full rounded-[9px] border border-white/12 bg-black/40 p-1.5 font-mono text-[10px] text-white/70" value={JSON.stringify(getSave(), null, 1)} readOnly />
                <Btn variant="dark" silent onClick={() => { try { const raw = prompt("save json"); if (raw) { updateSave(JSON.parse(raw)); ok(fa ? "بازیابی شد" : "restored"); } } catch { ok(fa ? "JSON نامعتبر" : "invalid json"); } }} className="w-full py-1.5 text-[12px]">
                  {fa ? "بازیابی از JSON" : "restore from JSON"}
                </Btn>
              </>
            )}
            <div className="h-4 text-[11px] font-bold text-[#c4b5fd]">{msg}</div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
