import {XLBrief} from "./CaspianUI";
import {DURATION} from "./Caspian";
import {AfterHub} from "./AfterHub";
import {isRoyale} from "./modes";
import {isMelee} from "./weapons";
import {StormHQ,DropMap,modify} from "./StormHQ";
import { posters,modeArt } from "./StormArt";
import { NightWeather, MusicToggle, nightState, division } from "./Nightfall";
import { PackageOpen, Medal, Check, Shuffle, Map as MapIcon, Image as ImageIcon, ScanLine, Gauge, ChartNoAxesColumn, ChevronRight, Clock3, Crosshair, Gift, House, Languages, MapPin, Music2, Plus, Rotate3D, Settings, ShoppingBag, SlidersHorizontal, Target, UserRound, UsersRound, Trophy, Radio } from "lucide-react";
import { art, locationArt, Launch, RavenMark } from "./Skyline";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import CharacterPreview from "./CharacterPreview";
import { SCENE_OF } from "./skinScene";
import { DANCES, getDance } from "./dances";
import { Icon } from "./icons";
import cardBg from "./assets/card-bg.webp";
import cardDesert from "./assets/card-desert.webp";
import cardSnow from "./assets/card-snow.webp";
import cardJungle from "./assets/card-jungle.webp";
import gunBg from "./assets/gun-bg.webp";

import { BUILD_TAG } from "./build";
import { DevDoor, useDevDoor } from "./DevDoor";
import { useGlobalChat } from "./globalChat";
import { copyText as copyReliable, Avatar, Btn, Coin, Gem, GemChip, IconBag, IconCheck, IconGift, IconLock, Meter, Panel, PanelHead, Pick, RarityTag, ScreenFrame, StatTile } from "./common";
import { MAPS, RANDOM_MAP_ID, getMap, isRandomMap } from "./maps";
import { LENSES } from "./lens";
import { WEAPONS, getWeapon, weaponStats, type WeaponDef } from "./weapons";
import { FINISHES } from "./finishes";
import { CHARMS, DEFAULT_ATTACH, SCOPES, STICKERS, attachmentsOf, type AttachmentSet } from "./attachments";
import LayoutEditor from "./LayoutEditor";
import { GAME_LINKS, GameChannels, JoinNudge, NUDGE_GAP } from "./GameChannels";
import ModePicker from "./ModePicker";
import { PASS_PRICE_GEMS, achList, missionList, buyPass, passActive, passDaysLeft, syncDay, wheelReady } from "./progress";
import { MODES, getMode } from "./modes";

const isNew = (id:string)=>["arvand","lilac","thicket","mono","alpine","nautilus","salve","maral","yew","plume","darya","dune","toxin","agate","serac"].includes(id);
const gunName = (id: string, fa: boolean) => {
  const w = getWeapon(id);
  return fa && w.fa ? w.fa : w.name;
};

/** every character keeps its own painted stage; five moods cover the roster */
const BACKDROPS = { city: cardBg, desert: cardDesert, snow: cardSnow, jungle: cardJungle };
function backdropFor(id: string) {
  const scene = SCENE_OF[id];
  if (scene === "desert") return BACKDROPS.desert;
  if (scene === "snow") return BACKDROPS.snow;
  if (scene === "jungle") return BACKDROPS.jungle;
  return BACKDROPS.city;
}
import GunPreview from "./GunPreview";
import WeaponArt from "./WeaponArt";
import { CUSTOM_DEFAULT, CUSTOM_ID, SKINS, bodyURL, flagURL, getSkin, RARITY_COLOR, type SkinDef } from "./skins";
import {
  DAILY_AMOUNT, DAILY_COOLDOWN, STUDIO_GEMS, WEAPON_MAX_LEVEL, addCoins, buyStudio, EVOLVE_MAX, evolveCharacter, evolutionLevel, evolveCost, claimDaily, dailyReady, getSave, levelInfo, resetLayout, resetSettings, setFinish, spendCoins, spendGems, studioOwned, unlockSkin, unlockSkinGems, unlockWeapon, unlockWeaponGems, updateSave, updateSettings, upgradeCost, upgradeWeapon, useSave, weaponLevel,
  type Difficulty, type Quality,
} from "./storage";
import { HATS, MASKS, PACKS, type Cosmetics } from "./cosmetics";
import { sfx } from "./audio";
import { clearDeviceMusic, musicSnapshot, pickDeviceMusic, subscribeMusic } from "./music";
import { RatePrompt, RateRow } from "./Rating";
import { ControlPanel } from "./ControlPanel";
import { forced, inShell, shouldAsk } from "./rating";
import { locMap, useLang, useT, type Lang } from "./i18n";
import { LOW_END, REDUCED_MOTION } from "./perf";
import { CreatorBadge, useIsCreator } from "./badges";

export type Screen = "menu" | "play" | "maps" | "characters" | "weapons" | "shop" | "settings" | "online" | "profile" | "board" | "missions" | "wheel" | "pass" | "crate" | "account" | "social" | "friends" | "gift" | "game";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */
function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => { sfx.click(); onChange(!on); }}
      className={`relative h-7 w-12 rounded-full border-2 transition-colors ${on ? "bg-[#22c55e] border-[#15803d]" : "bg-[#2b3556] border-[#0b1020]"}`}
      style={{ touchAction: "manipulation" }}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
    </button>
  );
}

/** the player's own music: any audio file on the device drives the menus */
function DeviceMusicRow() {
  const fa = useLang() === "fa";
  const [snap, setSnap] = useState(musicSnapshot());
  const fileRef = useRef<HTMLInputElement | null>(null);
  useEffect(() => subscribeMusic(() => setSnap(musicSnapshot())), []);
  return (
    <Row
      label={fa ? "موزیک از گوشی من" : "Music from my device"}
      hint={fa ? "هر فایل صوتی گوشی یا حافظه را انتخاب کن؛ تا وقتی برنامه باز است پخش می‌شود" : "pick any audio file on this device; it plays while the app stays open"}
    >
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="pill px-2 py-[3px] text-[10px] text-white"
          style={{ touchAction: "manipulation" }}
          onClick={() => { sfx.click(); fileRef.current?.click(); }}
        >
          {fa ? "انتخاب فایل" : "choose file"}
        </button>
        {snap.source === "device" ? (
          <>
            <bdi className="max-w-[92px] truncate text-[10px] font-bold text-[#a5f3fc]" dir="auto">{snap.name}</bdi>
            <button
              type="button"
              className="pill px-2 py-[3px] text-[10px] text-white/70"
              style={{ touchAction: "manipulation" }}
              onClick={() => { sfx.click(); clearDeviceMusic(); }}
            >
              {fa ? "پیش‌فرض" : "default"}
            </button>
          </>
        ) : (
          <bdi className="text-[10px] font-bold text-white/50" dir="ltr">{fa ? "آهنگ خودِ بازی" : "built-in track"}</bdi>
        )}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.ogg,.wav,.flac,.opus"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) { if (pickDeviceMusic(f)) sfx.click(); else sfx.error(); }
          e.currentTarget.value = "";
        }}
      />
    </Row>
  );
}

function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { v: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div
      className="flex gap-1 rounded-[10px] p-[3px]"
      style={{ background: "linear-gradient(180deg,rgba(6,10,22,.92),rgba(20,30,58,.86))", border: "1px solid rgba(126,164,255,.2)", boxShadow: "inset 0 1px 3px rgba(0,0,0,.7)" }}
    >
      {options.map((o) => (
        <button
          key={String(o.v)}
          type="button"
          onClick={() => { sfx.click(); onChange(o.v); }}
          className={`card-lift flex-1 rounded-[8px] border px-2 py-[5px] text-[11px] font-black transition-colors ${value === o.v ? "pill-on border-transparent" : "border-transparent text-white/65"}`}
          style={{ touchAction: "manipulation" }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div
      className="flex items-center justify-between gap-2 rounded-[9px] px-2 py-[6px]"
      style={{ background: "rgba(6,10,22,.55)", border: "1px solid rgba(126,164,255,.16)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.06)" }}
    >
      <div className="min-w-0">
        <div className="truncate text-[12px] font-extrabold leading-tight text-white">{label}</div>
        {hint && <div className="line-clamp-2 text-[9px] leading-tight text-white/45">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Slider({ value, min, max, step, onChange, w = 150 }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void; w?: number }) {
  return (
    <div className="flex items-center gap-2">
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} style={{ width: w }} />
      <span className="w-9 text-right text-xs font-extrabold tabular-nums text-white/80">{Number.isInteger(step) ? value : value.toFixed(1)}</span>
    </div>
  );
}

/** true while the device has no connection: the game keeps working offline */
function useOffline() {
  const [off, setOff] = useState(() => typeof navigator !== "undefined" && navigator.onLine === false);
  useEffect(() => {
    const on = () => setOff(false);
    const down = () => setOff(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", down);
    };
  }, []);
  return off;
}

export function sanitizeName(s: string) {
  return s.replace(/[^A-Za-z0-9_]/g, "").slice(0, 16);
}

/* ------------------------------------------------------------------ */
/* settings                                                            */
/* ------------------------------------------------------------------ */
const NAME_COST = 5000;

function Group({ icon, color, title, children }: { icon: string; color: string; title: string; children: ReactNode }) {
  return (
    <Panel className="shrink-0">
      <PanelHead icon={icon} color={color} title={title} />
      <div className="flex flex-col gap-1.5 p-2">{children}</div>
    </Panel>
  );
}

export function SettingsPanel({ compact = false, onVolume }: { compact?: boolean; onVolume?: (v: number) => void }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const s = save.settings;
  const [name, setName] = useState(save.name);
  const [confirm, setConfirm] = useState(false);
  const [resetS, setResetS] = useState(false);
  const [editLayout, setEditLayout] = useState(false);

  const renderName = !compact && (
    <Row label={t("set.username")} hint={save.nameSet ? t("set.nameCostHint", { n: NAME_COST.toLocaleString() }) : t("set.usernameHint")}>
      <div className="flex items-center gap-1.5">
        <input
          value={name}
          maxLength={16}
          onChange={(e) => setName(sanitizeName(e.target.value))}
          className="w-28 rounded-[8px] border border-white/20 bg-black/60 px-2 py-1 text-sm font-extrabold text-white outline-none focus:border-[#ffb12e]"
        />
        <button
          type="button"
          onClick={() => {
            const v = name.trim();
            if (v.length < 3) { sfx.error(); setResetS(false); return; }
            const changed = v !== save.name;
            const free = !save.nameSet;
            if (changed && !free) {
              if (save.coins < NAME_COST) { sfx.error(); return; }
              updateSave({ coins: save.coins - NAME_COST, name: v });
            } else {
              updateSave({ name: v, nameSet: true });
            }
            if (changed) sfx.buy(); else sfx.click();
          }}
          className="cta-green shrink-0 rounded-[8px] px-2.5 py-1 text-[11px] font-black text-white"
          style={{ touchAction: "manipulation" }}
        >
          {t("shop.equip")}
        </button>
      </div>
    </Row>
  );

  const renderRate = (
    <Row label={t("rate.row")} hint={t("rate.rowHint")}>
      <RateRow/>
    </Row>
  );

  /* one line for the humans behind the game: support, feedback and coin top-ups */
  const SUPPORT_URL = "https://eitaa.com/Raven_Support";
  const [supportMsg, setSupportMsg] = useState("");
  const renderSupport = (
    <Row label={lang === "fa" ? "ارتباط با ما" : "Contact us"}
      hint={lang === "fa" ? "پشتیبانی، انتقاد و پیشنهاد، خرید سکه" : "support, feedback and coin top-ups"}>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          className="pill px-2 py-[3px] text-[10px] text-white"
          style={{ touchAction: "manipulation" }}
          onClick={() => {
            sfx.click();
            try { window.open(SUPPORT_URL, "_blank", "noopener,noreferrer"); } catch { /* webview may block it */ }
            void copyReliable(SUPPORT_URL);
            setSupportMsg(lang === "fa" ? "ایتا: Raven_Support (کپی شد)" : "Eitaa: Raven_Support (copied)");
          }}
        >
          {lang === "fa" ? "ایتا" : "Eitaa"}
        </button>
        <bdi dir="ltr" className="text-[10px] font-bold text-white/70">{supportMsg || "eitaa.com/Raven_Support"}</bdi>
      </div>
    </Row>
  );

  const renderLang = (
    <Row label={t("set.language")} hint={t("set.languageHint")}>
      <Seg<Lang>
        value={lang}
        options={[{ v: "fa", label: t("set.lang.fa") }, { v: "en", label: t("set.lang.en") }]}
        onChange={(v) => updateSave({ lang: v, langSet: true })}
      />
    </Row>
  );

  const renderAudio = (
    <>
      <Row label={t("set.volume")}>
        <Slider value={s.volume} min={0} max={1} step={0.1} onChange={(v) => { updateSettings({ volume: v }); sfx.setVolume(v); onVolume?.(v); }} />
      </Row>
      {!compact && (
        <Row label={t("set.ambient")}>
          <Toggle on={s.ambient} onChange={(v) => { updateSettings({ ambient: v }); sfx.ambientEnabled = v; }} />
        </Row>
      )}
      {!compact && <DeviceMusicRow />}
    </>
  );

  const renderControls = (
    <>
      <Row label={t("set.sensitivity")} hint={t("set.sensitivityHint")}>
        <Slider value={s.sensitivity} min={0.3} max={2.5} step={0.1} onChange={(v) => updateSettings({ sensitivity: v })} />
      </Row>
      <Row label={t("set.scopeSens")} hint={t("set.scopeSensHint")}>
        <Slider value={s.scopeSens} min={0.4} max={1.8} step={0.1} onChange={(v) => updateSettings({ scopeSens: v })} />
      </Row>
      <Row label={t("set.aimToggle")} hint={t("set.aimToggleHint")}>
        <Toggle on={s.aimToggle === true} onChange={(v) => updateSettings({ aimToggle: v })} />
      </Row>
      {!compact && (
        <>
          <Row label={t("set.aimAssist")} hint={t("set.aimAssistHint")}>
            <Toggle on={s.aimAssist} onChange={(v) => updateSettings({ aimAssist: v })} />
          </Row>
          <Row label={t("set.invertY")}>
            <Toggle on={s.invertY} onChange={(v) => updateSettings({ invertY: v })} />
          </Row>
          <Row label={t("set.controlSize")} hint={t("set.controlSizeHint")}>
            <Slider value={s.controlScale} min={0.7} max={1.5} step={0.05} onChange={(v) => updateSettings({ controlScale: v })} />
          </Row>
          <Row label={t("set.hudOpacity")} hint={t("set.hudOpacityHint")}>
            <Slider value={s.hudOpacity ?? 1} min={0.35} max={1} step={0.05} onChange={(v) => updateSettings({ hudOpacity: v })} />
          </Row>
          <Row label={t("set.layout")} hint={t("set.layoutHint")}>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => { sfx.click(); setEditLayout(true); }}
                className="pill px-2 py-[3px] text-[10px] text-white"
                style={{ touchAction: "manipulation" }}
              >
                {t("layout.title")}
              </button>
              <button
                type="button"
                onClick={() => { sfx.click(); resetLayout(); }}
                className="pill px-2 py-[3px] text-[10px] text-white/70"
                style={{ touchAction: "manipulation" }}
              >
                {t("layout.reset")}
              </button>
            </div>
          </Row>
          <Row label={t("set.lens")} hint={t("set.lensHint")}>
            <div className="flex flex-wrap justify-end gap-1">
              {LENSES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => { sfx.click(); updateSettings({ lens: l.id }); }}
                  title={lang === "fa" ? l.fa : l.name}
                  className="h-6 w-6 rounded-full border-2 transition-transform"
                  style={{
                    background: l.ink,
                    borderColor: s.lens === l.id ? "#ffb12e" : "rgba(255,255,255,0.25)",
                    boxShadow: `inset 0 0 0 3px ${l.glass}, 0 0 10px ${l.glass}`,
                    transform: s.lens === l.id ? "scale(1.15)" : "scale(1)",
                    touchAction: "manipulation",
                  }}
                />
              ))}
            </div>
          </Row>
        </>
      )}
    </>
  );

  const renderGraphics = !compact && (
    <>
      <Row label={t("set.quality")} hint={t("set.qualityHint")}>
        <Seg<Quality>
          value={s.quality}
          options={[{ v: "low", label: t("set.quality.low") }, { v: "medium", label: t("set.quality.med") }, { v: "high", label: t("set.quality.high") },{v:"ultra",label:"Ultra"}]}
          onChange={(v) => updateSettings({ quality: v })}
        />
      </Row>
      <Row label={t("set.vivid")} hint={t("set.vividHint")}>
        <Toggle on={s.vivid !== false} onChange={(v) => updateSettings({ vivid: v })} />
      </Row>
      <Row label={lang==="fa"?"سایهٔ اطراف تصویر":"Vignette"} hint={lang==="fa"?"خاموش کردن روی گوشی ضعیف روان‌تر است":"turn off for a cleaner, lighter picture"}>
        <Toggle on={s.vignette !== false} onChange={(v) => updateSettings({ vignette: v })} />
      </Row>
      <Row label={lang==="fa"?"سایه‌های پویا":"Dynamic shadows"}><Toggle on={save.storm.shadows!==false} onChange={v=>modify({shadows:v})}/></Row>
      <Row label={lang==="fa"?"لرزش دوربین":"Camera shake"}><Toggle on={save.storm.shake!==false} onChange={v=>modify({shake:v})}/></Row>
      <Row label={lang==="fa"?"وضوح تصویر":"Render scale"}><div className="rv-choices">{[.75,1,1.15].map(n=><button key={n} aria-pressed={(save.storm.scale||1)===n} onClick={()=>modify({scale:n})}>{Math.round(100*n)}%</button>)}</div></Row>
      <Row label={lang==="fa"?"تنظیم خودکار گرافیک":"Reset graphics"}>
        <button type="button" onClick={() => { updateSettings({ quality: "medium", vivid: true, vignette: true }); modify({ shadows: true, scale: 1 }); sfx.click(); }} className="pill px-2.5 py-1 text-[11px] text-white/80">
          {lang==="fa"?"بازنشانی":"auto"}
        </button>
      </Row>
      <Row label={t("set.showFps")}>
        <Toggle on={s.showFps} onChange={(v) => updateSettings({ showFps: v })} />
      </Row>
    </>
  );

  const renderReset = !compact && (
    <>
      <Row label={t("set.resetSettings")} hint={t("set.resetSettingsHint")}>
        {resetS ? (
          <div className="flex gap-1">
            <button type="button" onClick={() => { resetSettings(); setResetS(false); }} className="rounded-[8px] bg-gradient-to-b from-[#ff5a5a] to-[#dc2626] px-2.5 py-1 text-[11px] font-black text-white">{t("set.sure")}</button>
            <button type="button" onClick={() => setResetS(false)} className="pill px-2.5 py-1 text-[11px] text-white">{t("set.no")}</button>
          </div>
        ) : (
          <button type="button" onClick={() => setResetS(true)} className="pill px-2.5 py-1 text-[11px] text-white/75">{t("set.resetBtn")}</button>
        )}
      </Row>
      <Row label={t("set.reset")} hint={t("set.resetHint")}>
        {confirm ? (
          <div className="flex gap-1">
            <button type="button" onClick={() => { localStorage.removeItem("blockstrike.save.v1"); location.reload(); }} className="rounded-[8px] bg-gradient-to-b from-[#ff5a5a] to-[#dc2626] px-2.5 py-1 text-[11px] font-black text-white">{t("set.sure")}</button>
            <button type="button" onClick={() => setConfirm(false)} className="pill px-2.5 py-1 text-[11px] text-white">{t("set.no")}</button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} className="pill px-2.5 py-1 text-[11px] text-white/75">{t("set.resetBtn")}</button>
        )}
      </Row>
    </>
  );

  const [group,setGroup]=useState(0);
  if (compact) {
    return (
      <div className="flex flex-col gap-1.5">
        <ControlPanel compact />
        {renderLang}
        {renderAudio}
        {renderControls}
      </div>
    );
  }

  const groups = [
    {icon:"user",title:t("set.grpAccount"),content:<>{renderName}{renderLang}{renderRate}{renderSupport}</>},
    {icon:"sound",title:t("set.grpAudio"),content:renderAudio},
    {icon:"chart",title:t("set.grpGraphics"),content:renderGraphics},
    {icon:"target",title:t("set.grpControls"),content:renderControls},
    {icon:"pad",title:t("ctl.grp"),content:<ControlPanel/>},
    {icon:"warn",title:t("set.grpReset"),content:renderReset}
  ];
  const g=groups[group];
  return (
    <div className="rv-settings">
      {editLayout && <LayoutEditor onClose={() => setEditLayout(false)} />}
      <nav>{groups.map((v,i)=><button key={v.icon} aria-pressed={group===i} onClick={()=>{sfx.click();setGroup(i);setConfirm(false);setResetS(false);}}>
        <Icon name={v.icon} size={19} color={group===i?"#ffbc37":"#a6bdd4"}/>{v.title}
      </button>)}<small dir="ltr">RAVEN · {BUILD_TAG}</small></nav>
      <div key={g.icon} className="scroll-y rv-preferences"><Group icon={g.icon} color="#ffbc37" title={g.title}>{g.content}</Group></div>
    </div>
  );
}

