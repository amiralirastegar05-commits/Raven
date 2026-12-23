import { useState } from "react";
import { Icon } from "./icons";
import { Btn, Coin, Gem, Panel, PanelHead, TabStrip } from "./common";
import { SKINS } from "./skins";
import { WEAPONS } from "./weapons";
import { DANCES } from "./dances";
import { addCoins, addGems, addXp, getSave, levelInfo, updateSave, updateSettings, useSave, WEAPON_MAX_LEVEL } from "./storage";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { BUILD_TAG } from "./build";
import RootConsole, { ROOT_PASSWORD } from "./RootConsole";
import { adminGrant, adminPlayers, chatWipe, fetchCloudStats, authUser, type AdminPlayerRow, type CloudStats } from "./cloud";

/** secret developer password — the senior console has a different one */
export const ADMIN_PASSWORD = "14051405";

const row = "flex items-center justify-between rounded-[8px] border border-white/10 bg-white/5 px-2 py-[5px] text-[11px]";

type Tab = "cloud" | "economy" | "unlocks" | "stats" | "system";

export default function DevPanel({ onClose }: { onClose: () => void }) {
  const fa = useLang() === "fa";
  const save = useSave();
  const [tab, setTab] = useState<Tab>("cloud");
  const [msg, setMsg] = useState("");
  const [root, setRoot] = useState(false);
  const [cloud, setCloud] = useState<CloudStats | null>(null);
  const [players, setPlayers] = useState<AdminPlayerRow[]>([]);
  const [busy, setBusy] = useState(false);
  const signedIn = !!authUser();

  const loadCloud = async () => {
    setBusy(true);
    setCloud(await fetchCloudStats());
    setPlayers(await adminPlayers(ADMIN_PASSWORD, 40));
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

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2" style={{ background: "rgba(3,6,14,.86)" }} dir={fa ? "rtl" : "ltr"}>
      <div className="flex h-full w-full max-w-[560px] flex-col gap-2">
        <Panel className="flex min-h-0 flex-1 flex-col p-2">
          <PanelHead icon="gear" color="#22d3ee" title={fa ? "پنل توسعه‌دهنده" : "Developer panel"} right={
            <button type="button" onClick={() => { sfx.back(); onClose(); }} className="rounded-full border border-white/20 px-2 py-1 text-[11px] font-black text-white/70">
              {fa ? "بستن" : "close"}
            </button>
          } />
          <TabStrip<Tab>
            value={tab}
            onChange={(v) => { sfx.click(); setTab(v); setMsg(""); }}
            options={[{ v: "economy", label: fa ? "اقتصاد" : "economy" },
              { v: "unlocks", label: fa ? "بازکردن‌ها" : "unlocks" },
              { v: "stats", label: fa ? "آمار" : "stats" },
              { v: "system", label: fa ? "سیستم" : "system" },
            ]}
          />
          <div className="scroll-y mt-2 min-h-0 flex-1 space-y-2 text-[12px] text-white/80">
            {tab === "cloud" && (
              <>
                <div className={row}>
                  <span>{fa ? "وضعیت سرور" : "server"}</span>
                  <b className={cloud ? "text-emerald-300" : "text-white/60"}>{busy ? "…" : cloud ? `${cloud.players ?? 0} ${fa ? "بازیکن" : "players"} · ${(cloud.scores ?? 0).toLocaleString()} ${fa ? "رکورد" : "scores"}` : (fa ? "نامشخص" : "unknown")}</b>
                </div>
                <Btn variant="dark" silent onClick={() => void loadCloud()} className="w-full py-1.5 text-[12px]">{fa ? "بارگذاری از ابر" : "load from cloud"}</Btn>
                {!signedIn && <div className="text-[11px] text-amber-200/80">{fa ? "برای گرنت، اول از صفحهٔ حساب وارد شو." : "sign in from the account screen to grant."}</div>}
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {players.map((pl) => (
                    <div key={pl.email} className="flex items-center justify-between gap-1 rounded-[8px] border border-white/10 bg-white/5 px-2 py-[4px] text-[11px]">
                      <span className="min-w-0 flex-1 truncate" dir="ltr">{pl.name} <span className="text-white/40">{pl.email}</span></span>
                      <span className="shrink-0 text-white/60">{pl.coins.toLocaleString()} · {pl.gems.toLocaleString()}◆</span>
                      <button type="button" className="shrink-0 rounded-[6px] border border-emerald-400/40 px-1.5 text-[10px] text-emerald-200"
                        onClick={async () => { const r = await adminGrant(ADMIN_PASSWORD, pl.email, 10000, 500); setMsg(r.ok ? (fa ? "گرنت شد" : "granted") : (r.reason || "error")); await loadCloud(); }}>
                        +10k
                      </button>
                    </div>
                  ))}
                </div>
                <Btn variant="orange" silent onClick={async () => { await chatWipe(); setMsg(fa ? "چت پاک شد" : "chat wiped"); }} className="w-full py-1.5 text-[12px]">
                  {fa ? "پاک کردن چت جهانی" : "wipe global chat"}
                </Btn>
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
                <Btn variant="green" silent onClick={() => { updateSave({ coins: 0, gems: 0 }); sfx.back(); setMsg(fa ? "کیف پول خالی شد" : "wallet cleared"); }} className="w-full py-1.5 text-[12px]">
                  {fa ? "خالی کردن کیف پول" : "clear wallet"}
                </Btn>
              </>
            )}
            {tab === "unlocks" && (
              <>
                <Btn variant="green" silent onClick={unlockAll} className="w-full py-1.5 text-[12px]">
                  {fa ? "باز کردن همه‌چیز" : "unlock everything"}
                </Btn>
                <div className="grid grid-cols-3 gap-1.5">
                  <Btn variant="dark" silent onClick={() => { updateSave({ skin: SKINS[0].id }); sfx.click(); }} className="py-1.5 text-[11px]">{fa ? "اسکین اول" : "skin #1"}</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ weapon: WEAPONS[0].id }); sfx.click(); }} className="py-1.5 text-[11px]">{fa ? "سلاح اول" : "gun #1"}</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ mode: "ffa", map: "island" }); sfx.click(); }} className="py-1.5 text-[11px]">{fa ? "ریست حالت" : "reset mode"}</Btn>
                </div>
                <div className="text-[11px] leading-relaxed text-white/50">
                  {fa ? "قفل‌ها روی ذخیرهٔ محلی همین دستگاه اعمال می‌شوند." : "unlocks are applied to this device's local save."}
                </div>
              </>
            )}
            {tab === "stats" && (
              <>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1">{fa ? "سطح" : "level"}: <b className="text-white">{lv.level}</b></div>
                  <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1">XP: <b className="text-white">{(save.xp || 0).toLocaleString()}</b></div>
                  <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1">{fa ? "کشته" : "kills"}: <b className="text-white">{save.stats?.kills ?? 0}</b></div>
                  <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1">{fa ? "مرگ" : "deaths"}: <b className="text-white">{save.stats?.deaths ?? 0}</b></div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="dark" silent onClick={() => { addXp(2500); sfx.buy(); setMsg(fa ? "+۲۵۰۰ تجربه" : "+2500 xp"); }} className="py-1.5 text-[12px]">+2,500 XP</Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ stats: { ...getSave().stats, kills: 0, deaths: 0, matches: 0, wins: 0, bestStreak: 0, headshots: 0 } }); sfx.back(); setMsg(fa ? "آمار صفر شد" : "stats zeroed"); }} className="py-1.5 text-[12px]">{fa ? "صف کردن آمار" : "zero stats"}</Btn>
                </div>
              </>
            )}
            {tab === "system" && (
              <>
                <div className="rounded-[9px] border border-white/10 bg-white/5 px-2 py-1.5" dir="ltr">build: <b className="text-cyan-300">{BUILD_TAG}</b></div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Btn variant="dark" silent onClick={() => { updateSettings({ quality: save.settings.quality === "low" ? "high" : "low" }); sfx.click(); setMsg(fa ? "کیفیت عوض شد" : "quality toggled"); }} className="py-1.5 text-[12px]">
                    {fa ? "کیفیت" : "quality"}: {save.settings.quality}
                  </Btn>
                  <Btn variant="dark" silent onClick={() => { updateSave({ thirdPerson: !save.thirdPerson }); sfx.click(); setMsg(fa ? "دوربین عوض شد" : "camera toggled"); }} className="py-1.5 text-[12px]">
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
                  const k = window.prompt("senior key");
                  if (k === ROOT_PASSWORD) { sfx.buy(); setRoot(true); }
                  else if (k !== null) sfx.error();
                }} className="w-full py-1.5 text-[12px]">
                  <Icon name="lock" size={12} color="#fff" /> {fa ? "کنسول ارشد" : "senior console"}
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