export function SettingsScreen({ back }: { back: () => void }) {
  const t = useT();
  return <ScreenFrame title={t("nav.settings")} onBack={back}><SettingsPanel/></ScreenFrame>;
}

function Atlas() {
  const lang=useLang(),fa=lang==="fa",save=useSave(),t=useT();
  const [plan,setPlan]=useState(isRoyale(save.mode));
  const br=isRoyale(save.mode),xl=save.mode==="br"&&!save.storm.classicBR;
  useEffect(()=>{setPlan(br)},[br]);
  const selected=useRef<HTMLButtonElement>(null);
  const random=isRandomMap(save.map);
  const sel=locMap(lang,getMap(save.map));
  useEffect(()=>{selected.current?.scrollIntoView({block:"nearest",inline:"nearest"});},[save.map]);
  return <div className={"rv-atlas"+(xl?" xl-atlas":"")}>
    <div className="rv-atlas-head">
      <h2><MapIcon/>{t("setup.chooseMap")}</h2>
      {save.mode==="br"?<div className="rv-switch">
        <button data-island="xl" aria-pressed={xl} onClick={()=>{modify({classicBR:false});setPlan(true)}}>CASPIAN XL</button>
        <button data-island="classic" aria-pressed={!xl} onClick={()=>{modify({classicBR:true});setPlan(true)}}>{fa?"کلاسیک":"Classic"}</button>
      </div>:<div className="rv-switch">
        <button aria-pressed={!plan} onClick={()=>{sfx.click();setPlan(false);}}><ImageIcon/>{fa?"تصویر":"Scene"}</button>
        <button aria-pressed={plan} onClick={()=>{sfx.click();setPlan(true);}}><ScanLine/>{fa?"نمای بالا":"Layout"}</button>
      </div>}
    </div>
    {xl?<XLBrief/>:br&&plan?<DropMap/>:<div className="scroll-y rv-atlas-list">
      <div className={br?"rv-maps nf-big-map":"rv-maps"}>
        {(br?["island"]:[RANDOM_MAP_ID,...MAPS.filter(m=>m.id!=="island").map(m=>m.id)]).map(id=>{
          const r=isRandomMap(id),m=locMap(lang,getMap(id)),on=save.map===id;
          return <button type="button" key={id} ref={on?selected:undefined} data-map={id} className={"rv-map"+(plan&&!r?" rv-plan":"")}
            aria-pressed={on} onClick={()=>{sfx.click();updateSave({map:id});}}>
            <img alt="" src={locationArt(id,plan)}/>{r&&<Shuffle/>}
            <b>{r?t("maps.random"):m.name}{br&&<small>{fa?"۱ بازیکن + ۹۹ ربات   •   پرش از هواپیما":"1 PLAYER + 99 BOTS  •  AIR DROP"}</small>}</b>{on&&<span className="rv-tick"><Check/></span>}
          </button>;
        })}
      </div>
    </div>}
    <div className="rv-caption">
      <MapPin/><div><strong>{random?t("maps.random"):sel.name}</strong> <span>{random?t("maps.randomHint"):sel.desc}</span></div>
    </div>
  </div>;
}

export function MapSelectScreen({ back }: {back:()=>void}) {
  const t=useT();
  return <ScreenFrame title={t("maps.title")} onBack={back}><Atlas/></ScreenFrame>;
}

const DURATIONS = [60,120,240] as const;
const DIFFICULTIES:Difficulty[]=["easy","normal","hard","nightmare"];

export function PlaySetupScreen({ back, start }: { back: () => void; start: () => void }) {
  const t=useT(),lang=useLang(),save=useSave(),fa=lang==="fa";
  const [pick,setPick]=useState(false);
  const mode=getMode(save.mode)??getMode("ffa")!;
  const skin=getSkin(save.skin);
  return <ScreenFrame title={t("setup.title")} onBack={back}>
    <div className="rv-setup" inert={pick}>
      <Atlas key={mode.id}/>
      <div className="rv-brief">
        <button className="rv-mode-btn" onClick={()=>{sfx.click();setPick(true);}}>
          <img alt="" src={modeArt(mode.id)}/>
          <span><small>{t("setup.mode")}</small><b>{fa?mode.fa:mode.name}</b>
          <em>{fa?mode.faRule:mode.rule}</em></span>
          <span><SlidersHorizontal/>{t("setup.change")}</span>
        </button>
        <div className="rv-rules">
          <div><h3><Clock3/>{isRoyale(mode.id)?(fa?"اندازهٔ تیم":"Squad size"):t("setup.length")}</h3>
            <div className="rv-choices">
              {isRoyale(mode.id)?([1,2,4] as const).map((n,i)=><button key={n} data-size={n} aria-pressed={(save.storm.size||1)===n} onClick={()=>modify({size:n})}>{(fa?["تکی","دونفره","چهارنفره"]:["Solo","Duo","Squad"])[i]}</button>):DURATIONS.map(d=><button data-duration={d} key={d} aria-pressed={save.duration===d} onClick={()=>{ sfx.click();updateSave({duration:d}); }}>
                {d/60} {fa?"دقیقه":"MIN"}
              </button>)}
            </div>
          </div>
          <div><h3><Gauge/>{t("setup.difficulty")}</h3>
            <div className="rv-choices">
              {DIFFICULTIES.map((d,i)=><button data-difficulty={d} key={d} aria-pressed={save.difficulty===d} onClick={()=>{ sfx.click();updateSave({difficulty:d}); }}>
                <span className="rv-bars" dir="ltr">{[0,1,2].map(j=><i style={{height:(j+1)*33+"%",opacity:i>=j?1:.25}} key={j}/>)}</span>
                {t(("setup.diff."+d) as "setup.diff.easy"|"setup.diff.normal"|"setup.diff.hard")}
              </button>)}
            </div>
          </div>
          <label className="rv-weapon-select"><span><Crosshair/>{fa?"سلاح":"Weapon"}</span>
            {mode.id==="melee"?<b>{gunName(save.secondary,fa)}</b>:skin.gun?<b>{gunName(skin.gun,fa)} · {t("setup.signature")}</b>:
              /* the native <select> dropped a white browser slab over the dark
                 game shell — Pick draws the list in the same language as the rest */
              <Pick
                value={save.weapon}
                options={WEAPONS.filter(w=>!isMelee(w.id)&&save.weapons.includes(w.id)).map(w=>({v:w.id,label:gunName(w.id,fa)}))}
                onChange={(v)=>{sfx.click();updateSave({weapon:v});}}
              />}
          </label>
        </div>
        <Launch label={t("setup.start")} action={start}/>
      </div>
    </div>
    {pick&&<ModePicker onClose={()=>setPick(false)}/>}
  </ScreenFrame>;
}

function DailyGift() {
  const t = useT();
  const save = useSave();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(id);
  }, []);
  const ready = dailyReady();
  const left = Math.max(0, DAILY_COOLDOWN - (Date.now() - save.lastDaily));
  const hrs = Math.ceil(left / 3600000);
  return (
    <Btn
      variant={ready ? "orange" : "dark"}
      disabled={!ready}
      silent
      onClick={() => {
        // the premium card doubles the daily gift
        const got = claimDaily();
        if (got) {
          if (passActive()) addCoins(got);
          sfx.buy();
        }
      }}
      className={`flex items-center gap-1.5 px-3 py-1 text-sm ${ready ? "animate-[pulsePlay_1.6s_ease-in-out_infinite]" : ""}`}
    >
      <IconGift size={18} />
      {ready ? <span>{t("shop.gift", { n: passActive() ? DAILY_AMOUNT * 2 : DAILY_AMOUNT })}</span> : <span>{t("shop.giftIn", { n: hrs })}</span>}
    </Btn>
  );
}

function SkinCard({ s, selected, owned, equipped, onClick }: { s: SkinDef; selected: boolean; owned: boolean; equipped: boolean; onClick: () => void }) {
  const lang = useLang();
  // the studio mutates the custom skin in place, so the stamp is part of the key
  const url = useMemo(() => bodyURL(s), [s, s.stamp]);
  const flag = useMemo(() => (s.flag ? flagURL(s.flag) : null), [s.flag]);
  const c = RARITY_COLOR[s.rarity];
  const theme = s.theme ?? [c, "#0b1020"];
  const name = lang === "fa" ? s.fa ?? s.name : s.name;
  const sub = lang === "fa" ? s.faTag : s.ability === "slide" ? "Longer slide" : s.ability === "steady" ? "Steadier aim" : "";
  return (
    <button
      type="button"
      onClick={() => { sfx.click(); onClick(); }}
      aria-pressed={selected} data-skin={s.id} data-tier={s.rarity} className="rv-item rv-skin relative flex flex-col overflow-hidden text-center"
      style={{
        border: `1.5px solid ${selected ? c : `${c}66`}`,
        background: "linear-gradient(180deg,#0c132a,#070b16 72%)",
        boxShadow: selected
          ? `0 0 0 1px ${c}, 0 0 22px ${c}88, 0 12px 26px rgba(2,6,20,.7)`
          : "0 8px 18px rgba(2,6,20,.55), inset 0 1px 0 rgba(255,255,255,.12)",
        touchAction: "manipulation",
      }}
    >
      {/* painted stage + character */}
      <div className="relative w-full overflow-hidden" style={{ height: "clamp(74px,20vh,122px)" }}>
        <img src={s.id==="glacier"?art.glacier:s.id==="flamewing"?art.ember:posters[s.id]||backdropFor(s.id)} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 42%", opacity: 0.92 }} />
        <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${theme[0]}3d 0%, ${theme[0]}10 38%, rgba(6,10,22,.86) 100%)` }} />
        {/* the disc the character stands on */}
        <span hidden={s.id!=="custom"} className="pointer-events-none absolute inset-x-[22%] bottom-[6%] h-[13%] rounded-[50%]" style={{ background: `radial-gradient(ellipse at 50% 45%, ${c}cc, ${c}22 58%, transparent 78%)`, filter: "blur(2.5px)" }} />
        <img
          src={url}
          hidden={!!posters[s.id]||s.id==="glacier"||s.id==="flamewing"}
          alt={name}
          draggable={false}
          className="pixel absolute bottom-[5%] left-1/2 -translate-x-1/2"
          style={{ height: "88%", filter: `drop-shadow(0 5px 8px rgba(0,0,0,.8))${owned ? "" : " brightness(.95) saturate(.94)"}` }}
        />
        <em className="s-tier"><RarityTag rarity={s.rarity}/></em>{flag && <img src={flag} alt="" draggable={false} className="absolute left-1 top-1 h-2.5 w-4 rounded-[2px] ring-1 ring-white/45" />}
        {s.ability && (
          <span className="absolute right-1 top-1 grid h-[15px] w-[15px] place-items-center rounded-[4px] bg-black/60" style={{ border: `1px solid ${c}aa` }}>
            <Icon name={s.ability === "slide" ? "slide" : "scope"} size={10} color="#fff" />
          </span>
        )}
        {!owned && <span className="rv-padlock"><IconLock size={12}/></span>}
        {equipped && (
          <span className="absolute right-1 bottom-1 grid h-[17px] w-[17px] place-items-center rounded-full text-white" style={{ background: "linear-gradient(180deg,#4ade80,#15803d)", border: "1.5px solid #bbf7d0", boxShadow: "0 0 10px rgba(74,222,128,.8)" }}>
            <IconCheck size={10} />
          </span>
        )}
      </div>

      {/* name / flavour / price */}
      <div className="plaque relative flex flex-col items-center gap-[2px] px-1 pb-1 pt-[3px]">
        <span className="font-display w-full truncate leading-tight text-white" style={{ fontSize: "clamp(11px,3.1vh,15px)" }}>{name}</span>
        <span className="w-full truncate text-[9px] font-bold leading-tight" style={{ color: `${c}dd` }}>
          {s.gun ? (
            <span className="inline-flex items-center gap-[3px]"><Icon name={getWeapon(s.gun).icon} size={9} color={`${c}dd`} /> {gunName(s.gun, lang === "fa")}</span>
          ) : sub ? sub : s.rarity}
        </span>
        {owned ? (
          equipped
            ? <span className="pill pill-green mt-[2px] px-1.5 py-[1px] text-[9px]"><IconCheck size={9} /> {lang === "fa" ? "مجهز" : "equipped"}</span>
            : <span className="pill pill-green mt-[2px] px-1.5 py-[1px] text-[9px]">{lang === "fa" ? "خریداری‌شده" : "owned"}</span>
        ) : (
          <span className="mt-[2px] flex items-center gap-1">
            <span className="pill pill-gold px-1.5 py-[1px] text-[10px]">
              <Coin size={10} /><span dir="ltr">{s.price.toLocaleString()}</span>
            </span>
            {!!s.gem && (
              <span className="pill pill-violet px-1.5 py-[1px] text-[10px]">
                <Gem size={9} /><span dir="ltr">{s.gem.toLocaleString()}</span>
              </span>
            )}
          </span>
        )}
      </div>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* weapon shop                                                         */
/* ------------------------------------------------------------------ */
function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="w-[64px] shrink-0 text-[10px] font-extrabold uppercase tracking-wide text-white/45">{label}</div>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
        <div className="h-full rounded-full" style={{ width: `${Math.round(value * 100)}%`, background: color }} />
      </div>
    </div>
  );
}

function LevelPips({ level, accent }: { level: number; accent: string }) {
  return (
    <span className="flex items-center gap-[3px]">
      {Array.from({ length: WEAPON_MAX_LEVEL }).map((_, i) => (
        <span
          key={i}
          className="block h-1.5 w-1.5 rounded-full"
          style={{ background: i < level ? accent : "rgba(255,255,255,0.18)", boxShadow: i < level ? `0 0 5px ${accent}` : undefined }}
        />
      ))}
    </span>
  );
}

function WeaponCard({
  w, fa, selected, owned, equipped, level, onClick, attachments,
}: { w: WeaponDef; fa: boolean; selected: boolean; owned: boolean; equipped: boolean; level: number; onClick: () => void; attachments?: AttachmentSet }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected} data-weapon={w.id} data-tier={w.rarity} className="rv-item rv-gun relative flex flex-col overflow-hidden text-start"
      style={{
        border: `1.5px solid ${selected ? w.accent : "rgba(126,164,255,.26)"}`,
        background: "linear-gradient(180deg,#101832,#070b16 76%)",
        boxShadow: selected
          ? `0 0 0 1px ${w.accent}, 0 0 22px ${w.accent}88, 0 12px 26px rgba(2,6,20,.7)`
          : "0 8px 18px rgba(2,6,20,.5), inset 0 1px 0 rgba(255,255,255,.1)",
        touchAction: "manipulation",
      }}
    >
      <div className="relative w-full overflow-hidden" style={{ height: "clamp(50px,14vh,84px)" }}>
        <img src={gunBg} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ opacity: 0.34 }} />
        {/* a light plate so the darkest weapons still read against the card */}
        <span className="absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 44%, rgba(198,216,255,.34) 0%, rgba(126,158,232,.14) 52%, transparent 80%)" }} />
        <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${w.accent}22 0%, transparent 45%, rgba(6,10,22,.66) 100%)` }} />
        <span className="pointer-events-none absolute inset-x-[16%] bottom-[6%] h-[16%] rounded-[50px]" style={{ background: `radial-gradient(ellipse at 50% 50%, ${w.accent}aa, transparent 72%)`, filter: "blur(3px)" }} />
        <em className="s-tier"><RarityTag rarity={w.rarity}/></em><WeaponArt id={w.id} level={level} attachments={attachments} className="absolute inset-x-1 top-1/2 h-[82%] w-[calc(100%-8px)] -translate-y-1/2 drop-shadow-[0_8px_12px_rgba(0,0,0,.8)]" />
        {equipped && (
          <span className="absolute right-1 top-1 grid h-[18px] w-[18px] place-items-center rounded-full text-white" style={{ background: "linear-gradient(180deg,#4ade80,#15803d)", border: "1.5px solid #bbf7d0", boxShadow: "0 0 10px rgba(74,222,128,.85)" }}>
            <IconCheck size={10} />
          </span>
        )}
        {!owned && !equipped && (
          <span className="absolute right-1 top-1 grid h-[17px] w-[17px] place-items-center rounded-full bg-black/60" style={{ border: "1px solid rgba(255,255,255,.28)" }}>
            <IconLock size={10} />
          </span>
        )}
      </div>
      <div className="plaque flex flex-col gap-[2px] px-1.5 pb-1 pt-[3px]">
        <span className="w-full truncate text-[12px] font-extrabold leading-tight text-white">{fa ? w.fa ?? w.name : w.name}</span>
        <span className="flex items-center gap-1 text-[9px] font-bold text-white/45">
          <span className="flex items-center gap-[2px]"><Icon name="clock" size={9} /> {w.cooldown.toFixed(2)}s</span>
          <span>·</span>
          <span className="flex items-center gap-[2px]"><Icon name={isMelee(w.id)?"knife":"scope"} size={9} /> {isMelee(w.id)?"2.7m":w.scopeFov+"°"}</span>
        </span>
        <span className="mt-[1px] flex items-center justify-between gap-1">
          <LevelPips level={level} accent={w.accent} />
          {owned ? (
            equipped ? (
              <span className="pill pill-green px-1 py-[1px] text-[9px]">{fa ? "مجهز" : "equipped"}</span>
            ) : (
              <span className="pill pill-violet px-1 py-[1px] text-[9px]">{fa ? "خریداری‌شده" : "owned"}</span>
            )
          ) : (
            <span className="flex flex-col items-end gap-[2px]">
              <span className="pill pill-gold px-1 py-[1px] text-[10px]">
                <Coin size={9} /><span dir="ltr">{w.price.toLocaleString()}</span>
              </span>
              {!!w.gem && (
                <span className="pill pill-violet px-1 py-[1px] text-[9px]">
                  <Gem size={8} /><span dir="ltr">{w.gem.toLocaleString()}</span>
                </span>
              )}
            </span>
          )}
        </span>
      </div>
    </button>
  );
}

const tiers=["","Common","Uncommon","Rare","Epic","Legendary","Mythic"] as const;
/** sentinel tier: "everything I already own", whatever its rarity */
export const OWNED="owned";
/** one predicate for every shop list, so the owned chip behaves the same everywhere */
export const tierHit=(rarity:string,owned:boolean,tier:string)=>!tier||(tier===OWNED?owned:rarity===tier);
function TierFilter({value,onSelect}:{value:string;onSelect:(value:string)=>void}){
 const fa=useLang()==="fa";
 return <div className="s-tiers">{tiers.map((r,i)=><button key={i} data-tier={r} aria-pressed={r===value} onClick={()=>{sfx.click();onSelect(r)}}>
 {fa?["همه","معمولی","غیرمعمول","کمیاب","اپیک","لجندری","متیک"][i]:r||"All"}</button>)}
 <button data-tier={OWNED} aria-pressed={value===OWNED} onClick={()=>{sfx.click();onSelect(value===OWNED?"":OWNED)}}>
 {fa?"خریداری‌شده":"Owned"}</button></div>;
}
export function WeaponScreen({ back }: { back: () => void }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const fa = lang === "fa";
  const [sel, setSel] = useState(save.weapon);
  const [tier,filter]=useState("");
  const [detail, setDetail] = useState(0);
  const [msg, setMsg] = useState("");
  const swipe = useRef(0);
  const w = getWeapon(sel);
  // swipe (or the arrow keys) walks the same order as the cards on the right
  const cycle = useMemo(
    () => WEAPONS.filter((x) => !isMelee(x.id) && tierHit(x.rarity, save.weapons.includes(x.id), tier)).map((x) => x.id as typeof sel),
    [tier, save.weapons]
  );
  const step = (d: number) => {
    if (!cycle.length) return;
    const i = Math.max(0, cycle.indexOf(sel));
    const next = cycle[(i + d + cycle.length) % cycle.length];
    if (!next) return;
    sfx.click();
    setSel(next);
    setMsg("");
  };
  const owned = save.weapons.includes(w.id);
  const equipped = save.weapon === w.id;
  const st = weaponStats(w);
  const lv = weaponLevel(w.id);
  const at = attachmentsOf(save.attachments, w.id);
  const setAt = (patch: Partial<AttachmentSet>) => {
    sfx.click();
    updateSave({ attachments: { ...(save.attachments || {}), [w.id]: { ...DEFAULT_ATTACH, ...at, ...patch } } });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const buy = () => {
    if (save.coins < w.price) {
      sfx.error();
      setMsg(t("shop.needCoins", { n: (w.price - save.coins).toLocaleString() }));
      return;
    }
    if (unlockWeapon(w.id, w.price)) {
      sfx.buy();
      updateSave({ weapon: w.id });
      setMsg(t("shop.unlocked", { name: fa ? w.fa : w.name }));
    }
  };
  const buyGems = () => {
    const cost = w.gem ?? 0;
    if (!cost) return buy();
    if (save.gems < cost) {
      sfx.error();
      setMsg(t("shop.needGems"));
      return;
    }
    if (unlockWeaponGems(w.id, cost)) {
      sfx.buy();
      updateSave({ weapon: w.id });
      setMsg(t("shop.unlocked", { name: fa ? w.fa : w.name }));
    }
  };

  return (
    <ScreenFrame title={t("nav.weapons")} onBack={back}>
      <div className="rv-collection flex h-full gap-3">
        <div className="rv-preview pn relative flex flex-col overflow-hidden"
          onTouchStart={(e) => { swipe.current = e.touches[0]?.clientX ?? 0; }}
          onTouchEnd={(e) => {
            const dx = (e.changedTouches[0]?.clientX ?? 0) - swipe.current;
            if (Math.abs(dx) > 42) step(dx < 0 ? 1 : -1);
          }}>
          <img src={art.armory} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 58%" }} />
          <span className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(8,12,26,.4) 0%, rgba(8,12,26,.18) 34%, rgba(7,11,22,.9) 62%, #060a16 100%)" }} />
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
            <span className="pointer-events-none absolute inset-x-[12%] bottom-[18%] h-[12%] rounded-[50px]" style={{ background: `radial-gradient(ellipse at 50% 50%, ${w.accent}aa, transparent 74%)`, filter: "blur(6px)" }} />
            <span className="pointer-events-none absolute inset-x-[6%] inset-y-[28%] rounded-[50%]" style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(198,216,255,.22), transparent 72%)", filter: "blur(8px)" }} />
            <GunPreview id={w.id} level={weaponLevel(w.id)} at={at} finish={save.finishes[w.id]}/>
          </div>
          {owned&&<div className="rv-tabs rv-load-tabs">
            {[fa?"مشخصات":"Stats",isMelee(w.id)?"":t("gun.attach"),fa?"رنگ":"Finish"].map((name,i)=>
            <button hidden={!name} key={name} aria-pressed={detail===i} onClick={()=>{sfx.click();setDetail(i);setMsg("");}}>{name}</button>)}
          </div>}
          <div key={String(detail)+w.id} className="scroll-y rv-weapon-info relative shrink-0 text-center">
            {(detail===0||!owned)&&<>
            <div className="flex items-center justify-center gap-1.5">
              <span className="font-display text-lg leading-tight">{fa ? w.fa : w.name}</span>
              <RarityTag rarity={w.rarity} />
            </div>
            <div className="mb-1 line-clamp-2 text-[11px] font-bold text-white/50">{fa ? w.taglineFa : w.tagline}</div>
            <div className="flex flex-col gap-1">
              <StatBar label={t("weapons.cycle")} value={st.cycle} color={w.accent} />
              {isMelee(w.id)?<b>{fa?"برد ضربه ۲٫۷ متر":"Melee range · 2.7m"}</b>:<StatBar label={t("weapons.zoom")} value={st.zoom} color={w.accent} />}
              <StatBar label={t("weapons.stability")} value={st.stability} color={w.accent} />
            </div>
            <div className="mt-1.5">
              {owned ? (
                equipped ? (
                  <div className="cta-green flex items-center justify-center gap-1.5 rounded-[10px] py-2 text-sm font-extrabold text-white">
                  <Icon name="check" size={14} stroke={3} /> {t("shop.equipped")}
                </div>
                ) : (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => { sfx.click(); updateSave({ weapon: w.id }); setMsg(t("shop.equipped")); }}
                      className="cta-green flex-1 rounded-[10px] py-1.5 font-display text-sm tracking-wide text-white"
                      style={{ touchAction: "manipulation" }}
                    >
                      {t("shop.equip")}
                    </button>
                  </div>
                )
              ) : (
                <div className="flex w-full items-stretch gap-1.5">
                  <Btn variant={save.coins >= w.price ? "orange" : "gray"} className="flex flex-1 items-center justify-center gap-1.5 py-1.5 text-lg" onClick={buy} silent>
                    <IconBag size={18} /> {t("shop.unlock")} <Coin size={18} /> {w.price.toLocaleString()}
                  </Btn>
                  {!!w.gem && (
                    <button type="button" onClick={buyGems}
                      className="flex shrink-0 items-center justify-center gap-1 rounded-[11px] px-2.5 font-display text-base text-white"
                      style={{ touchAction: "manipulation", background: save.gems >= w.gem ? "linear-gradient(180deg,#8b5cf6,#6d28d9)" : "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.18)" }}>
                      <Gem size={17} /> <span dir="ltr">{w.gem.toLocaleString()}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
            {owned && (
              <div className="mt-1.5 space-y-1 rounded-xl border border-white/10 bg-black/25 px-1.5 py-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-white/50">
                    {t("weapons.level")} {lv}/{WEAPON_MAX_LEVEL}
                  </span>
                  <LevelPips level={lv} accent={w.accent} />
                </div>
                <div className="flex items-stretch gap-1">
                  <div className="flex-1 overflow-hidden rounded-md bg-black/40">
                    <div className="h-1.5 rounded-md transition-all" style={{ width: `${(lv / WEAPON_MAX_LEVEL) * 100}%`, background: w.accent }} />
                  </div>
                </div>
                {lv >= WEAPON_MAX_LEVEL ? (
                  <div className="rounded-lg bg-[#f59e0b]/20 py-1 text-center text-[11px] font-extrabold text-[#fde68a]">
                    <span className="flex items-center justify-center gap-1">
                      <Icon name="star" size={12} fill color="#fde68a" /> {t("weapons.maxed")}
                    </span>
                  </div>
                ) : (
                  <Btn
                    variant={save.coins >= upgradeCost(w.id) ? "orange" : "gray"}
                    silent
                    className="flex w-full items-center justify-center gap-1 py-1 text-[12px]"
                    onClick={() => {
                      if (upgradeWeapon(w.id)) { sfx.buy(); setMsg(`${t("weapons.upgraded")} ${weaponLevel(w.id)}`); }
                      else { sfx.error(); setMsg(t("shop.needCoins", { n: (upgradeCost(w.id) - save.coins).toLocaleString() })); }
                    }}
                  >
                    <Icon name="up" size={12} /> {t("weapons.upgrade")} <Coin size={12} /> {upgradeCost(w.id).toLocaleString()}
                  </Btn>
                )}
              </div>
            )}
            </>}
            {owned && detail===1 && (
              <div className="mt-1.5 rounded-[10px] border border-white/10 bg-black/25 px-1.5 py-1 text-start">
                <div className="mb-1 flex items-center justify-between gap-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide text-white/45">{t("gun.attach")}</span>
                  <span className="rounded bg-white/10 px-1 text-[8px] font-black text-[#a5f3fc]" dir="ltr">
                    {SCOPES.find((x) => x.id === at.scope)?.tag} · {CHARMS.find((x) => x.id === at.charm)?.name.split(" ")[0]} · {STICKERS.find((x) => x.id === at.sticker)?.name.split(" ")[0]}
                  </span>
                </div>
                <div className="mb-0.5 text-[8px] font-black uppercase tracking-wider text-white/35">{t("gun.scope")}</div>
                <div className="scroll-x mb-1 flex gap-1 pb-1">
                  {SCOPES.map((sc) => {
                    const on = at.scope === sc.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => setAt({ scope: sc.id })}
                        className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-[3px] text-[9px] font-extrabold"
                        style={{
                          touchAction: "manipulation",
                          border: `1px solid ${on ? sc.color : "rgba(255,255,255,.18)"}`,
                          background: on ? `${sc.color}33` : "rgba(6,10,22,.7)",
                          color: on ? "#fff" : "rgba(255,255,255,.6)",
                          boxShadow: on ? `0 0 10px ${sc.color}55` : "none",
                        }}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: sc.color }} />
                        {fa ? sc.fa : sc.name}
                      </button>
                    );
                  })}
                </div>
                <div className="mb-0.5 text-[8px] font-black uppercase tracking-wider text-white/35">{t("gun.charm")}</div>
                <div className="scroll-x mb-1 flex gap-1 pb-1">
                  {CHARMS.map((c) => {
                    const on = at.charm === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setAt({ charm: c.id })}
                        className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-[3px] text-[9px] font-extrabold"
                        style={{
                          touchAction: "manipulation",
                          border: `1px solid ${on ? c.color : "rgba(255,255,255,.18)"}`,
                          background: on ? `${c.color}2e` : "rgba(6,10,22,.7)",
                          color: on ? "#fff" : "rgba(255,255,255,.6)",
                        }}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: c.color, boxShadow: on ? `0 0 8px ${c.color}` : "none" }} />
                        {fa ? c.fa : c.name}
                      </button>
                    );
                  })}
                </div>
                <div className="mb-0.5 text-[8px] font-black uppercase tracking-wider text-white/35">{t("gun.sticker")}</div>
                <div className="scroll-x flex gap-1 pb-1">
                  {STICKERS.map((sk) => {
                    const on = at.sticker === sk.id;
                    return (
                      <button
                        key={sk.id}
                        type="button"
                        onClick={() => setAt({ sticker: sk.id })}
                        className="flex shrink-0 items-center gap-1 rounded-md px-1.5 py-[3px] text-[9px] font-extrabold"
                        style={{
                          touchAction: "manipulation",
                          border: `1px solid ${on ? sk.color : "rgba(255,255,255,.18)"}`,
                          background: on ? `${sk.color}2e` : "rgba(6,10,22,.7)",
                          color: on ? "#fff" : "rgba(255,255,255,.6)",
                        }}
                      >
                        <span className="h-1.5 w-1.5 rounded-[2px]" style={{ background: sk.color }} />
                        {fa ? sk.fa : sk.name}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-0.5 flex items-center justify-between text-[8px] font-bold text-white/30">
                  <span>{t("gun.ammo")}: {w.mag} + {w.reserve} · {w.reload}s</span>
                  <span dir="ltr">{SCOPES.find((x) => x.id === at.scope)?.zoom === 1 ? "1×" : `${(1 / (SCOPES.find((x) => x.id === at.scope)?.zoom || 1)).toFixed(1)}×`}</span>
                </div>
              </div>
            )}
            {owned && detail===2 && (
              <div className="mt-1.5">
                <div className="mb-1 text-[10px] font-extrabold tracking-wide text-white/45">{t("weapons.finish")}</div>
                <div className="flex flex-wrap justify-center gap-1">
                  {FINISHES.map((f) => {
                    const gate=f.id==="gold"?25:f.id==="diamond"?75:0,n=save.storm.mastery?.[w.id]||0;
                    const on = (save.finishes?.[w.id] ?? "stock") === f.id;
                    return (
                      <button
                        key={f.id}
                        onClick={() => { if(n<gate&&!on){setMsg((fa?"حذف با این اسنایپر ":"Kills with rifle ")+n+" / "+gate);return} sfx.click(); setFinish(w.id, f.id);setMsg(""); }}
                        className={`h-6 rounded-md border px-1.5 text-[9px] font-extrabold uppercase tracking-wide text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] ${on ? "border-white ring-1 ring-white/60" : "border-white/20 opacity-80"}`}
                        style={{ background: `linear-gradient(135deg, ${f.swatch[0]}, ${f.swatch[1]})` }}
                        title={fa ? f.fa : f.name}
                      >
                        {fa ? f.fa : f.name}{n<gate&&!on?" · "+gate:""}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div role="status" className="rv-feedback">{msg}</div>
          </div>
        </div>
        <div className="scroll-y min-w-0 flex-1 pe-1">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#ffd34d,#c97a00)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(255,186,60,.45)" }}>
              <Icon name="rifle" size={11} color="#5b3300" />
            </span>
            <span className="shrink-0 text-[11px] font-black tracking-wide text-[#ffe9a8]">{fa ? "زرادخانه" : "armory"}</span>
            <span className="section-rule flex-1" />
            <span className="pill px-1.5 py-[1px] text-[9px] text-white/70" dir="ltr">{save.weapons.filter(x=>!isMelee(x)).length}/{WEAPONS.filter(x=>!isMelee(x.id)).length}</span>
          </div>
          <TierFilter value={tier} onSelect={filter}/>
          <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3">
            {WEAPONS.filter(x=>!isMelee(x.id)&&tierHit(x.rarity,save.weapons.includes(x.id),tier)).map((x) => (
              <WeaponCard
                key={x.id}
                w={x}
                fa={fa}
                selected={x.id === sel}
                owned={save.weapons.includes(x.id)}
                equipped={save.weapon === x.id}
                level={weaponLevel(x.id)}
                attachments={attachmentsOf(save.attachments, x.id)}
                onClick={() => { sfx.click(); setSel(x.id); setMsg(""); setDetail(0); }}
              />
            ))}
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-bold text-white/55">{t("weapons.hint")}</div>
        </div>
      </div>
    </ScreenFrame>
  );
}

/* ------------------------------------------------------------------ */
/* skin studio: paint your own block skin                              */
/* ------------------------------------------------------------------ */
const STUDIO_PARTS = ["shirt", "pants", "skin", "hair", "accent"] as const;

function StudioPanel({ lang, onBack }: { lang: Lang; onBack: () => void }) {
  const save = useSave();
  const fa = lang === "fa";
  const [msg, setMsg] = useState("");
  /* the maker is a diamond purchase: coins are earned in every match, diamonds
     are not, so a custom skin stays something you decide to spend on */
  const owned = studioOwned();
  const fileRef = useRef<HTMLInputElement>(null);

  const label: Record<(typeof STUDIO_PARTS)[number], string> = {
    shirt: fa ? "پیراهن" : "shirt",
    pants: fa ? "شلوار" : "pants",
    skin: fa ? "رنگ پوست" : "skin",
    hair: fa ? "مو" : "hair",
    accent: fa ? "رنگ مکمل" : "accent",
  };

  const set = (k: (typeof STUDIO_PARTS)[number], v: string) => {
    updateSave({ custom: { ...save.custom, [k]: v } });
  };

  const onPhoto = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement("canvas");
        c.width = c.height = 128;
        const g = c.getContext("2d");
        if (!g) return;
        const side = Math.min(img.width, img.height);
        g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 128, 128);
        updateSave({ custom: { ...save.custom, photo: c.toDataURL("image/jpeg", 0.82) } });
        sfx.buy();
        setMsg(fa ? "عکس روی صورت نشست" : "photo painted on the face");
      };
      img.onerror = () => setMsg(fa ? "این عکس خوانده نشد" : "that image could not be read");
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  if (!owned) {
    return (
      <div className="pb-2">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#7dd3fc]">
            <Icon name="shirt" size={13} color="#7dd3fc" /> {fa ? "استودیو اسکین" : "skin studio"}
          </span>
          <button type="button" onClick={() => { sfx.back(); onBack(); }}
            className="rounded-lg border border-white/20 bg-white/5 px-2 py-0.5 text-[10px] font-black text-white/70"
            style={{ touchAction: "manipulation" }}>
            {fa ? "بازگشت به اسکین‌ها" : "back to skins"}
          </button>
        </div>
        <div className="rounded-xl border border-[#a78bfa]/40 bg-black/40 p-3 text-center">
          <div className="mx-auto mb-2 grid h-12 w-12 place-items-center rounded-full" style={{ background: "linear-gradient(180deg,#a78bfa33,#6d28d966)", boxShadow: "inset 0 0 0 1px #a78bfa88" }}>
            <Icon name="shirt" size={22} color="#e9d5ff" />
          </div>
          <div className="text-[13px] font-black text-white">{fa ? "استودیو ساخت اسکین" : "Skin studio"}</div>
          <p className="mx-auto mt-1 mb-2 max-w-[30ch] text-[10px] font-bold leading-5 text-white/60">
            {fa ? "اسکین اختصاصی فقط با الماس ساخته می‌شود. یک‌بار می‌خری و همیشه مال خودت است."
                : "A custom skin is crafted with diamonds only. Buy it once and it stays yours."}
          </p>
          <div className="mb-2 text-[15px] font-black text-[#c4b5fd]" dir="ltr">◆ {STUDIO_GEMS}</div>
          <button type="button"
            onClick={() => {
              if (buyStudio()) { sfx.buy(); setMsg(fa ? "استودیو باز شد" : "studio unlocked"); }
              else { sfx.error(); setMsg(fa ? "الماس کافی نداری" : "not enough diamonds"); }
            }}
            className="w-full rounded-lg px-3 py-2 text-[12px] font-black text-white"
            style={{ background: "linear-gradient(180deg,#8b5cf6,#6d28d9)", boxShadow: "inset 0 1px 0 #ffffff55, 0 0 14px #8b5cf666", touchAction: "manipulation" }}>
            {fa ? `ساخت با ${STUDIO_GEMS} الماس` : `craft with ${STUDIO_GEMS} diamonds`}
          </button>
          <div className="mt-1.5 text-[9px] font-bold text-white/45" dir="ltr">◆ {save.gems}</div>
          {msg && <div className="mt-1 text-[10px] font-black text-[#a5f3fc]">{msg}</div>}
        </div>
      </div>
    );
  }

  return (
    <div className="pb-2">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-[#7dd3fc]">
          <Icon name="shirt" size={13} color="#7dd3fc" /> {fa ? "استودیو اسکین" : "skin studio"}
        </span>
        <button
          type="button"
          onClick={() => { sfx.back(); onBack(); }}
          className="rounded-lg border border-white/20 bg-white/5 px-2 py-0.5 text-[10px] font-black text-white/70"
          style={{ touchAction: "manipulation" }}
        >
          {fa ? "بازگشت به اسکین‌ها" : "back to skins"}
        </button>
      </div>

      <div className="grid gap-1.5 sm:grid-cols-2">
        {/* photo */}
        <div className="rounded-xl border border-white/12 bg-black/30 p-2">
          <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-white/45">{fa ? "عکس صورت" : "face photo"}</div>
          <div className="flex items-center gap-2">
            <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-white/10 ring-1 ring-white/25">
              {save.custom.photo ? (
                <img src={save.custom.photo} alt="" draggable={false} className="h-full w-full object-cover" />
              ) : (
                <Icon name="user" size={20} color="rgba(255,255,255,.55)" />
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <button
                type="button"
                onClick={() => { sfx.click(); fileRef.current?.click(); }}
                className="rounded-lg bg-[#38bdf8]/25 px-2 py-1 text-[10px] font-black text-[#bae6fd] ring-1 ring-[#38bdf8]/50"
                style={{ touchAction: "manipulation" }}
              >
                {save.custom.photo ? (fa ? "تغییر عکس" : "change photo") : fa ? "آپلود عکس" : "upload photo"}
              </button>
              {save.custom.photo && (
                <button
                  type="button"
                  onClick={() => { updateSave({ custom: { ...save.custom, photo: "" } }); setMsg(fa ? "عکس برداشته شد" : "photo removed"); }}
                  className="rounded-lg bg-red-500/25 px-2 py-1 text-[10px] font-black text-red-200 ring-1 ring-red-400/40"
                  style={{ touchAction: "manipulation" }}
                >
                  {fa ? "حذف عکس" : "remove photo"}
                </button>
              )}
            </div>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onPhoto(f);
              e.target.value = "";
            }}
          />
        </div>

        {/* palette */}
        <div className="rounded-xl border border-white/12 bg-black/30 p-2">
          <div className="mb-1 text-[10px] font-black uppercase tracking-wider text-white/45">{fa ? "رنگ‌ها" : "colours"}</div>
          <div className="flex flex-col gap-1">
            {STUDIO_PARTS.map((k) => (
              <label key={k} className="flex items-center gap-2" style={{ touchAction: "manipulation" }}>
                <span className="h-6 w-6 shrink-0 overflow-hidden rounded-md ring-1 ring-white/30">
                  <span className="block h-full w-full" style={{ background: save.custom[k] }} />
                </span>
                <span className="flex-1 text-[10px] font-bold text-white/70">{label[k]}</span>
                <span className="font-mono text-[9px] uppercase text-white/40">{save.custom[k]}</span>
                <input
                  type="color"
                  value={save.custom[k]}
                  onChange={(e) => set(k, e.target.value)}
                  className="h-6 w-8 cursor-pointer rounded border border-white/25 bg-transparent p-0"
                  aria-label={label[k]}
                />
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-1.5 flex items-center gap-1.5">
        <Btn
          variant="green"
          className="flex-1 py-1.5 text-sm"
          onClick={() => {
            updateSave({ skin: CUSTOM_ID });
            sfx.buy();
            setMsg(fa ? "اسکین شخصی پوشیده شد" : "your skin is on");
          }}
        >
          <Icon name="check" size={14} stroke={3} /> {fa ? "بپوش" : "wear it"}
        </Btn>
        <Btn
          variant="dark"
          className="px-2 py-1.5 text-[10px]"
          onClick={() => {
            updateSave({ custom: { ...CUSTOM_DEFAULT } });
            setMsg(fa ? "به حالت اول برگشت" : "back to the default palette");
          }}
        >
          <Icon name="reload" size={12} /> {fa ? "ریست" : "reset"}
        </Btn>
      </div>
      <div className="mt-1 h-5 text-[10px] font-bold text-[#fde68a]">{msg}</div>
    </div>
  );
}

export function SkinScreen({ mode, back }: { mode: "characters" | "shop"; back: () => void }) {
  const t = useT();
  const lang = useLang();
  const faName = lang === "fa";
  const save = useSave();
  const [sel, setSel] = useState(save.skin);
  const [mySkins, setMySkins] = useState(false);
  const [myGuns, setMyGuns] = useState(false);
  const [tier,filter]=useState("");
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState<"skins" | "dances" | "weapons">("skins");
  const [wSel, setWSel] = useState(save.weapon);
  const [dancePreview, setDancePreview] = useState<string | null>(null);

  const playDance = (id: string) => {
    setDancePreview(null);
    window.setTimeout(() => setDancePreview(id), 30);
    window.setTimeout(() => setDancePreview(null), 4400);
  };

  const buyDance = (id: string) => {
    const d = getDance(id);
    if (save.dances.includes(id)) {
      updateSave({ dance: id });
      sfx.buy();
      setMsg(`${lang === "fa" ? d.fa : d.name} · ${t("shop.equipped")}`);
      playDance(id);
      return;
    }
    if (save.coins < d.price) {
      sfx.error();
      setMsg(t("shop.needCoins", { n: (d.price - save.coins).toLocaleString() }));
      return;
    }
    if (spendCoins(d.price)) {
      updateSave({ dances: [...save.dances, id], dance: id });
      sfx.buy();
      setMsg(t("shop.unlocked", { name: lang === "fa" ? d.fa : d.name }));
      playDance(id);
    }
  };
  const skin = getSkin(sel);
  const evolution=evolutionLevel(sel);
  const evoCost=evolveCost(sel);
  const owned = save.unlocked.includes(sel);
  const equipped = save.skin === sel;
  const passOn = passActive();
  // guest stars always come first, then the season roster
  const featured = useMemo(
    () => SKINS.filter((x) => x.featured).sort((a,b)=>Number(isNew(b.id))-Number(isNew(a.id))||Number(save.unlocked.includes(b.id))-Number(save.unlocked.includes(a.id))||b.price-a.price),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [save.unlocked.length]
  );
  const list = useMemo(() => {
    const l = SKINS.filter((x) => !x.featured);
    if (mode === "characters") l.sort((a, b) => Number(save.unlocked.includes(b.id)) - Number(save.unlocked.includes(a.id)) || a.price - b.price);
    else l.sort((a, b) => Number(save.unlocked.includes(a.id)) - Number(save.unlocked.includes(b.id)) || a.price - b.price);
    return l;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, save.unlocked.length]);

  const buy = () => {
    if (save.coins < skin.price) {
      sfx.error();
      setMsg(t("shop.needCoins", { n: (skin.price - save.coins).toLocaleString() }));
      return;
    }
    if (unlockSkin(skin.id, skin.price)) {
      sfx.buy();
      updateSave({ skin: skin.id });
      setMsg(t("shop.unlocked", { name: skin.name }));
    }
  };
  const buyGems = () => {
    const cost = skin.gem ?? 0;
    if (!cost) return buy();
    if (save.gems < cost) {
      sfx.error();
      setMsg(t("shop.needGems"));
      return;
    }
    if (unlockSkinGems(skin.id, cost)) {
      sfx.buy();
      updateSave({ skin: skin.id });
      setMsg(t("shop.unlocked", { name: skin.name }));
    }
  };

  /* --- armory inside the shop: same stock as the weapons screen --- */
  const wDef = getWeapon(wSel);
  const wOwned = save.weapons.includes(wDef.id);
  const wEquipped = save.weapon === wDef.id;
  const wStats = weaponStats(wDef);
  const buyWeapon = () => {
    if (save.coins < wDef.price) {
      sfx.error();
      setMsg(t("shop.needCoins", { n: (wDef.price - save.coins).toLocaleString() }));
      return;
    }
    if (unlockWeapon(wDef.id, wDef.price)) {
      sfx.buy();
      updateSave({ weapon: wDef.id });
      setMsg(t("shop.unlocked", { name: faName && wDef.fa ? wDef.fa : wDef.name }));
    }
  };
  const buyWeaponGems = () => {
    const cost = wDef.gem ?? 0;
    if (!cost) return buyWeapon();
    if (save.gems < cost) {
      sfx.error();
      setMsg(t("shop.needGems"));
      return;
    }
    if (unlockWeaponGems(wDef.id, cost)) {
      sfx.buy();
      updateSave({ weapon: wDef.id });
      setMsg(t("shop.unlocked", { name: faName && wDef.fa ? wDef.fa : wDef.name }));
    }
  };
  const armory = mode === "shop" && tab === "weapons";

  return (
    <ScreenFrame title={mode === "shop" ? t("nav.shop") : t("nav.characters")} onBack={back} right={mode === "shop" ? <div className="flex items-center gap-1.5"><GemChip /><span className="hidden min-[420px]:flex"><DailyGift /></span></div> : undefined}>
      <div className="rv-collection flex h-full gap-3">
        <div className="rv-preview pn relative flex flex-col overflow-hidden">
          {/* painted showcase behind whichever preview is on top */}
          <img src={art.deck} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 60%" }} />
          <span className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(8,12,26,.42) 0%, rgba(8,12,26,.16) 30%, rgba(7,11,22,.86) 66%, #060a16 100%)" }} />
          {armory && (
            <>
              <div className="relative flex flex-1 items-center justify-center px-2">
                <WeaponArt id={wDef.id} level={weaponLevel(wDef.id)} className="w-[92%] drop-shadow-[0_14px_22px_rgba(0,0,0,.75)]" />
              </div>
              <div className="relative px-2 pb-2 text-center">
                <div className="mx-auto mb-1.5 h-[1px] w-[70%]" style={{ background: `linear-gradient(90deg, transparent, ${wDef.accent}cc, transparent)` }} />
                <div className="flex items-center justify-center gap-1.5">
                  <span className="font-display text-outline text-lg leading-tight">{faName ? wDef.fa ?? wDef.name : wDef.name}</span>
                  <RarityTag rarity={wDef.rarity} />
                </div>
                <div className="mb-1.5 line-clamp-2 text-[11px] font-bold text-white/55">{faName ? wDef.taglineFa : wDef.tagline}</div>
                <div className="flex flex-col gap-1.5">
                  <StatBar label={t("weapons.cycle")} value={wStats.cycle} color={wDef.accent} />
                  <StatBar label={t("weapons.zoom")} value={wStats.zoom} color={wDef.accent} />
                  <StatBar label={t("weapons.stability")} value={wStats.stability} color={wDef.accent} />
                </div>
                <div className="mt-2">
                  {wOwned ? (
                    wEquipped ? (
                      <div className="cta-green flex items-center justify-center gap-1.5 rounded-[11px] py-2 text-base font-extrabold text-white">
                        <IconCheck size={16} className="text-white" /> {t("shop.equipped")}
                      </div>
                    ) : (
                      <button type="button" onClick={() => { sfx.click(); updateSave({ weapon: wDef.id }); setMsg(t("shop.equipped")); }} className="cta-green w-full rounded-[11px] py-2 font-display text-base tracking-wide text-white" style={{ touchAction: "manipulation" }}>
                        {t("shop.equip")}
                      </button>
                    )
                  ) : (
                    <div className="flex items-stretch gap-1.5">
                      <Btn variant={save.coins >= wDef.price ? "orange" : "gray"} className="flex flex-1 items-center justify-center gap-1.5 py-1.5 text-base" onClick={buyWeapon} silent>
                        <IconBag size={17} /> {t("shop.unlock")} <Coin size={17} /> {wDef.price.toLocaleString()}
                      </Btn>
                      {!!wDef.gem && (
                        <button type="button" onClick={buyWeaponGems}
                          className="flex shrink-0 items-center justify-center gap-1 rounded-[11px] px-2.5 font-display text-sm text-white"
                          style={{ touchAction: "manipulation", background: save.gems >= wDef.gem ? "linear-gradient(180deg,#8b5cf6,#6d28d9)" : "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.18)" }}>
                          <Gem size={16} /> <span dir="ltr">{wDef.gem.toLocaleString()}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div className="mt-1 h-6 text-[11px] font-bold leading-tight text-[#fde68a]">{msg}</div>
              </div>
            </>
          )}
          {!armory && (
            <>
              <CharacterPreview
                key={skin.id + (skin.stamp ?? "")+evolution+"_"+save.cos.hat+save.cos.mask+save.cos.pack}
                hero weapon={skin.gun||save.weapon} platform={false}
                skin={skin}
                cos={save.cos}
                accent={skin.theme?.[0] ?? RARITY_COLOR[skin.rarity]}
                className="relative min-h-0 flex-1"
                dance={dancePreview}
              />
              <div className="relative px-2 pb-2 text-center">
                <div className="mx-auto mb-1.5 h-[1px] w-[70%]" style={{ background: `linear-gradient(90deg, transparent, ${RARITY_COLOR[skin.rarity]}cc, transparent)` }} />
                <div className="flex items-center justify-center gap-1.5">
                  <span className="font-display text-outline text-lg leading-tight">{faName ? skin.fa ?? skin.name : skin.name}</span>
                  <RarityTag rarity={skin.rarity} />
                  {owned&&skin.rarity==="Mythic"&&<button className="as-evolve" disabled={evolution>=EVOLVE_MAX} onClick={()=>{
                    if(!save.gems||save.gems<evoCost){setMsg(faName?"الماس کافی نیست":"Not enough gems");sfx.error();return}
                    if(evolveCharacter(sel)){sfx.armor();setMsg(faName?`ارتقا به سطح ${evolution+1}`:`Upgraded to Lv.${evolution+1}`)}
                  }}>{evolution>=EVOLVE_MAX?`Lv.${EVOLVE_MAX} ★`:`Lv.${evolution} ↑ ${evoCost} ◆`}</button>}
                  {skin.flag && <img src={flagURL(skin.flag)} alt="" className="h-3 w-5 rounded-[2px] ring-1 ring-white/40" />}
                </div>
                {/* worn gear: hat / mask / backpack over the operator */}
                <div className="mt-1 flex flex-col gap-[3px]">
                  {([
                    { k: "hat" as const, label: faName ? "کلاه" : "HAT", list: HATS, cur: save.cos.hat },
                    { k: "mask" as const, label: faName ? "ماسک" : "MASK", list: MASKS, cur: save.cos.mask },
                    { k: "pack" as const, label: faName ? "کوله" : "PACK", list: PACKS, cur: save.cos.pack },
                  ]).map((row) => (
                    <div key={row.k} className="flex items-center gap-1">
                      <span className="w-[28px] shrink-0 text-[8px] font-black tracking-wider text-white/40">{row.label}</span>
                      <div className="flex flex-1 gap-[3px] overflow-x-auto pb-[1px]" style={{ scrollbarWidth: "none" }}>
                        {row.list.map((o) => {
                          const on = row.cur === o.id;
                          return (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => { sfx.click(); updateSave({ cos: { ...save.cos, [row.k]: o.id } as Cosmetics }); }}
                              className="shrink-0 rounded-[6px] px-1.5 py-[3px] text-[8px] font-black leading-none"
                              style={{
                                touchAction: "manipulation",
                                background: on ? "linear-gradient(180deg,#22d3ee,#0891b2)" : "rgba(255,255,255,.08)",
                                color: on ? "#04202a" : "rgba(255,255,255,.6)",
                                border: on ? "1px solid #67e8f9" : "1px solid rgba(255,255,255,.12)",
                              }}
                            >
                              {faName ? o.fa : o.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                {(skin.faTag || skin.ability) && (
                  <div className="mt-0.5 text-[10px] font-bold leading-tight text-white/55">
                    {faName ? skin.faTag : skin.ability === "slide" ? "Longer slide" : skin.ability === "steady" ? "Steadier aim" : ""}
                  </div>
                )}
                <div className="mt-2">
                  {owned ? (
                    equipped ? (
                      <div className="cta-green flex items-center justify-center gap-1.5 rounded-[11px] py-2 text-base font-extrabold text-white">
                        <IconCheck size={16} className="text-white" /> {t("shop.equipped")}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => { updateSave({ skin: skin.id }); setMsg(`${skin.name} · ${t("shop.equipped")}`); }}
                        className="cta-green w-full rounded-[11px] py-2 font-display text-lg tracking-wide text-white"
                        style={{ touchAction: "manipulation" }}
                      >
                        {t("shop.equip")}
                      </button>
                    )
                  ) : (
                    <div className="flex items-stretch gap-1.5">
                      <Btn variant={save.coins >= skin.price ? "orange" : "gray"} className="flex flex-1 items-center justify-center gap-1.5 py-1.5 text-lg" onClick={buy} silent>
                        <IconBag size={18} /> {t("shop.unlock")} <Coin size={18} /> {skin.price.toLocaleString()}
                      </Btn>
                      {!!skin.gem && (
                        <button type="button" onClick={buyGems}
                          className="flex shrink-0 items-center justify-center gap-1 rounded-[11px] px-2.5 font-display text-base text-white"
                          style={{ touchAction: "manipulation", background: save.gems >= skin.gem ? "linear-gradient(180deg,#8b5cf6,#6d28d9)" : "rgba(255,255,255,.12)", border: "1px solid rgba(255,255,255,.18)" }}>
                          <Gem size={17} /> <span dir="ltr">{skin.gem.toLocaleString()}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
                <div role="status" className="rv-feedback">{msg}</div>
              </div>
            </>
          )}
        </div>
        <div className="scroll-y min-w-0 flex-1 pr-1">
          {mode === "shop" && (
            <div className="mb-2 grid grid-cols-2 gap-2">
              <div className="pn pn-edge relative flex items-center gap-1.5 rounded-[11px] px-2 py-1.5" style={{ borderColor: "rgba(167,139,250,.55)" }}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px]" style={{ background: "linear-gradient(180deg,#a855f7,#6d28d9)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 0 12px rgba(168,85,247,.6)" }}>
                  <Icon name="ticket" size={15} color="#f3e8ff" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[10px] font-black text-white">{t("shop.pass")}</span>
                  <span className="block truncate text-[8px] font-bold text-[#c4b5fd]">{passOn ? t("shop.passOwned", { n: passDaysLeft() }) : t("shop.passHint", { n: PASS_PRICE_GEMS })}</span>
                </span>
                <button
                  type="button"
                  disabled={passOn}
                  onClick={() => {
                    if (buyPass()) { sfx.buy(); setMsg(t("shop.passOwned", { n: 30 })); }
                    else { sfx.error(); setMsg(t("shop.needGems")); }
                  }}
                  className={`pill ${passOn ? "pill-green" : "pill-violet"} shrink-0 px-2 py-[3px] text-[10px]`}
                  style={{ touchAction: "manipulation", opacity: passOn ? 0.75 : 1 }}
                >
                  {passOn ? <Icon name="check" size={11} stroke={3} /> : PASS_PRICE_GEMS}
                </button>
              </div>
              <div className="pn pn-edge relative flex items-center gap-1.5 rounded-[11px] px-2 py-1.5" style={{ borderColor: "rgba(251,191,36,.5)" }}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px]" style={{ background: "linear-gradient(180deg,#ffd34d,#d97706)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 0 12px rgba(251,191,36,.55)" }}>
                  <Icon name="coin" size={15} color="#5b3300" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[10px] font-black text-white">{t("shop.gemsHint")}</span>
                  <span className="flex items-center gap-1 truncate text-[8px] font-bold text-[#ffe9b0]"><Gem size={8} /> 10 · 5,000 <Coin size={8} /></span>
                </span>
                <button
                  type="button"
                  disabled={save.gems < 10}
                  onClick={() => {
                    if (spendGems(10)) { addCoins(5000); sfx.buy(); setMsg(t("shop.exchanged")); }
                    else { sfx.error(); setMsg(t("shop.needGems")); }
                  }}
                  className="pill pill-gold shrink-0 px-2 py-[3px] text-[10px]"
                  style={{ touchAction: "manipulation", opacity: save.gems < 10 ? 0.7 : 1 }}
                >
                  <Gem size={10} />
                </button>
              </div>
            </div>
          )}
          {mode === "shop" && (
            <div className="rv-tabs mb-2 flex gap-1.5">
              {(["skins", "weapons"] as const).map((k) => (
                <button
                  key={k}
                  aria-pressed={tab===k}
                  data-tab={k}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setTab(k);
                    setMsg("");
                  }}
                  className={`card-lift flex flex-1 items-center justify-center gap-1 rounded-[10px] border px-2 py-[5px] text-[11px] font-black ${tab === k ? "pill-on border-transparent" : "border-white/15"}`}
                  style={{
                    touchAction: "manipulation",
                    background: tab === k ? undefined : "linear-gradient(180deg,rgba(32,44,80,.85),rgba(9,14,30,.9))",
                    color: tab === k ? "#40230a" : "rgba(255,255,255,.66)",
                  }}
                >
                  <Icon name={k === "skins" ? "shirt" : "rifle"} size={13} color={tab === k ? "#40230a" : "rgba(255,255,255,.6)"} />
                  {k === "skins" ? (faName ? "اسکین‌ها" : "skins") : faName ? "اسلحه‌ها" : "weapons"}
                </button>
              ))}
            </div>
          )}
          {mode === "characters" && (
            <div className="rv-tabs mb-2 flex gap-1.5">
              {(["skins", "dances"] as const).map((k) => (
                <button
                  key={k}
                  aria-pressed={tab===k}
                  data-tab={k}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setTab(k);
                  }}
                  className={`card-lift flex-1 rounded-[10px] border px-2 py-[5px] text-[11px] font-black ${tab === k ? "pill-on border-transparent" : "border-white/15"}`}
                  style={{
                    touchAction: "manipulation",
                    background: tab === k ? undefined : "linear-gradient(180deg,rgba(32,44,80,.85),rgba(9,14,30,.9))",
                    color: tab === k ? "#40230a" : "rgba(255,255,255,.62)",
                  }}
                >
                  <span className="flex items-center justify-center gap-1">
                    <Icon name={k === "skins" ? "user" : "dance"} size={12} color={tab === k ? "#40230a" : "rgba(255,255,255,.6)"} />
                    {k === "skins" ? t("nav.characters") : lang === "fa" ? "رقص‌ها" : "dances"}
                  </span>
                </button>
              ))}
            </div>
          )}
          {tab === "skins" && (
            <div className="rv-studio-row">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setSel(CUSTOM_ID);
                setMsg("");
              }}
              className="pn pn-edge glass-press mb-2 flex w-full items-center gap-2 rounded-[11px] px-2 py-1.5 text-start"
              style={{ borderColor: "rgba(56,189,248,.55)", touchAction: "manipulation" }}
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: "linear-gradient(180deg,#38bdf8,#0369a1)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 0 12px rgba(56,189,248,.55)" }}>
                <Icon name="shirt" size={15} color="#e0f2fe" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-black text-white">{faName ? "استودیو ساخت اسکین" : "Skin studio"}</span>
                <span className="block truncate text-[9px] font-bold text-[#a5f3fc]">{studioOwned() ? (faName ? "رنگ‌ها و عکس خودت" : "your colours and your photo") : (faName ? `ساخت با ${STUDIO_GEMS} الماس` : `${STUDIO_GEMS} diamonds`)}</span>
              </span>
              <Icon name="chevron" size={13} color="#a5f3fc" stroke={2.6} />
            </button>
            {sel!==CUSTOM_ID&&<button type="button" className="rv-owned" aria-pressed={mySkins}
              onClick={()=>{sfx.click();setMySkins(v=>!v);}}>
                <span>{mySkins&&<Check/>}</span>{faName?"فقط خریداری‌شده":"Owned only"}
            </button>}
            </div>
          )}
          {armory ? (
            <>
              <div className="mb-1.5 flex items-center gap-2">
                <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#ffd34d,#c97a00)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(255,186,60,.45)" }}>
                  <Icon name="rifle" size={11} color="#5b3300" />
                </span>
                <span className="shrink-0 text-[11px] font-black tracking-wide text-[#ffe9a8]">{faName ? "زرادخانه" : "armory"}</span>
                <span className="section-rule flex-1" />
                <button type="button" className="rv-owned" aria-pressed={myGuns} onClick={()=>{sfx.click();setMyGuns(v=>!v);}}>
                  <span>{myGuns&&<Check/>}</span>{faName ? "فقط خریداری‌شده" : "Owned only"}
                </button>
              </div>
              <TierFilter value={tier} onSelect={filter}/>
              <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3">
                {WEAPONS.filter(w=>!isMelee(w.id)&&(!myGuns||save.weapons.includes(w.id))&&tierHit(w.rarity,save.weapons.includes(w.id),tier)).map((w) => (
                  <WeaponCard
                    key={w.id}
                    w={w}
                    fa={faName}
                    selected={w.id === wDef.id}
                    owned={save.weapons.includes(w.id)}
                    equipped={save.weapon === w.id}
                    level={weaponLevel(w.id)}
                    onClick={() => {
                      sfx.click();
                      setWSel(w.id);
                      setMsg("");
                    }}
                  />
                ))}
              </div>
            </>
          ) : tab === "skins" && sel === CUSTOM_ID ? (
            <StudioPanel lang={lang} onBack={() => { setSel(save.skin === CUSTOM_ID ? "rookie" : save.skin); setMsg(""); }} />
          ) : mode === "characters" && tab === "dances" ? (
            <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3">
              {DANCES.map((d) => {
                const owned = save.dances.includes(d.id);
                const worn = save.dance === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => buyDance(d.id)}
                    aria-pressed={worn} data-emote={d.id} className="rv-item rv-emote relative flex flex-col overflow-hidden text-center"
                    style={{
                      touchAction: "manipulation",
                      border: `1.5px solid ${worn ? d.color : `${d.color}66`}`,
                      background: "linear-gradient(180deg,#0c132a,#070b16 72%)",
                      boxShadow: worn ? `0 0 0 1px ${d.color}, 0 0 20px ${d.color}77, 0 12px 24px rgba(2,6,20,.65)` : "0 8px 18px rgba(2,6,20,.5)",
                    }}
                  >
                    <span className="relative grid w-full place-items-center" style={{ height: "clamp(50px,13vh,78px)", background: `radial-gradient(circle at 50% 46%, ${d.color}44 0%, rgba(8,12,26,.9) 68%)` }}>
                      <span className="grid h-8 w-8 place-items-center rounded-full" style={{ background: `${d.color}26`, border: `1.5px solid ${d.color}aa`, boxShadow: `0 0 14px ${d.color}66` }}>
                        <Icon name="dance" size={17} color={d.color} />
                      </span>
                    </span>
                    <span className="plaque flex flex-col items-center gap-[2px] px-1 pb-1 pt-[3px]">
                      <span className="font-display w-full truncate text-[12px]">{lang === "fa" ? d.fa : d.name}</span>
                      <span className="w-full truncate text-[8px] font-bold text-white/50">{lang === "fa" ? d.taglineFa : d.tagline}</span>
                      {worn ? (
                        <span className="pill pill-green mt-[2px] px-1.5 py-[1px] text-[9px]">{t("shop.equipped")}</span>
                      ) : owned ? (
                        <span className="pill pill-violet mt-[2px] px-1.5 py-[1px] text-[9px]">{t("shop.equip")}</span>
                      ) : (
                        <span className="pill pill-gold mt-[2px] px-1.5 py-[1px] text-[10px]"><Coin size={9} /><span dir="ltr">{d.price.toLocaleString()}</span></span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
          <TierFilter value={tier} onSelect={filter}/>
          <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3 lg:grid-cols-4">
            {[...featured,...list].filter(s=>(!mySkins||save.unlocked.includes(s.id))&&tierHit(s.rarity,save.unlocked.includes(s.id),tier)).map((s) => (
              <SkinCard
                key={s.id}
                s={s}
                selected={s.id === sel}
                owned={save.unlocked.includes(s.id)}
                equipped={save.skin === s.id}
                onClick={() => { setSel(s.id); setMsg(""); }}
              />
            ))}
          </div>
          {mySkins&&tier&&!SKINS.some(s=>tierHit(s.rarity,save.unlocked.includes(s.id),tier)&&save.unlocked.includes(s.id))&&<p className="s-empty">{faName?"هنوز اسکینی از این دسته نداری.":"No owned operators in this filter."}</p>}
          {tier===OWNED&&!SKINS.some(s=>save.unlocked.includes(s.id))&&<p className="s-empty">{faName?"هنوز اسکینی نخریده‌ای.":"You do not own an operator yet."}</p>}
            </>
          )}
        </div>
      </div>
    </ScreenFrame>
  );
}

/* ------------------------------------------------------------------ */
/* main menu                                                           */
/* ------------------------------------------------------------------ */
function NameModal({ onDone }: { onDone: () => void }) {
  const save = useSave();
  const [v,setV] = useState(save.name);
  const [lang,setLang] = useState<Lang>(save.langSet?save.lang:"fa");
  const fa = lang==="fa";
  const ok = v.length>=3;
  return <div className="rv-welcome anim-fade" dir="ltr">
    <div className="rv-accent-art"><RavenMark/></div>
    <form dir={fa?"rtl":"ltr"} onSubmit={e=>{
      e.preventDefault();
      if(!ok)return;
      sfx.resume();sfx.click();
      updateSave({ name:v, nameSet:true, lang, langSet:true });
      onDone();
    }}>
      <div className="rv-locale" dir="ltr">
        <Languages/>
        <button type="button" aria-pressed={!fa} onClick={()=>setLang("en")}>English</button>
        <button type="button" aria-pressed={fa} onClick={()=>setLang("fa")}>فارسی</button>
      </div>
      <div>
        <h1>{fa?"به ریون خوش اومدی":"Welcome to Raven"}</h1>
        <label htmlFor="callsign">{fa?"نام بازیکن":"Player name"}</label>
        <div className="rv-input" dir="ltr"><UserRound/><input id="callsign" value={v} spellCheck={false} autoComplete="off" maxLength={16} onFocus={e=>e.currentTarget.select()} onChange={e=>setV(sanitizeName(e.target.value))}/><small>{v.length}/16</small></div>
        <p className={ok?"":"rv-error"}>{fa?"۳ تا ۱۶ کاراکتر با حروف انگلیسی، عدد یا زیرخط":"3–16 characters using letters A–Z, numbers or _"}</p>
      </div>
      <Launch submit disabled={!ok} label={fa?"ورود به لابی":"Enter lobby"}/>
    </form>
  </div>
}

export function MainMenu({ go, covered = false }: { go: (s: Screen) => void; covered?: boolean }) {
  const lang = useLang();
  const save = useSave();
  const myCreator = useIsCreator(save.name);
  const [askName, setAskName] = useState(!save.nameSet);
  const fa=lang==="fa";
  const night=nightState(save);
  const rank=division(night.rating,fa);
  useEffect(()=>{syncDay()},[]);
  const lv = levelInfo(save.xp);
  const skin = getSkin(save.skin);
  const achReady = achList().some((a) => a.done && !a.claimed);
  const missions = missionList();
  const active = getMode(save.mode) ?? getMode("ffa")!;
  const [groove, setGroove] = useState(false);
  /* one ask for the Myket rating, after a few matches: the shell routes it straight to the
     review form, the browser opens the store page in a tab */
  const [rateDone, setRateDone] = useState(false);
  const [rateSeen, setRateSeen] = useState(false);
  const rateAsk = !rateDone && !covered && !askName && (forced() || (inShell() && shouldAsk(save.stats.matches, save.storm)));
  /* sticky: the thank-you note stays up after the tap even though the save already marked it */
  useEffect(() => { if (rateAsk) setRateSeen(true); }, [rateAsk]);
  const chosenMap = save.mode==="br"&&!save.storm.classicBR?(fa?"جزیره بزرگ ایزولیتد":"Isolated Island"):isRandomMap(save.map) ? (fa?"تصادفی":"Random") : locMap(lang,getMap(save.map)).name;
  const dir = fa ? "rtl" : "ltr";
  const nav = (s:Screen) => {sfx.click();go(s);};
  const alert = achReady || missions.some(m=>m.done&&!m.claimed);
  const door = useDevDoor();
  const gc = useGlobalChat();
  const offline = useOffline();

  const tabs = [
    ["menu", fa?"لابی":"Lobby", House],
    ["characters", fa?"شخصیت‌ها":"Operators", UserRound],
    ["weapons", fa?"اسلحه‌خانه":"Armory", Crosshair],
    ["shop", fa?"فروشگاه":"Store", ShoppingBag],
  ] as const;
  const [bay,setBay]=useState("");
  const [links,setLinks]=useState(false);
  /* the floating "join the channel" card: every 20 hours at most, never once
     the player says «دیگه نشونم نده», and never after both links are claimed */
  const [nudge,setNudge]=useState(false);
  useEffect(()=>{
    const st=getSave().storm;
    if(st.joinNudgeOff) return;
    if(GAME_LINKS.every(([,,url])=>st.channels?.[url])) return;
    if(Date.now()-(st.joinNudge||0)<NUDGE_GAP) return;
    const id=setTimeout(()=>{
      const now=getSave().storm;
      if(now.joinNudgeOff) return;
      updateSave({storm:{...now,joinNudge:Date.now()}});
      setNudge(true);
    },11000);
    return ()=>clearTimeout(id);
  },[]);
  const [hq,showHQ]=useState(false);
  const hideScene = covered || askName||hq||links;
  return (
    <div className="rv-home absolute inset-0" aria-hidden={covered} inert={covered} data-covered={covered || undefined}>
      <div dir="ltr" className="rv-lobby" inert={askName||hq||!!bay||links} data-scene={save.storm.lobby||0}>
        <div className="rv-scene" style={save.storm.lobby?{backgroundImage:"linear-gradient(180deg,#051021ab,transparent 45%,#071427aa 86%,#020810ed),url("+(save.storm.lobby===1?posters.gulfdock:posters.station)+")"}:undefined} />
        {!hideScene&&!REDUCED_MOTION&&<NightWeather light={LOW_END||save.settings.quality==="low"}/>}
        <header className="rv-bar">
          <div className="rv-brand rv-door" onClick={door.tap} onContextMenu={e=>e.preventDefault()}
            title={fa?"ده بار روی نشان بزن: پنل توسعه‌دهنده":"tap the logotype ten times: developer panel"}>
            <RavenMark/><b>CASPIAN <span>XL</span></b>
          </div>
          <nav aria-label={fa?"منوی اصلی":"Main menu"}>
            {tabs.map(([s,label,Glyph])=> <button key={s} data-nav={s} aria-current={s==="menu"?"page":undefined}
              onClick={()=>s==="menu"?setGroove(false):nav(s)}><Glyph/><span>{label}</span></button>)}
            <button data-nav="links" aria-pressed={links} onClick={()=>{sfx.click();setLinks(true);}}><Radio/><span>{fa?"کانال‌ها":"Channels"}</span></button>
          </nav>
          <div className="rv-funds">
            <button title={fa?"ری‌کوین‌ها":"RayCoins"} onClick={()=>nav("shop")}><Coin/><b>{save.coins.toLocaleString("en-US")}</b><Plus/></button>
            <div>
              <Gem/><b>{save.gems.toLocaleString("en-US")}</b>
              <button title={fa?"فروشگاه":"Store"} onPointerDown={e=>e.stopPropagation()} onClick={()=>nav("shop")}><Plus/></button>
            </div>
          </div>
          {offline && (
            <span className="rv-offline" title={fa ? "اینترنت قطع است؛ بازی آفلاین ادامه دارد" : "No connection — playing offline"}>
              <i />{fa ? "آفلاین" : "OFFLINE"}
            </span>
          )}
          <MusicToggle/>
          <button data-nav="settings" className="rv-icon" title={fa?"تنظیمات":"Settings"} onClick={()=>nav("settings")}><Settings/></button>
        </header>
        <div className="rv-hero">
          <div className="rv-shadow"/>
          {!askName && <CharacterPreview key={"hero"+save.storm.accessory+"_"+save.storm.lobby} hero skin={skin} paused={hideScene||!!bay} weapon={skin.gun||save.weapon} platform={false}
            dance={groove ? save.dance : null} accent="#ff7629" className="absolute inset-0 rv-rig"/>}
        </div>
        <button data-nav="account" className="rv-profile" data-frame={save.storm.frame||0} onClick={()=>nav("account")} title={fa?"حساب کاربری":"Account"}>
          <Avatar skinId={skin.id} size={64} />
          <span>
            <strong>{save.name}{myCreator&&<CreatorBadge compact/>}</strong>
            <span><b>{rank.name} · LV {lv.level}</b><small>{Math.round(lv.cur)} / {Math.round(lv.need)} XP</small></span>
            <i><i style={{width:Math.min(100,100*lv.cur/lv.need)+"%"}}/></i>
          </span>
          <ChevronRight/>
        </button>
        <aside className="rv-events">
          <button data-nav="pass" className="rv-promo nf-pass" onClick={()=>nav("pass")}>
            <img src={art.ember} alt=""/><span className="rv-counter"><Medal/>{night.tiers.length} / 100</span>
            <strong>{fa?"بتل‌پس کاسپین":"Caspian pass"}</strong><ChevronRight/>
          </button>
          <button className="rv-promo" data-nav="missions" onClick={()=>nav("missions")}>
            <img src={art.contract} alt="" draggable={false}/><span className="rv-counter"><Target/>{missions.filter(m=>m.done).length} / {missions.length}</span>
            <strong dir={dir}>{fa?"مأموریت‌های روزانه":"Daily missions"}</strong><ChevronRight/>{alert&&<i className="rv-ping"/>}
          </button>
          <button className="rv-promo rv-gifts" data-nav="wheel" onClick={()=>nav("wheel")}>
            <img src={art.cache} alt="" draggable={false}/>
            <span className="rv-counter"><Gift/>{wheelReady()?(fa?"آماده":"Ready"):(fa?"روزانه":"Daily")}</span>
            <strong dir={dir}>{fa?"گردونه شانس":"Lucky spin"}</strong><ChevronRight/>
          </button>
        </aside>
        <aside className="rv-match">
          <button data-nav="storm" className="s-command" onClick={()=>showHQ(true)}><Settings/>{fa?"ستاد فرماندهی":"Headquarters"}<small>05</small><ChevronRight/></button>
          <button data-nav="blades" onClick={()=>setBay("blades")} className="nf-royale as-bay"><img alt="" src={posters.melee}/><span><small>MELEE</small><b>{fa?"سلاح سرد":"Cold steel"}</b></span><ChevronRight/></button>
          <button data-nav="social" onClick={()=>{gc.clear();nav("social");}} className="nf-royale as-bay"><img alt="" src={posters.exfil}/><span><small>RANKED</small><b>{fa?"رتبه‌بندی و دوستان":"Ranking & friends"}</b></span>{gc.unread>0&&<i className="rv-count">{gc.unread}</i>}<ChevronRight/></button>
          <div className="rv-sortie">
            <button className="rv-intel" data-nav="play" onClick={()=>nav("play")} title={fa?"تنظیم مسابقه":"Match setup"}>
              <img src={locationArt(save.map)} alt="" draggable={false}/>
              <span><b dir={dir}>{fa?active.fa:active.name}</b><small><MapPin/><bdi>{chosenMap}</bdi><Clock3/><bdi>{(save.mode==="br"&&!save.storm.classicBR?DURATION:isRoyale(save.mode)?240:save.duration)/60}{fa?" دقیقه":" min"}</bdi></small></span>
              <span className="rv-edit"><SlidersHorizontal/></span>
            </button>
            <Launch label={fa?"شروع بازی":"Play"} action={()=>nav("play")}/>
          </div>
          <button data-nav="online" onClick={()=>nav("online")} className="rv-multi">
            <img src={art.squad} alt="" draggable={false}/><UsersRound/><strong dir={dir}>{fa?"آنلاین":"Online"}</strong><ChevronRight/>
          </button>
        </aside>
        <footer className="rv-dock" dir="ltr">
          <div className="rv-social">
            <button data-nav="crate" onClick={()=>nav("crate")}><PackageOpen/>{fa?"صندوق":"Crates"}{!!night.crates&&<b>{night.crates}</b>}</button>
            <button data-nav="gift" onClick={()=>nav("gift")}><Gift/>{fa?"کد هدیه":"Gift code"}</button>
            <button data-nav="board" onClick={()=>nav("board")}><Trophy/>{fa?"رتبه‌بندی":"Ranking"}</button>
            <button data-nav="profile" onClick={()=>nav("profile")}><ChartNoAxesColumn/>{fa?"آمار":"Stats"}</button>
          </div>
          <div className="rv-identity">
            <button className="rv-icon" aria-pressed={groove} title={fa?"اجرای حرکت":"Play emote"} onClick={()=>{sfx.click(); setGroove(v=>!v);}}><Music2/></button>
            <button dir={dir} className="rv-callsign" onClick={()=>nav("characters")}><Rotate3D/><span>{fa?skin.fa??skin.name:skin.name}</span><ChevronRight/></button>
          </div>
        </footer>
      </div>

      {bay&&<AfterHub start={bay} close={()=>setBay("")}/>}
      {links&&<GameChannels onClose={()=>setLinks(false)}/>}
      {nudge&&!covered&&!askName&&!links&&!hq&&!bay&&(
        <JoinNudge
          onJoin={()=>{setNudge(false);setLinks(true);}}
          onClose={(never)=>{ if(never){const st=getSave().storm;updateSave({storm:{...st,joinNudgeOff:Date.now()}});} setNudge(false); }}
        />
      )}
      <DevDoor {...door} />
      {hq&&<StormHQ close={()=>showHQ(false)}/>}
      {askName && <NameModal onDone={() => setAskName(false)} />}
      {rateSeen && !rateDone && <RatePrompt onClose={() => { setRateDone(true); setRateSeen(false); }} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* profile & records                                                   */
/* ------------------------------------------------------------------ */
export function ProfileScreen({ back }: { back: () => void }) {
  const t = useT();
  const lang = useLang();
  const fa = lang === "fa";
  const save = useSave();
  const myCreator = useIsCreator(save.name);
  const lv = levelInfo(save.xp);
  const st = save.stats;
  const skin = getSkin(save.skin);
  const gear = getWeapon(save.weapon);
  const night = nightState(save);
  const rank = division(night.rating, fa);
  const achs = achList();
  const doneAch = achs.filter((a) => a.done).length;
  const myGuns = WEAPONS.filter((w) => save.weapons.includes(w.id));
  const mySkins = SKINS.filter((s) => save.unlocked.includes(s.id));
  const mythicSkins = mySkins.filter((s) => s.rarity === "Mythic");
  const [tab, setTab] = useState<"main" | "kit" | "public">("main");
  const kd = st.deaths ? st.kills / st.deaths : st.kills;
  const rate = st.matches ? Math.round((st.wins / st.matches) * 100) : 0;
  const cards: [string, string | number, string][] = [
    [t("menu.matches"), st.matches, "play"],
    [t("menu.wins"), st.wins, "trophy"],
    [t("prof.rate"), `${rate}%`, "chart"],
    [t("menu.kills"), st.kills, "target"],
    [t("menu.kd"), kd.toFixed(2), "scale"],
    [t("menu.best"), st.bestStreak, "flame"],
    [t("prof.heads"), st.headshots, "scope"],
    [t("prof.deaths"), st.deaths, "skull"],
  ];
  const tabs: ["main" | "kit" | "public", string][] = [
    ["main", fa ? "نمای کلی" : "Overview"],
    ["kit", fa ? "تجهیزات و دستاورد" : "Loadout & awards"],
    ["public", fa ? "نمای عمومی" : "Public card"],
  ];

  /* the read-only card the rest of the island sees */
  const publicCard = (
    <Panel className="relative overflow-hidden" style={{ borderColor: "rgba(34,211,238,.42)" }}>
      <div className="pointer-events-none absolute inset-0 opacity-30" style={{ background: `radial-gradient(120% 90% at 82% 0%, ${RARITY_COLOR[skin.rarity]}66, transparent 62%)` }} />
      <div className="relative flex items-center gap-2 p-2">
        <Avatar skinId={skin.id} size={58} ring={RARITY_COLOR[skin.rarity]} className="rounded-[12px]" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-outline truncate text-[15px]">{save.name}</span>
            {myCreator && <CreatorBadge />}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            <span className="pill pill-gold px-1.5 py-[1px] text-[10px]">{fa ? "سطح" : "Lv"} {lv.level}</span>
            <span className="pill px-1.5 py-[1px] text-[10px]" style={{ color: "#a5f3fc", borderColor: "rgba(34,211,238,.5)" }}>{rank.name}</span>
            <span className="pill px-1.5 py-[1px] text-[10px]" style={{ color: RARITY_COLOR[skin.rarity], borderColor: `${RARITY_COLOR[skin.rarity]}88` }}>{fa ? skin.fa ?? skin.name : skin.name}</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] font-bold text-white/60">
            <Icon name={gear.icon === "knife" ? "knife" : "sniper"} size={11} color={gear.accent} />
            <span className="truncate">{fa && gear.fa ? gear.fa : gear.name}</span>
            <span className="text-white/30">•</span>
            <span dir="ltr">Lv {weaponLevel(gear.id)}</span>
          </div>
        </div>
      </div>
      <div className="relative grid grid-cols-4 gap-1 px-2 pb-2">
        {[
          [fa ? "برد" : "Wins", st.wins],
          [fa ? "کشته" : "Kills", st.kills],
          [fa ? "K/D" : "K/D", kd.toFixed(2)],
          [fa ? "دستاورد" : "Awards", `${doneAch}/${achs.length}`],
        ].map(([l, v]) => (
          <div key={String(l)} className="rounded-[9px] border border-white/10 bg-black/30 px-1 py-1 text-center">
            <div className="font-display text-[13px] leading-none text-white" dir="ltr">{String(v)}</div>
            <div className="mt-[2px] text-[9px] font-bold text-white/45">{l}</div>
          </div>
        ))}
      </div>
      <div className="relative border-t border-white/10 px-2 py-1 text-center text-[9.5px] font-bold leading-tight text-white/45">
        {fa ? "این کارت را بقیهٔ بازیکن‌ها می‌بینند؛ پروفایل کامل فقط برای خودت است." : "This card is what other players see. The full profile stays with you."}
      </div>
    </Panel>
  );

  return (
    <ScreenFrame title={t("prof.title")} onBack={back}>
      <div className="scroll-y flex h-full flex-col gap-2 pe-0.5">
        {/* hero banner */}
        <Panel className="shrink-0">
          <div className="relative">
            <img src={art.contract} alt="" draggable={false} className="h-[clamp(58px,16vh,104px)] w-full object-cover" style={{ objectPosition: "50% 38%" }} />
            <span className="absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(6,10,22,.15) 0%, rgba(8,13,28,.75) 62%, rgba(7,11,22,.95) 100%)" }} />
            <div className="absolute inset-0 flex items-center gap-2 px-2.5">
              <div className="min-w-0 flex-1 text-end">
                <div className="flex items-center justify-end gap-1.5">
                  <span className="font-display text-outline truncate text-[clamp(14px,4.4vh,23px)]">{save.name}</span>
                  {myCreator && <CreatorBadge />}
                </div>
                <div className="mt-1 flex items-center justify-end gap-1.5">
                  <span className="text-[9px] font-bold text-white/55" dir="ltr">{Math.round(lv.cur)}/{Math.round(lv.need)}</span>
                  <span className="w-[42%] max-w-[190px]"><Meter value={lv.cur / lv.need} color="#22d3ee" height={8} /></span>
                  <span className="pill pill-gold px-1.5 py-[1px] text-[10px]">{t("menu.level")} {lv.level}</span>
                </div>
                <div className="mt-1 text-[10px] font-bold text-white/55">
                  {lang === "fa" ? skin.fa ?? skin.name : skin.name} · {skin.rarity}
                </div>
              </div>
              <Avatar skinId={skin.id} size={52} ring={RARITY_COLOR[skin.rarity]} className="rounded-[10px]" />
            </div>
          </div>
        </Panel>

        <div className="flex shrink-0 items-center gap-1">
          {tabs.map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setTab(v)}
              aria-pressed={tab === v}
              className={`flex-1 rounded-[9px] px-1 py-[4px] text-[10px] font-black ${tab === v ? "pill-green" : "pill"}`}
              style={{ touchAction: "manipulation", color: tab === v ? undefined : "rgba(255,255,255,.6)" }}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "main" && (
          <>
        <div className="grid grid-cols-4 gap-1.5">
          {cards.map(([label, value, icon], i) => (
            <StatTile
              key={label}
              icon={icon}
              color={["#22d3ee", "#38bdf8", "#a78bfa", "#fbbf24"][i % 4]}
              value={value}
              label={label}
            />
          ))}
        </div>

        <div className="mt-0.5 flex items-center gap-2">
          <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#c4b5fd,#7c3aed)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 0 10px rgba(139,92,246,.5)" }}>
            <Icon name="medal" size={11} color="#f5f3ff" />
          </span>
          <span className="shrink-0 text-[11px] font-black tracking-wide text-[#ddd6fe]">{t("prof.records")}</span>
          <span className="section-rule flex-1" />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {MODES.map((m) => {
            const rec = save.records?.[m.id];
            const lower = m.id === "speed";
            const on = rec !== undefined;
            return (
              <div
                key={m.id}
                className="pn relative flex items-center gap-1.5 overflow-hidden rounded-[10px] px-2 py-1"
                style={{
                  borderColor: on ? `${m.color}88` : "rgba(126,164,255,.18)",
                  background: on ? `linear-gradient(90deg, ${m.color}22, rgba(8,13,28,.94) 70%)` : undefined,
                }}
              >
                <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: `${m.color}2e`, border: `1px solid ${m.color}88` }}>
                  <Icon name={m.icon} size={10} color={m.color} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[10px] font-extrabold text-white/80">{lang === "fa" ? m.fa : m.name}</span>
                <span className="font-display shrink-0 text-[13px]" style={{ color: on ? m.color : "rgba(255,255,255,0.3)" }}>
                  {rec === undefined ? "—" : m.id === "speed" ? `${rec}s` : isRoyale(m.id) ? (rec ? <Icon name="crown" size={13} fill color={m.color} /> : "—") : rec}
                </span>
                {lower && <span className="text-[8px] font-black text-white/35">s</span>}
              </div>
            );
          })}
        </div>
        <div className="pb-1 text-center text-[10px] font-bold text-white/35">{t("prof.hint")}</div>
          </>
        )}

        {tab === "kit" && (
          <>
            <Panel className="shrink-0 px-2 py-1.5">
              <div className="flex items-center gap-1.5">
                <span className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-[6px]" style={{ background: "linear-gradient(180deg,#67e8f9,#0e7490)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.5)" }}>
                  <Icon name="sniper" size={12} color="#062a33" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[11px] font-black text-[#cffafe]">{fa ? "سلاح اصلی" : "Main gun"}</span>
                <span className="shrink-0 text-[9px] font-bold text-white/45" dir="ltr">Lv {weaponLevel(gear.id)}/{WEAPON_MAX_LEVEL}</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <WeaponArt id={gear.id} level={weaponLevel(gear.id)} className="h-[44px] w-[46%]" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display truncate text-[13px] text-white">{fa && gear.fa ? gear.fa : gear.name}</span>
                    <RarityTag rarity={gear.rarity} />
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[9.5px] font-bold text-white/50">
                    <span>{fa ? "خریداری‌شده" : "Owned"} <b dir="ltr">{myGuns.length}/{WEAPONS.length}</b></span>
                    <span className="text-white/25">•</span>
                    <span>{fa ? "اسکین" : "Skins"} <b dir="ltr">{mySkins.length}/{SKINS.length}</b></span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {myGuns.slice(0, 8).map((w) => (
                      <span key={w.id} className="rounded-[6px] border px-1 py-[1px] text-[8.5px] font-bold" style={{ borderColor: `${w.accent}66`, color: `${w.accent}` }}>
                        {fa && w.fa ? w.fa : w.name}
                      </span>
                    ))}
                    {myGuns.length > 8 && <span className="text-[8.5px] font-bold text-white/40">+{myGuns.length - 8}</span>}
                  </div>
                </div>
              </div>
            </Panel>

            <Panel className="shrink-0 px-2 py-1.5">
              <div className="flex items-center gap-1.5">
                <span className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-[6px]" style={{ background: "linear-gradient(180deg,#c4b5fd,#6d28d9)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.5)" }}>
                  <Icon name="medal" size={12} color="#f5f3ff" />
                </span>
                <span className="min-w-0 flex-1 truncate text-[11px] font-black text-[#ddd6fe]">{fa ? "شخصیت‌های افسانه‌ای" : "Mythic characters"}</span>
                <span className="shrink-0 text-[9px] font-bold text-white/45" dir="ltr">{mythicSkins.length}</span>
              </div>
              {mythicSkins.length === 0 ? (
                <div className="mt-1 text-[10px] font-bold text-white/40">{fa ? "هنوز شخصیت افسانه‌ای نداری" : "No mythic character yet"}</div>
              ) : (
                <div className="mt-1 flex flex-col gap-1">
                  {mythicSkins.map((s) => {
                    const el = evolutionLevel(s.id);
                    return (
                      <div key={s.id} className="flex items-center gap-1.5">
                        <Avatar skinId={s.id} size={26} ring={RARITY_COLOR[s.rarity]} className="rounded-[7px]" />
                        <span className="min-w-0 flex-1 truncate text-[10.5px] font-extrabold text-white/85">{fa ? s.fa ?? s.name : s.name}</span>
                        <span className="w-[34%] max-w-[120px]"><Meter value={el / EVOLVE_MAX} color="#a78bfa" height={6} /></span>
                        <span className="shrink-0 text-[9.5px] font-black text-[#ddd6fe]" dir="ltr">Lv.{el}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>

            <div className="mt-0.5 flex items-center gap-2">
              <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#fde68a,#b45309)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.55)" }}>
                <Icon name="trophy" size={11} color="#3a1800" />
              </span>
              <span className="shrink-0 text-[11px] font-black tracking-wide text-[#fde68a]">{fa ? "دستاوردها" : "Achievements"}</span>
              <span className="shrink-0 text-[9px] font-bold text-white/45" dir="ltr">{doneAch}/{achs.length}</span>
              <span className="section-rule flex-1" />
            </div>
            <div className="flex flex-col gap-1">
              {achs.map((a) => {
                const accent = a.claimed ? "#34d399" : a.done ? "#fbbf24" : "#64748b";
                return (
                  <div key={a.id} className="flex items-center gap-1.5 rounded-[9px] border px-1.5 py-[3px]" style={{ borderColor: `${accent}44`, background: "rgba(8,13,28,.55)" }}>
                    <span className="grid h-[20px] w-[20px] shrink-0 place-items-center rounded-[6px]" style={{ background: `${accent}26`, border: `1px solid ${accent}88` }}>
                      <Icon name={a.icon} size={11} color={accent} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-[10px] font-extrabold text-white/85">{t(("ach." + a.id) as never, { n: a.goal })}</span>
                    <span className="w-[26%] max-w-[86px]"><Meter value={a.progress} color={accent} height={5} /></span>
                    <span className="shrink-0 text-[9px] font-black text-white/45" dir="ltr">{Math.round(a.progress * 100)}%</span>
                  </div>
                );
              })}
            </div>
            <div className="pb-1 text-center text-[10px] font-bold text-white/35">
              {fa ? `رتبهٔ شبانه: ${rank.name} • اعتبار ${night.rating}` : `Night rank: ${rank.name} • ${night.rating} pts`}
            </div>
          </>
        )}

        {tab === "public" && (
          <>
            {publicCard}
            <div className="pb-1 text-center text-[10px] font-bold text-white/35">
              {fa ? "نام، سطح، رتبه، شخصیت و آمار عمومی؛ بقیهٔ جزئیات پیش خودت می‌ماند." : "Name, level, rank, character and public stats. Everything else stays private."}
            </div>
          </>
        )}
      </div>
    </ScreenFrame>
  );
}
