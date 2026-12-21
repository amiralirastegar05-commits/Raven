import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import CharacterPreview from "./CharacterPreview";
import { SCENE_OF } from "./skinScene";
import { DANCES, getDance } from "./dances";
import { Icon } from "./icons";
import homeBg from "./assets/home-bg.webp";
import eventRed from "./assets/event-red.webp";
import ravenLogo from "./assets/raven-logo.webp";
import cardBg from "./assets/card-bg.webp";
import cardDesert from "./assets/card-desert.webp";
import cardSnow from "./assets/card-snow.webp";
import cardJungle from "./assets/card-jungle.webp";
import gunBg from "./assets/gun-bg.webp";
import showcaseBg from "./assets/showcase-bg.webp";
import { ShirtArt, SwordArt } from "./LoadoutArt";
import { BUILD_TAG } from "./build";
import AdminConsole from "./AdminConsole";
import { Avatar, Btn, Coin, Gem, GemChip, IconBag, IconCheck, IconGift, IconLock, IconPlay, Meter, Panel, PanelHead, RarityTag, ScreenFrame, StatTile } from "./common";
import { MAPS, RANDOM_MAP_ID, getMap, isRandomMap, mapPreviewURL, type MapDef } from "./maps";
import { LENSES } from "./lens";
import { WEAPONS, getWeapon, weaponStats, type WeaponDef } from "./weapons";
import { FINISHES } from "./finishes";
import { CHARMS, DEFAULT_ATTACH, SCOPES, STICKERS, attachmentsOf, type AttachmentSet } from "./attachments";
import AdminPanel from "./AdminPanel";
import LayoutEditor from "./LayoutEditor";
import ModePicker from "./ModePicker";
import { PASS_PRICE_GEMS, achList, buyPass, passActive, passDaysLeft, syncDay, wheelReady } from "./progress";
import { friendList } from "./cloud";
import { MODES, getMode } from "./modes";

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
import WeaponArt from "./WeaponArt";
import { HATS, MASKS, PACKS, type Cosmetics } from "./cosmetics";
import CreatorsModal, { CHANNEL_REWARD, CREATOR_CHANNELS } from "./Creators";
import { CUSTOM_DEFAULT, CUSTOM_ID, SKINS, bodyURL, flagURL, getSkin, RARITY_COLOR, type SkinDef } from "./skins";
import {
  DAILY_AMOUNT, DAILY_COOLDOWN, WEAPON_MAX_LEVEL, addCoins, claimDaily, dailyReady, levelInfo, resetLayout, resetSettings, setFinish, spendCoins, spendGems, unlockSkin, unlockWeapon, updateSave, updateSettings, upgradeCost, upgradeWeapon, useSave, weaponLevel,
  type Difficulty, type Quality,
} from "./storage";
import { sfx } from "./audio";
import { locMap, useLang, useT, type Lang } from "./i18n";
import { LOW_END, REDUCED_MOTION } from "./perf";
import { CreatorBadge, useIsCreator } from "./badges";

export type Screen = "menu" | "play" | "maps" | "characters" | "weapons" | "shop" | "settings" | "online" | "profile" | "board" | "missions" | "wheel" | "friends" | "account" | "game";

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

export function sanitizeName(s: string) {
  return s.replace(/[^A-Za-z0-9_]/g, "").slice(0, 16);
}

/* ------------------------------------------------------------------ */
/* settings                                                            */
/* ------------------------------------------------------------------ */
const NAME_COST = 2000;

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
          options={[{ v: "low", label: t("set.quality.low") }, { v: "medium", label: t("set.quality.med") }, { v: "high", label: t("set.quality.high") }]}
          onChange={(v) => updateSettings({ quality: v })}
        />
      </Row>
      <Row label={t("set.vivid")} hint={t("set.vividHint")}>
        <Toggle on={s.vivid !== false} onChange={(v) => updateSettings({ vivid: v })} />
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

  if (compact) {
    return (
      <div className="flex flex-col gap-1.5">
        {renderLang}
        {renderAudio}
        {renderControls}
      </div>
    );
  }

  return (
    <div className="grid items-start gap-2.5 sm:grid-cols-2">
      {editLayout && <LayoutEditor onClose={() => setEditLayout(false)} />}
      <div className="flex flex-col gap-2.5">
        <Group icon="user" color="#38bdf8" title={t("set.grpAccount")}>
          {renderName}
          {renderLang}
        </Group>
        <Group icon="sound" color="#22d3ee" title={t("set.grpAudio")}>{renderAudio}</Group>
        <Group icon="chart" color="#4ade80" title={t("set.grpGraphics")}>{renderGraphics}</Group>
      </div>
      <div className="flex flex-col gap-2.5">
        <Group icon="target" color="#a78bfa" title={t("set.grpControls")}>{renderControls}</Group>
        <Group icon="warn" color="#fb7185" title={t("set.grpReset")}>{renderReset}</Group>
      </div>
    </div>
  );
}

export function SettingsScreen({ back }: { back: () => void }) {
  const t = useT();
  return (
    <ScreenFrame title={t("nav.settings")} onBack={back}>
      <div className="scroll-y h-full pe-1">
        <div className="mx-auto w-full max-w-[900px] pb-4">
          <SettingsPanel />
          <div className="mt-2 text-center text-[9px] font-bold tracking-[0.24em] text-white/25" dir="ltr">RAVEN · BUILD {BUILD_TAG}</div>
        </div>
      </div>
    </ScreenFrame>
  );
}

/* ------------------------------------------------------------------ */
/* map cards                                                           */
/* ------------------------------------------------------------------ */
function MapCard({ m: rawMap, selected, onSelect, width = 168 }: { m: MapDef; selected: boolean; onSelect: () => void; width?: number | string }) {
  const lang = useLang();
  const m = locMap(lang, rawMap);
  const url = useMemo(() => mapPreviewURL(rawMap), [rawMap]);
  return (
    <button
      type="button"
      onClick={() => { sfx.click(); onSelect(); }}
      className="card-lift shrink-0 overflow-hidden rounded-[12px] text-start"
      style={{
        width,
        border: `1.5px solid ${selected ? m.accent : "rgba(126,164,255,.26)"}`,
        background: "linear-gradient(180deg,#0e1734,#070b16 78%)",
        boxShadow: selected ? `0 0 0 1px ${m.accent}, 0 0 22px ${m.accent}88, 0 12px 24px rgba(2,6,20,.65)` : "0 8px 18px rgba(2,6,20,.5)",
        touchAction: "manipulation",
      }}
    >
      <div className="relative overflow-hidden" style={{ aspectRatio: "1.5 / 1", background: `linear-gradient(135deg, ${m.sky[0]}, ${m.sky[1]})` }}>
        <img src={url} alt="" className="pixel absolute inset-0 h-full w-full object-contain p-1" draggable={false} />
        <span className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(6,10,22,.12) 0%, transparent 38%, rgba(6,10,22,.55) 100%)" }} />
        <span className="absolute left-1 top-1 grid h-[21px] w-[21px] place-items-center rounded-[6px]" style={{ background: "rgba(6,10,22,.72)", border: `1px solid ${m.accent}99`, boxShadow: `0 0 10px ${m.accent}55` }}>
          <Icon name={m.icon} size={13} color="#fff" />
        </span>
        {selected && (
          <span className="absolute right-1 top-1 grid h-[20px] w-[20px] place-items-center rounded-full text-white" style={{ background: `linear-gradient(180deg,${m.accent},${m.accent}bb)`, border: "1.5px solid rgba(255,255,255,.85)", boxShadow: `0 0 10px ${m.accent}` }}>
            <IconCheck size={12} />
          </span>
        )}
      </div>
      <div className="plaque px-1.5 pb-1 pt-[3px]">
        <div className="font-display truncate leading-tight" style={{ fontSize: "clamp(12px,3.4vh,16px)" }}>{m.name}</div>
        <div className="flex items-center gap-1">
          <span className="min-w-0 flex-1 truncate text-[9px] font-bold text-white/55">{m.tagline}</span>
          <span className="pill shrink-0 px-1 py-[1px] text-[8px]" style={{ borderColor: `${m.accent}99`, color: m.accent, background: `${m.accent}22` }}>{m.difficulty}</span>
        </div>
      </div>
    </button>
  );
}

function RandomMapCard({ selected, onSelect, width = 150 }: { selected: boolean; onSelect: () => void; width?: number | string }) {
  const t = useT();
  return (
    <button
      type="button"
      onClick={() => { sfx.click(); onSelect(); }}
      className="card-lift shrink-0 overflow-hidden rounded-[12px] text-start"
      style={{
        width,
        border: `1.5px solid ${selected ? "#a3e635" : "rgba(126,164,255,.26)"}`,
        background: "linear-gradient(180deg,#0e1734,#070b16 78%)",
        boxShadow: selected ? "0 0 0 1px #a3e635, 0 0 22px #a3e63588, 0 12px 24px rgba(2,6,20,.65)" : "0 8px 18px rgba(2,6,20,.5)",
        touchAction: "manipulation",
      }}
    >
      <div className="relative overflow-hidden" style={{ aspectRatio: "1.5 / 1", background: "radial-gradient(circle at 50% 46%, #2c4a12 0%, #16300a 52%, #0a1406 100%)" }}>
        <div className="absolute inset-0 grid place-items-center" style={{ animation: "floaty 2.6s ease-in-out infinite" }}>
          <Icon name="dice" size={38} color="#bef264" />
        </div>
        {selected && (
          <span className="absolute right-1 top-1 grid h-[20px] w-[20px] place-items-center rounded-full text-[#1a2e05]" style={{ background: "linear-gradient(180deg,#bef264,#65a30d)", border: "1.5px solid rgba(255,255,255,.85)", boxShadow: "0 0 10px #a3e635" }}>
            <IconCheck size={12} />
          </span>
        )}
      </div>
      <div className="plaque px-1.5 pb-1 pt-[3px]">
        <div className="font-display truncate leading-tight" style={{ fontSize: "clamp(12px,3.4vh,16px)" }}>{t("maps.random")}</div>
        <div className="flex items-center gap-1">
          <span className="min-w-0 flex-1 truncate text-[9px] font-bold text-white/55">{t("maps.randomHint")}</span>
          <span className="pill shrink-0 px-1 py-[1px] text-[8px]" style={{ borderColor: "#a3e63599", color: "#bef264", background: "#a3e63522" }}><Icon name="dice" size={9} color="#bef264" /></span>
        </div>
      </div>
    </button>
  );
}

export function MapSelectScreen({ back }: { back: () => void }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const random = isRandomMap(save.map);
  const sel = locMap(lang, getMap(save.map));
  const accent = random ? "#a3e635" : sel.accent;
  return (
    <ScreenFrame title={t("maps.title")} onBack={back}>
      <div className="flex h-full flex-col gap-2">
        <div className="pn pn-edge scroll-y min-h-0 flex-1 overflow-hidden rounded-[14px] p-2">
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(118px, 1fr))" }}>
            <RandomMapCard selected={random} onSelect={() => updateSave({ map: RANDOM_MAP_ID })} width="100%" />
            {MAPS.map((m) => (
              <MapCard key={m.id} m={m} selected={m.id === save.map} onSelect={() => updateSave({ map: m.id })} width="100%" />
            ))}
          </div>
        </div>
        <div className="pn pn-edge relative flex shrink-0 items-center gap-2 overflow-hidden rounded-[14px] px-2.5 py-2">
          <span className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(ellipse at 10% 50%, ${accent}33, transparent 60%)` }} />
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[10px]" style={{ background: "rgba(6,10,22,.7)", border: `1.5px solid ${accent}99`, boxShadow: `0 0 16px ${accent}55` }}>
            {random ? <Icon name="dice" size={26} color="#a3e635" /> : <Icon name={sel.icon} size={26} color={sel.accent} />}
          </span>
          <div className="relative min-w-0 flex-1">
            <div className="font-display text-outline truncate" style={{ fontSize: "clamp(17px,5vh,26px)", color: accent }}>
              {random ? t("maps.random") : sel.name}
            </div>
            <div className="line-clamp-2 text-[11px] font-bold leading-snug text-white/70">{random ? t("maps.randomHint") : sel.desc}</div>
          </div>
          <button type="button" onClick={back} className="cta-green relative shrink-0 rounded-[11px] px-4 py-2 font-display text-base tracking-wide text-white" style={{ touchAction: "manipulation" }}>
            <span className="relative flex items-center gap-1.5"><IconCheck size={16} className="text-white" /> {t("maps.select")}</span>
          </button>
        </div>
      </div>
    </ScreenFrame>
  );
}

/* ------------------------------------------------------------------ */
/* play setup                                                          */
/* ------------------------------------------------------------------ */
const DURATIONS = [
  { s: 60, label: "1 MIN", subKey: "setup.dur.blitz" as const },
  { s: 120, label: "2 MIN", subKey: "setup.dur.classic" as const },
  { s: 240, label: "4 MIN", subKey: "setup.dur.marathon" as const },
];

export function PlaySetupScreen({ back, start }: { back: () => void; start: () => void }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const [pick, setPick] = useState(false);
  const mode = getMode(save.mode) ?? getMode("ffa")!;
  const faUi = lang === "fa";
  const random = isRandomMap(save.map);
  const sel = locMap(lang, getMap(save.map));
  const skin = getSkin(save.skin);
  const accentOf = random ? "#a3e635" : sel.accent;

  /** small caption above a control */
  const Cap = ({ children }: { children: ReactNode }) => (
    <div className="flex items-center gap-1.5">
      <span className="h-[3px] w-[3px] rounded-full" style={{ background: "#ffd34d", boxShadow: "0 0 6px #ffd34d" }} />
      <span className="text-[10px] font-black tracking-wide text-[#ffe9a8]/85">{children}</span>
      <span className="section-rule flex-1" />
    </div>
  );

  return (
    <ScreenFrame title={t("setup.title")} onBack={back}>
      {pick && <ModePicker onClose={() => setPick(false)} />}
      <div className="flex h-full flex-col gap-2">
        <div className="flex min-h-0 flex-1 gap-2.5">
          {/* ------------------------------ maps ------------------------------ */}
          <div className="pn pn-edge relative flex min-w-0 flex-[1.15] flex-col overflow-hidden rounded-[14px]">
            <div className="pn-head flex shrink-0 items-center gap-1.5 px-2 py-[5px]">
              <Icon name="map" size={13} color="#9fc0ff" />
              <span className="truncate text-[11px] font-black tracking-wide text-white/85">{t("setup.chooseMap")}</span>
              <span className="flex-1" />
              <span className="pill px-1.5 py-[1px] text-[9px] text-white/70" dir="ltr">{MAPS.length + 1}</span>
            </div>
            <div className="scroll-y min-h-0 flex-1 p-2">
              <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))" }}>
                <RandomMapCard selected={random} onSelect={() => updateSave({ map: RANDOM_MAP_ID })} width="100%" />
                {MAPS.map((m) => (
                  <MapCard key={m.id} m={m} selected={m.id === save.map} onSelect={() => updateSave({ map: m.id })} width="100%" />
                ))}
              </div>

              {/* what the pick does */}
              <div className="pn relative mt-2 flex items-center gap-2 overflow-hidden rounded-[11px] px-2 py-1.5" style={{ borderColor: `${accentOf}66` }}>
                <span className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(ellipse at 12% 50%, ${accentOf}2e, transparent 62%)` }} />
                <Avatar skinId={skin.id} size={38} ring={RARITY_COLOR[skin.rarity]} className="relative" />
                <div className="relative min-w-0 flex-1">
                  <div className="font-display flex items-center gap-1.5 truncate text-[13px] leading-tight" style={{ color: accentOf }}>
                    <Icon name={random ? "dice" : sel.icon} size={14} color={accentOf} />
                    <span className="truncate">{random ? t("maps.random") : sel.name}</span>
                  </div>
                  <div className="line-clamp-2 text-[10px] font-bold leading-tight text-white/60">{random ? t("maps.randomHint") : sel.desc}</div>
                </div>
                <span className="pill pill-gold relative shrink-0 px-1.5 py-[2px] text-[9px]">
                  <Icon name="clock" size={9} /> <span dir="ltr">{Math.round(save.duration / 60)} min</span>
                </span>
              </div>
            </div>
          </div>

          {/* ---------------------------- controls ---------------------------- */}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="pn pn-edge scroll-y relative flex min-h-0 flex-1 flex-col gap-[5px] overflow-hidden p-2">
              <Cap>{t("setup.length")}</Cap>
              <div className="grid grid-cols-3 gap-1.5">
                {DURATIONS.map((d) => {
                  const on = save.duration === d.s;
                  return (
                    <button
                      key={d.s}
                      type="button"
                      onClick={() => { sfx.click(); updateSave({ duration: d.s }); }}
                      className={`card-lift rounded-[10px] border py-[5px] text-center ${on ? "pill-on border-transparent" : "border-white/15 bg-white/5"}`}
                      style={{ touchAction: "manipulation" }}
                    >
                      <div className="font-display text-[15px] leading-none">{d.label}</div>
                      <div className="mt-[1px] text-[9px] font-bold uppercase tracking-wide" style={{ color: on ? "rgba(64,35,10,.72)" : "rgba(255,255,255,.55)" }}>{t(d.subKey)}</div>
                    </button>
                  );
                })}
              </div>

              <Cap>{t("setup.mode")}</Cap>
              <button
                type="button"
                onClick={() => { sfx.click(); setPick(true); }}
                className="card-lift flex items-center gap-2 rounded-[11px] px-2 py-1.5 text-start"
                style={{
                  touchAction: "manipulation",
                  border: `1.5px solid ${mode.color}aa`,
                  background: `linear-gradient(180deg, ${mode.color}33, rgba(8,13,28,.92) 78%)`,
                  boxShadow: `inset 0 1px 0 rgba(255,255,255,.2), 0 0 16px ${mode.color}44`,
                }}
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px]" style={{ background: "rgba(4,8,18,.55)", border: `1px solid ${mode.color}99` }}>
                  <Icon name={mode.icon} size={16} color={mode.color} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-display block truncate text-[13px] leading-tight" style={{ color: mode.color }}>{faUi ? mode.fa : mode.name}</span>
                  <span className="block truncate text-[9px] font-bold text-white/55">{faUi ? mode.faRule : mode.rule}</span>
                </span>
                <span className="pill shrink-0 px-1.5 py-[2px] text-[9px] text-white/80">{t("setup.change")}</span>
              </button>

              <Cap>{t("setup.difficulty")}</Cap>
              <Seg<Difficulty>
                value={save.difficulty}
                options={[
                  { v: "easy", label: t("setup.diff.easy") },
                  { v: "normal", label: t("setup.diff.normal") },
                  { v: "hard", label: t("setup.diff.hard") },
                ]}
                onChange={(v) => updateSave({ difficulty: v })}
              />

              <Cap>{t("setup.weapon")}</Cap>
              {skin.gun ? (
                <div className="flex items-center gap-1.5 rounded-[10px] px-2 py-1" style={{ border: "1px solid rgba(251,191,36,.55)", background: "linear-gradient(180deg,rgba(120,78,12,.55),rgba(30,18,4,.7))" }}>
                  <Icon name={getWeapon(skin.gun).icon} size={14} color="#fde68a" />
                  <span className="min-w-0 flex-1 truncate text-[11px] font-extrabold text-[#fde68a]">{gunName(skin.gun, lang === "fa")}</span>
                  <span className="pill pill-gold shrink-0 px-1.5 py-[1px] text-[8px]">{t("setup.signature")}</span>
                </div>
              ) : (
                <Seg<string>
                  value={save.weapon}
                  options={WEAPONS.filter((w) => save.weapons.includes(w.id)).map((w) => ({ v: w.id as string, label: lang === "fa" ? w.fa : w.name }))}
                  onChange={(v) => updateSave({ weapon: v })}
                />
              )}
            </div>

            {/* start never scrolls away */}
            <div className="flex shrink-0 items-center gap-2">
              <div className="line-clamp-2 min-w-0 flex-1 text-[10px] font-bold leading-tight text-white/55">{t("setup.hint", { n: save.botCount })}</div>
              <button
                type="button"
                onClick={start}
                className="cta-green shrink-0 rounded-[12px] px-[clamp(14px,3vw,32px)] font-display tracking-wide text-white"
                style={{ height: "clamp(40px,10.5vh,58px)", fontSize: "clamp(16px,4.6vh,25px)", touchAction: "manipulation" }}
              >
                <span className="relative flex items-center justify-center gap-2">
                  <span className="grid place-items-center rounded-full" style={{ width: "clamp(20px,5.4vh,30px)", height: "clamp(20px,5.4vh,30px)", background: "rgba(4,30,16,.45)", border: "1px solid rgba(220,255,232,.6)" }}>
                    <IconPlay size={14} />
                  </span>
                  {t("setup.start")}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </ScreenFrame>
  );
}

/* ------------------------------------------------------------------ */
/* characters / shop                                                   */
/* ------------------------------------------------------------------ */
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
      className="card-lift relative flex flex-col overflow-hidden rounded-[13px] text-center"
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
        <img src={backdropFor(s.id)} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 42%", opacity: 0.92 }} />
        <span className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${theme[0]}3d 0%, ${theme[0]}10 38%, rgba(6,10,22,.86) 100%)` }} />
        {/* the disc the character stands on */}
        <span className="pointer-events-none absolute inset-x-[22%] bottom-[6%] h-[13%] rounded-[50%]" style={{ background: `radial-gradient(ellipse at 50% 45%, ${c}cc, ${c}22 58%, transparent 78%)`, filter: "blur(2.5px)" }} />
        <img
          src={url}
          alt={name}
          draggable={false}
          className="pixel absolute bottom-[5%] left-1/2 -translate-x-1/2"
          style={{ height: "88%", filter: `drop-shadow(0 5px 8px rgba(0,0,0,.8))${owned ? "" : " brightness(.72) saturate(.75)"}` }}
        />
        {flag && <img src={flag} alt="" draggable={false} className="absolute left-1 top-1 h-2.5 w-4 rounded-[2px] ring-1 ring-white/45" />}
        {s.ability && (
          <span className="absolute right-1 top-1 grid h-[15px] w-[15px] place-items-center rounded-[4px] bg-black/60" style={{ border: `1px solid ${c}aa` }}>
            <Icon name={s.ability === "slide" ? "slide" : "scope"} size={10} color="#fff" />
          </span>
        )}
        {!owned && (
          <span className="absolute inset-0 grid place-items-center" style={{ background: "radial-gradient(circle at 50% 45%, rgba(4,8,18,.35), rgba(4,8,18,.72) 72%)" }}>
            <span className="grid h-7 w-7 place-items-center rounded-full" style={{ background: "rgba(6,10,22,.85)", border: `1.5px solid ${c}bb`, boxShadow: `0 0 12px ${c}66` }}>
              <IconLock size={14} />
            </span>
          </span>
        )}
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
          <span className="pill pill-gold mt-[2px] px-1.5 py-[1px] text-[10px]">
            <Coin size={10} /><span dir="ltr">{s.price.toLocaleString()}</span>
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
      className="card-lift relative flex flex-col overflow-hidden rounded-[13px] text-start"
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
        <WeaponArt id={w.id} level={level} attachments={attachments} className="absolute inset-x-1 top-1/2 h-[82%] w-[calc(100%-8px)] -translate-y-1/2 drop-shadow-[0_8px_12px_rgba(0,0,0,.8)]" />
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
          <span className="flex items-center gap-[2px]"><Icon name="scope" size={9} /> {w.scopeFov}°</span>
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
            <span className="pill pill-gold px-1 py-[1px] text-[10px]">
              <Coin size={9} /><span dir="ltr">{w.price.toLocaleString()}</span>
            </span>
          )}
        </span>
      </div>
    </button>
  );
}

export function WeaponScreen({ back }: { back: () => void }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const fa = lang === "fa";
  const [sel, setSel] = useState(save.weapon);
  const [msg, setMsg] = useState("");
  const w = getWeapon(sel);
  const owned = save.weapons.includes(w.id);
  const equipped = save.weapon === w.id;
  const st = weaponStats(w);
  const lv = weaponLevel(w.id);
  const at = attachmentsOf(save.attachments, w.id);
  const setAt = (patch: Partial<AttachmentSet>) => {
    sfx.click();
    updateSave({ attachments: { ...(save.attachments || {}), [w.id]: { ...DEFAULT_ATTACH, ...at, ...patch } } });
  };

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

  return (
    <ScreenFrame title={t("nav.weapons")} onBack={back}>
      <div className="flex h-full gap-3">
        <div className="pn pn-edge relative flex w-[34%] min-w-[190px] max-w-[300px] flex-col overflow-hidden rounded-[14px]">
          <img src={showcaseBg} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 58%" }} />
          <span className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(8,12,26,.4) 0%, rgba(8,12,26,.18) 34%, rgba(7,11,22,.9) 62%, #060a16 100%)" }} />
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2">
            <span className="pointer-events-none absolute inset-x-[12%] bottom-[18%] h-[12%] rounded-[50px]" style={{ background: `radial-gradient(ellipse at 50% 50%, ${w.accent}aa, transparent 74%)`, filter: "blur(6px)" }} />
            <span className="pointer-events-none absolute inset-x-[6%] inset-y-[28%] rounded-[50%]" style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(198,216,255,.22), transparent 72%)", filter: "blur(8px)" }} />
            <WeaponArt id={w.id} level={weaponLevel(w.id)} attachments={at} className="relative w-[94%] drop-shadow-[0_16px_22px_rgba(0,0,0,.8)]" />
          </div>
          <div className="scroll-y relative max-h-[66%] shrink-0 px-2 pb-2 text-center">
            <div className="flex items-center justify-center gap-1.5">
              <span className="font-display text-lg leading-tight">{fa ? w.fa : w.name}</span>
              <RarityTag rarity={w.rarity} />
            </div>
            <div className="mb-1 line-clamp-2 text-[11px] font-bold text-white/50">{fa ? w.taglineFa : w.tagline}</div>
            <div className="flex flex-col gap-1">
              <StatBar label={t("weapons.cycle")} value={st.cycle} color={w.accent} />
              <StatBar label={t("weapons.zoom")} value={st.zoom} color={w.accent} />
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
                    <Btn
                      variant={save.secondary === w.id ? "blue" : "dark"}
                      className="px-2 py-1.5 text-[10px]"
                      onClick={() => {
                        sfx.click();
                        updateSave({ secondary: w.id });
                        setMsg(fa ? "روی دکمه‌ی تعویض در بازی نشست" : "bound to the in-match swap button");
                      }}
                    >
                      {save.secondary === w.id ? (fa ? "سلاح ۲" : "SLOT 2") : fa ? "سلاح دوم" : "slot 2"}
                    </Btn>
                  </div>
                )
              ) : (
                <Btn variant={save.coins >= w.price ? "orange" : "gray"} className="flex w-full items-center justify-center gap-1.5 py-1.5 text-lg" onClick={buy} silent>
                  <IconBag size={18} /> {t("shop.unlock")} <Coin size={18} /> {w.price.toLocaleString()}
                </Btn>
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
            {owned && (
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
            {owned && (
              <div className="mt-1.5">
                <div className="mb-1 text-[10px] font-extrabold tracking-wide text-white/45">{t("weapons.finish")}</div>
                <div className="flex flex-wrap justify-center gap-1">
                  {FINISHES.map((f) => {
                    const on = (save.finishes?.[w.id] ?? "stock") === f.id;
                    return (
                      <button
                        key={f.id}
                        onClick={() => { sfx.click(); setFinish(w.id, f.id); }}
                        className={`h-6 rounded-md border px-1.5 text-[9px] font-extrabold uppercase tracking-wide text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.9)] ${on ? "border-white ring-1 ring-white/60" : "border-white/20 opacity-80"}`}
                        style={{ background: `linear-gradient(135deg, ${f.swatch[0]}, ${f.swatch[1]})` }}
                        title={fa ? f.fa : f.name}
                      >
                        {fa ? f.fa : f.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <div className="mt-1 h-7 text-[11px] font-bold leading-tight text-[#fde68a]">{msg}</div>
          </div>
        </div>
        <div className="scroll-y min-w-0 flex-1 pe-1">
          <div className="mb-1.5 flex items-center gap-2">
            <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#ffd34d,#c97a00)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(255,186,60,.45)" }}>
              <Icon name="rifle" size={11} color="#5b3300" />
            </span>
            <span className="shrink-0 text-[11px] font-black tracking-wide text-[#ffe9a8]">{fa ? "زرادخانه" : "armory"}</span>
            <span className="section-rule flex-1" />
            <span className="pill px-1.5 py-[1px] text-[9px] text-white/70" dir="ltr">{save.weapons.length}/{WEAPONS.length}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3">
            {WEAPONS.map((x) => (
              <WeaponCard
                key={x.id}
                w={x}
                fa={fa}
                selected={x.id === sel}
                owned={save.weapons.includes(x.id)}
                equipped={save.weapon === x.id}
                level={weaponLevel(x.id)}
                attachments={attachmentsOf(save.attachments, x.id)}
                onClick={() => { sfx.click(); setSel(x.id); setMsg(""); }}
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
  const owned = save.unlocked.includes(sel);
  const equipped = save.skin === sel;
  const passOn = passActive();
  // guest stars always come first, then the season roster
  const featured = useMemo(
    () => SKINS.filter((x) => x.featured).sort((a, b) => b.price - a.price),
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
  const armory = mode === "shop" && tab === "weapons";

  return (
    <ScreenFrame title={mode === "shop" ? t("nav.shop") : t("nav.characters")} onBack={back} right={mode === "shop" ? <div className="flex items-center gap-1.5"><GemChip /><span className="hidden min-[420px]:flex"><DailyGift /></span></div> : undefined}>
      <div className="flex h-full gap-3">
        <div className="pn pn-edge relative flex w-[34%] min-w-[190px] max-w-[300px] flex-col overflow-hidden rounded-[14px]">
          {/* painted showcase behind whichever preview is on top */}
          <img src={showcaseBg} alt="" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 60%" }} />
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
                    <Btn variant={save.coins >= wDef.price ? "orange" : "gray"} className="flex w-full items-center justify-center gap-1.5 py-1.5 text-base" onClick={buyWeapon} silent>
                      <IconBag size={17} /> {t("shop.unlock")} <Coin size={17} /> {wDef.price.toLocaleString()}
                    </Btn>
                  )}
                </div>
                <div className="mt-1 h-6 text-[11px] font-bold leading-tight text-[#fde68a]">{msg}</div>
              </div>
            </>
          )}
          {!armory && (
            <>
              <CharacterPreview
                key={skin.id + (skin.stamp ?? "")}
                skin={skin}
                accent={skin.theme?.[0] ?? RARITY_COLOR[skin.rarity]}
                className="relative min-h-0 flex-1"
                dance={dancePreview}
                cos={save.cos}
              />
              <div className="relative px-2 pb-2 text-center">
                <div className="mx-auto mb-1.5 h-[1px] w-[70%]" style={{ background: `linear-gradient(90deg, transparent, ${RARITY_COLOR[skin.rarity]}cc, transparent)` }} />
                <div className="flex items-center justify-center gap-1.5">
                  <span className="font-display text-outline text-lg leading-tight">{faName ? skin.fa ?? skin.name : skin.name}</span>
                  <RarityTag rarity={skin.rarity} />
                  {skin.flag && <img src={flagURL(skin.flag)} alt="" className="h-3 w-5 rounded-[2px] ring-1 ring-white/40" />}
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
                    <Btn variant={save.coins >= skin.price ? "orange" : "gray"} className="flex w-full items-center justify-center gap-1.5 py-1.5 text-lg" onClick={buy} silent>
                      <IconBag size={18} /> {t("shop.unlock")} <Coin size={18} /> {skin.price.toLocaleString()}
                    </Btn>
                  )}
                </div>
                <div className="mt-1.5 flex flex-col gap-1">
                  {([
                    { k: "hat" as const, label: faName ? "کلاه" : "HAT", list: HATS, cur: save.cos.hat },
                    { k: "mask" as const, label: faName ? "ماسک" : "MASK", list: MASKS, cur: save.cos.mask },
                    { k: "pack" as const, label: faName ? "کوله" : "PACK", list: PACKS, cur: save.cos.pack },
                  ]).map((row) => (
                    <div key={row.k} className="flex items-center gap-1">
                      <span className="w-[30px] shrink-0 text-[8px] font-black tracking-wider text-white/40">{row.label}</span>
                      <div style={{ display: "flex", gap: 3, overflowX: "auto", flex: 1, paddingBottom: 1 }}>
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
                <div className="mt-1 h-7 text-[11px] font-bold leading-tight text-[#fde68a]">{msg}</div>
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
            <div className="mb-2 flex gap-1.5">
              {(["skins", "weapons"] as const).map((k) => (
                <button
                  key={k}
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
            <div className="mb-2 flex gap-1.5">
              {(["skins", "dances"] as const).map((k) => (
                <button
                  key={k}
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
                <span className="block truncate text-[9px] font-bold text-[#a5f3fc]">{faName ? "رنگ‌ها و عکس خودت" : "your colours and your photo"}</span>
              </span>
              <Icon name="chevron" size={13} color="#a5f3fc" stroke={2.6} />
            </button>
          )}
          {armory ? (
            <>
              <div className="mb-1.5 flex items-center gap-2">
                <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#ffd34d,#c97a00)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(255,186,60,.45)" }}>
                  <Icon name="rifle" size={11} color="#5b3300" />
                </span>
                <span className="shrink-0 text-[11px] font-black tracking-wide text-[#ffe9a8]">{faName ? "زرادخانه" : "armory"}</span>
                <span className="section-rule flex-1" />
              </div>
              <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3">
                {WEAPONS.map((w) => (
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
                    className="card-lift relative flex flex-col overflow-hidden rounded-[13px] text-center"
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
          <div className="mb-1.5 flex items-center gap-2">
            <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#ffd34d,#c97a00)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.6), 0 0 10px rgba(255,186,60,.45)" }}>
              <Icon name="star" size={11} fill color="#5b3300" />
            </span>
            <span className="shrink-0 text-[11px] font-black tracking-wide text-[#ffe9a8]">{t("shop.guests")}</span>
            <span className="section-rule flex-1" />
          </div>
          <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3 lg:grid-cols-4">
            {featured.map((s) => (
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
          <div className="mb-1.5 flex items-center gap-2">
            <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px]" style={{ background: "linear-gradient(180deg,#c4b5fd,#7c3aed)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.55), 0 0 10px rgba(139,92,246,.5)" }}>
              <Icon name="medal" size={11} color="#f5f3ff" />
            </span>
            <span className="shrink-0 text-[11px] font-black tracking-wide text-[#ddd6fe]">{t("shop.season")}</span>
            <span className="section-rule flex-1" />
          </div>
          <div className="grid grid-cols-2 gap-2 pb-3 sm:grid-cols-3 lg:grid-cols-4">
            {list.map((s) => (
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
  const t = useT();
  const save = useSave();
  const [v, setV] = useState(save.name);
  const ok = v.length >= 3;
  return (
    <div className="absolute inset-0 z-30 grid place-items-center p-4 anim-fade" style={{ background: "rgba(3,6,14,.8)" }}>
      <div className="pn pn-edge anim-pop w-[min(440px,92vw)] overflow-hidden rounded-[16px]" style={{ borderColor: "rgba(245,197,66,.65)" }}>
        <div className="relative h-[clamp(64px,17vh,116px)] w-full overflow-hidden">
          <img src={showcaseBg} alt="" draggable={false} className="h-full w-full object-cover" style={{ objectPosition: "50% 40%" }} />
          <span className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(circle at 50% 55%, rgba(255,180,40,.28), rgba(6,10,22,.92) 72%)" }} />
          <div className="absolute inset-0 grid place-items-center">
            <img src={ravenLogo} alt="RAVEN" draggable={false} className="h-[clamp(32px,9vh,56px)] w-auto" style={{ filter: "drop-shadow(0 0 18px rgba(255,170,40,.65))" }} />
          </div>
          <span className="absolute inset-x-0 bottom-0 h-8" style={{ background: "linear-gradient(180deg, transparent, rgba(9,14,30,.95))" }} />
        </div>

        <div className="p-3 text-center">
          <div className="font-display text-[clamp(15px,4.4vh,24px)] text-[#ffd34d]">{t("welcome.title")}</div>
          <div className="mt-0.5 text-[11px] font-bold leading-snug text-white/60">{t("welcome.text")}</div>
          <input
            autoFocus
            value={v}
            maxLength={16}
            onChange={(e) => setV(sanitizeName(e.target.value))}
            className="mt-2 w-full rounded-[10px] px-3 py-2 text-center text-[clamp(14px,4vh,20px)] font-extrabold text-white outline-none"
            style={{ background: "rgba(4,8,18,.75)", border: "1.5px solid rgba(245,197,66,.45)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.1)" }}
          />
          <button
            type="button"
            disabled={!ok}
            onClick={() => {
              updateSave({ name: v, nameSet: true });
              onDone();
            }}
            className="cta-green mt-2 w-full rounded-[11px] py-2 font-display text-[clamp(14px,4vh,20px)] tracking-wide text-white"
            style={{ touchAction: "manipulation", opacity: ok ? 1 : 0.5 }}
          >
            {t("welcome.go")}
          </button>
          <div className="mt-1.5 text-[9px] font-bold tracking-[0.24em] text-white/30" dir="ltr">RAVEN · {BUILD_TAG}</div>
        </div>
      </div>
    </div>
  );
}

/** the two creator channels, always visible on the main menu */
export function CreatorStrip({ onOpen }: { onOpen: () => void }) {
  const lang = useLang();
  const save = useSave();
  const fa = lang === "fa";
  return (
    <div className="mt-1 flex shrink-0 items-stretch gap-1.5">
      {CREATOR_CHANNELS.map((c) => {
        const claimed = !!save.channels?.[c.id];
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => { sfx.click(); onOpen(); }}
            className="btn-3d relative flex min-w-0 flex-1 items-center gap-1.5 rounded-xl border-2 px-1.5 py-1"
            style={{
              borderColor: c.color + "aa",
              background: `linear-gradient(135deg, ${c.color}2e, rgba(0,0,0,0.45))`,
              boxShadow: `0 0 18px ${c.color}44`,
              touchAction: "manipulation",
            }}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ background: c.color + "33" }}>
              <Icon name={c.icon} size={17} color={c.color} />
            </span>
            <span className="min-w-0 flex-1 text-start">
              <span className="block truncate text-[12px] font-black leading-tight text-white">{fa ? c.fa : c.name}</span>
              <span
                className="block truncate text-[10px] font-extrabold leading-tight"
                style={{ color: claimed ? "#86efac" : "#fde047" }}
              >
                {claimed ? (
                <span className="flex items-center justify-center gap-1"><Icon name="check" size={13} stroke={3} /> {fa ? "جایزه گرفته شد" : "Reward claimed"}</span>
              ) : (
                <span className="flex items-center justify-center gap-1">
                  <Icon name="gift" size={13} /> {CHANNEL_REWARD.toLocaleString()} {fa ? "سکه جایزه" : "coins"}
                </span>
              )}
              </span>
            </span>
            {!claimed && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 animate-pulse rounded-full bg-[#facc15] ring-2 ring-[#0b1224]" />}
          </button>
        );
      })}
    </div>
  );
}

export function MainMenu({ go, covered = false }: { go: (s: Screen) => void; covered?: boolean }) {
  const lang = useLang();
  const save = useSave();
  const myCreator = useIsCreator(save.name);
  const [askName, setAskName] = useState(!save.nameSet);
  const [admin, setAdmin] = useState(false);
  const [creators, setCreators] = useState(false);
  const fa = lang === "fa";
  const [onlineFriends, setOnlineFriends] = useState<number | null>(null);
  /* ----------------------------- secret door ----------------------------- */
  /** hold the logo for 1.6 s to open the developer panel (nothing on the HUD hints at it) */
  const hold = useRef<number | null>(null);
  const [rootConsole, setRootConsole] = useState(false);
  const rootTimer = useRef<number | null>(null);
  const holdArm = () => {
    if (hold.current) window.clearTimeout(hold.current);
    hold.current = window.setTimeout(() => {
      hold.current = null;
      try {
        navigator.vibrate?.(35);
      } catch {
        /* no haptics */
      }
      sfx.buy();
      setAdmin(true);
    }, 1600);
  };
  const holdDrop = () => {
    if (hold.current) {
      window.clearTimeout(hold.current);
      hold.current = null;
    }
  };
  /** hold the gem chip for 2 s to reach the senior console (never mentioned in the UI) */
  const rootArm = () => {
    if (rootTimer.current) window.clearTimeout(rootTimer.current);
    rootTimer.current = window.setTimeout(() => {
      rootTimer.current = null;
      try {
        navigator.vibrate?.(40);
      } catch {
        /* no haptics */
      }
      sfx.buy();
      setRootConsole(true);
    }, 2000);
  };
  const rootDrop = () => {
    if (rootTimer.current) {
      window.clearTimeout(rootTimer.current);
      rootTimer.current = null;
    }
  };
  useEffect(() => () => {
    holdDrop();
    rootDrop();
  }, []);
  useEffect(() => {
    syncDay();
    let alive = true;
    void friendList().then((rows) => {
      if (alive) setOnlineFriends(rows.filter((r) => r.online).length);
    });
    return () => {
      alive = false;
    };
  }, []);
  const lv = levelInfo(save.xp);
  const skin = getSkin(save.skin);
  const achReady = achList().some((a) => a.done && !a.claimed);

  /* ---------------------------------------------------------------- */
  /* reference-matched pieces                                          */
  /* ---------------------------------------------------------------- */

  /** currency pill: green plus, amount, then the coin / gem on the right */
  const Currency = ({ kind, value, onHold }: { kind: "coin" | "gem"; value: number; onHold?: { arm: () => void; drop: () => void } }) => (
    <div
      dir="ltr"
      className="hm-panel relative flex items-center gap-[clamp(4px,1.1vh,9px)] rounded-[13px] py-[2px] pe-[7px] ps-[3px]"
      style={{ minWidth: "clamp(104px,14.6vw,184px)" }}
      onPointerDown={(e) => {
        if (!onHold) return;
        if ((e.target as HTMLElement).closest("button")) return;
        onHold.arm();
      }}
      onPointerUp={onHold?.drop}
      onPointerLeave={onHold?.drop}
      onPointerCancel={onHold?.drop}
    >
      <button
        type="button"
        onClick={() => {
          sfx.click();
          go("shop");
        }}
        className="flex shrink-0 items-center justify-center rounded-full"
        style={{
          width: "clamp(20px,5.6vh,30px)",
          height: "clamp(20px,5.6vh,30px)",
          background: "linear-gradient(180deg,#63e884,#12a13c)",
          border: "1.5px solid rgba(180,255,200,.85)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,.7), 0 0 12px rgba(34,197,94,.65)",
          touchAction: "manipulation",
        }}
      >
        <Icon name="plus" size={14} color="#fff" stroke={3.8} />
      </button>
      <span className="font-display flex-1 text-left text-outline" style={{ fontSize: "clamp(11px,3.4vh,18px)" }}>
        {value.toLocaleString()}
      </span>
      {kind === "coin" ? <Coin size={22} /> : <Gem size={22} />}
    </div>
  );

  /** left rail button: icon over a small caption, the active one is solid gold */
  const Rail = ({ icon, label, active, onClick, badge }: { icon: string; label: string; active?: boolean; onClick: () => void; badge?: boolean }) => (
    <button
      type="button"
      onClick={() => {
        sfx.click();
        onClick();
      }}
      className={`glass-press hm-rail relative flex min-h-0 flex-1 flex-col items-center justify-center gap-[2px] ${active ? "hm-rail--on" : ""}`}
      style={{ touchAction: "manipulation" }}
    >
      {badge && (
        <span
          className="absolute -end-1 top-0.5 flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-black text-white"
          style={{ background: "linear-gradient(180deg,#ff6b6b,#d32f2f)", border: "1.5px solid rgba(255,255,255,.85)", boxShadow: "0 0 10px rgba(255,60,60,.8)" }}
        >
          !
        </span>
      )}
      <Icon name={icon} size={22} color={active ? "#ffffff" : "#dbeafe"} stroke={2.2} />
      <span
        className="text-[clamp(7px,2.3vh,11px)] font-extrabold leading-none"
        style={{ color: "#fff", textShadow: active ? "0 1px 2px rgba(90,45,0,.65)" : "0 1px 3px rgba(0,0,0,.8)" }}
      >
        {label}
      </span>
    </button>
  );

  /** the four big coloured tiles above the footer */
  const BigTile = ({ icon, label, bg, edge, glow, screen }: { icon: string; label: string; bg: string; edge: string; glow: string; screen: Screen }) => (
    <button
      type="button"
      onClick={() => {
        sfx.click();
        go(screen);
      }}
      className="tile-pop hm-tile relative flex items-center justify-center gap-[clamp(3px,1vw,10px)] px-2"
      style={
        {
          ["--tile-bg" as string]: bg,
          ["--tile-edge" as string]: edge,
          ["--tile-glow" as string]: glow,
          touchAction: "manipulation",
        } as CSSProperties
      }
    >
      <span className="pointer-events-none absolute -start-1 -top-1 opacity-[0.25]">
        <Icon name={icon} size={62} color="#fff" stroke={1.5} />
      </span>
      <span
        className="tile-sheen pointer-events-none absolute inset-y-[-40%] left-0 w-[20%]"
        style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent)" }}
      />
      <Icon name={icon} size={26} color="#fff" stroke={2.2} />
      <span className="font-display text-outline relative truncate text-[clamp(10px,3.1vh,17px)] text-white">{label}</span>
      <span className="absolute end-2 top-1/2 -translate-y-1/2 opacity-95">
        <Icon name="chevron" size={16} color="#fff" stroke={3} />
      </span>
    </button>
  );

  return (
    <div dir="ltr" className="absolute inset-0 overflow-hidden anim-fade" style={{ background: "#050912" }}>
      {/* painted arena art (the logo and the pedestal are part of the artwork) */}
      <img
        src={homeBg}
        alt=""
        draggable={false}
        className={`${LOW_END || REDUCED_MOTION ? "" : "anim-drift "}absolute inset-0 h-full w-full select-none object-cover`}
        style={{ objectPosition: "center 48%" }}
      />

      {/* drifting embers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {Array.from({ length: LOW_END || REDUCED_MOTION ? 5 : 14 }).map((_, i) => (
          <span
            key={i}
            className="ember"
            style={{
              left: `${(i * 61) % 96 + 2}%`,
              bottom: "-6vh",
              width: i % 3 === 0 ? 4 : 2.5,
              height: i % 3 === 0 ? 4 : 2.5,
              background: i % 4 === 0 ? "#ffd48a" : i % 4 === 1 ? "#d8b4fe" : "#a5f3fc",
              boxShadow: `0 0 ${i % 3 === 0 ? 10 : 6}px ${i % 4 === 0 ? "#ffb020" : "#8b5cf6"}`,
              animationDuration: `${11 + (i % 5) * 3.5}s`,
              animationDelay: `${(i % 7) * 1.6}s`,
              opacity: 0.75,
            }}
          />
        ))}
      </div>

      {/* light grade so the panels sit on top of the scene */}
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 42%, rgba(120,90,255,.04) 10%, rgba(6,10,26,.12) 58%, rgba(3,7,18,.45) 100%)" }} />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[12%]" style={{ background: "linear-gradient(180deg, rgba(3,8,20,.55), transparent)" }} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%]" style={{ background: "linear-gradient(0deg, rgba(4,9,22,.62) 4%, transparent 70%)" }} />

      <div className="safe-pad absolute inset-0 flex flex-col gap-[clamp(3px,.9vh,8px)]">
        {/* ---------------------------- top bar ---------------------------- */}
        <div className="flex shrink-0 items-stretch gap-[clamp(4px,1vw,10px)]">
          {/* player card */}
          <button
            type="button"
            onClick={() => {
              sfx.click();
              go("account");
            }}
            className="hm-panel glass-press flex items-center gap-2 rounded-[13px] px-1.5 py-[3px] text-left"
            style={{ width: "clamp(148px,20vw,245px)", touchAction: "manipulation" }}
          >
            <span className="shrink-0 overflow-hidden rounded-[9px]" style={{ boxShadow: `0 0 0 2px ${RARITY_COLOR[skin.rarity]}, 0 0 12px ${RARITY_COLOR[skin.rarity]}66` }}>
              <Avatar skinId={skin.id} size={36} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col justify-center gap-[3px]">
              <span className="flex items-center gap-1">
                <span className="max-w-[15vw] truncate text-[clamp(10px,3.1vh,16px)] font-black leading-none text-white">{save.name}</span>
                {myCreator && <CreatorBadge compact />}
              </span>
              <span className="flex items-center gap-1">
                <span className="font-display text-[clamp(8px,2.4vh,11px)] leading-none text-[#ffd34d]">Lv.{lv.level}</span>
                <span className="relative h-[clamp(5px,1.5vh,9px)] w-[clamp(44px,10vw,120px)] overflow-hidden rounded-full" style={{ background: "rgba(3,8,20,.92)", boxShadow: "inset 0 1px 2px rgba(0,0,0,.9)" }}>
                  <span
                    className="bar-grow absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${Math.round((lv.cur / lv.need) * 100)}%`, background: "linear-gradient(90deg,#f59e0b,#fde68a)", boxShadow: "0 0 10px rgba(253,224,71,.8)" }}
                  />
                </span>
              </span>
            </span>
          </button>

          {/* gear */}
          <button
            type="button"
            onClick={() => {
              sfx.click();
              go("settings");
            }}
            className="hm-panel glass-press grid shrink-0 place-items-center rounded-[12px]"
            style={{ width: "clamp(30px,8.6vh,46px)", touchAction: "manipulation" }}
          >
            <Icon name="gear" size={21} color="#e6efff" />
          </button>

          <div className="flex-1" />

          <Currency kind="coin" value={save.coins} />
          <Currency kind="gem" value={save.gems} onHold={{ arm: rootArm, drop: rootDrop }} />

          <button
            type="button"
            onClick={() => {
              sfx.click();
              setCreators(true);
            }}
            className="hm-panel glass-press relative grid shrink-0 place-items-center rounded-[12px]"
            style={{ width: "clamp(30px,8.6vh,46px)", touchAction: "manipulation" }}
          >
            <Icon name="bell" size={20} color="#e6efff" />
            <span
              className="absolute -end-1 -top-1 grid h-4 w-4 place-items-center rounded-full text-[10px] font-black text-white"
              style={{ background: "linear-gradient(180deg,#ff5f5f,#c81e1e)", border: "1px solid rgba(255,255,255,.85)", boxShadow: "0 0 8px rgba(255,60,60,.8)" }}
            >
              1
            </span>
          </button>
        </div>

        {/* ---------------------------- main row ---------------------------- */}
        <div className="flex min-h-0 flex-1 items-stretch gap-[clamp(4px,1vw,10px)]">
          {/* left rail */}
          <div className="flex w-[clamp(52px,7.6vw,96px)] shrink-0 flex-col gap-[clamp(4px,1.2vh,9px)]">
            <Rail icon="home" label={fa ? "خانه" : "Home"} active onClick={() => undefined} />
            <Rail icon="chart" label={fa ? "آمار" : "Stats"} onClick={() => go("profile")} />
            <Rail icon="trophy" label={fa ? "دستاوردها" : "Awards"} onClick={() => go("missions")} badge={achReady} />
            <Rail icon="calendar" label={fa ? "رویدادها" : "Events"} onClick={() => go("wheel")} badge={wheelReady()} />
            <Rail icon="users" label={fa ? "دوستان" : "Friends"} onClick={() => go("friends")} />
          </div>

          <div className="min-w-0 flex-1" />

          {/* ------------------------- right column ------------------------- */}
          <div className="flex w-[clamp(150px,26.4vw,300px)] shrink-0 flex-col gap-[clamp(4px,1.2vh,9px)]">
            {/* loadout */}
            <div className="hm-panel shrink-0 p-[clamp(3px,1vh,7px)]">
              <button
                type="button"
                dir="rtl"
                onClick={() => {
                  sfx.click();
                  go("characters");
                }}
                className="mb-[clamp(2px,.8vh,6px)] flex w-full items-center gap-1 text-right"
                style={{ touchAction: "manipulation" }}
              >
                <Icon name="chevron" size={13} color="#cfe0ff" stroke={2.8} />
                <span className="flex-1 truncate text-[clamp(9px,2.7vh,14px)] font-black text-white">{fa ? "شخصیت و تجهیزات" : "Character & gear"}</span>
              </button>
              <div className="grid grid-cols-4 gap-[clamp(2px,.8vh,6px)]">
                {[
                  { node: <Avatar skinId={skin.id} size={44} />, screen: "characters" as Screen, gold: true },
                  { node: <WeaponArt id={getWeapon(save.weapon).id} className="h-[70%] w-[88%]" />, screen: "weapons" as Screen, gold: false },
                  { node: <SwordArt className="h-[76%] w-[76%] drop-shadow-[0_3px_5px_rgba(0,0,0,.65)]" />, screen: "weapons" as Screen, gold: false },
                  { node: <ShirtArt className="h-[74%] w-[80%] drop-shadow-[0_3px_5px_rgba(0,0,0,.6)]" />, screen: "characters" as Screen, gold: false },
                ].map((s, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      go(s.screen);
                    }}
                    className={`hm-slot relative grid aspect-square place-items-center overflow-hidden ${s.gold ? "hm-slot--gold" : ""}`}
                    style={{ touchAction: "manipulation" }}
                  >
                    {s.node}
                  </button>
                ))}
              </div>
            </div>

            {/* special event */}
            <button
              type="button"
              onClick={() => {
                sfx.click();
                go("wheel");
              }}
              className="glass-press relative flex min-h-0 flex-1 items-stretch overflow-hidden rounded-[14px]"
              style={{
                border: "1.5px solid rgba(248,113,113,.8)",
                background: "linear-gradient(90deg,#2a0508,#16040a)",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,.16), 0 0 20px rgba(248,113,113,.32), 0 8px 18px rgba(2,6,20,.55)",
                touchAction: "manipulation",
              }}
            >
              <img src={eventRed} alt="" draggable={false} className="absolute inset-0 h-full w-full select-none object-cover object-[38%_center]" />
              <span className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(90deg, rgba(28,4,6,.05) 0%, rgba(24,4,6,.45) 44%, rgba(20,3,5,.94) 100%)" }} />
              <span className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at 18% 100%, rgba(255,60,40,.25), transparent 62%)" }} />
              <span dir="rtl" className="relative flex min-w-0 flex-1 flex-col justify-center gap-[2px] pe-1.5 text-right">
                <span className="flex items-center justify-end gap-1">
                  <span className="truncate text-[clamp(10px,3vh,15px)] font-black text-white">{fa ? "رویداد ویژه" : "Special event"}</span>
                  <Icon name="chevron" size={14} color="#fca5a5" stroke={2.8} />
                </span>
                <span className="flex items-center justify-end gap-1 text-[clamp(7px,2.2vh,10px)] font-bold text-[#fecaca]">
                  <Icon name="clock" size={10} color="#fca5a5" /> {fa ? "تا پایان: ۷ روز دیگر" : "ends in 7 days"}
                </span>
              </span>
            </button>

            {/* season progress */}
            <button
              type="button"
              dir="rtl"
              onClick={() => {
                sfx.click();
                go("board");
              }}
              className="hm-panel glass-press flex shrink-0 flex-col gap-[3px] p-[clamp(3px,1vh,7px)] text-right"
              style={{ touchAction: "manipulation" }}
            >
              <span className="flex items-center gap-1">
                <Icon name="chevron" size={12} color="#cfe0ff" stroke={2.8} />
                <span className="flex-1 truncate text-[clamp(9px,2.7vh,13px)] font-black text-white">{fa ? "پیشرفت فصل" : "Season progress"}</span>
                <Icon name="crown" size={14} fill color="#ffd34d" />
              </span>
              <span className="flex items-center gap-[clamp(3px,1vh,7px)]">
                <span
                  className="font-display grid shrink-0 place-items-center text-[#3d2200]"
                  style={{
                    width: "clamp(22px,6.2vh,32px)",
                    height: "clamp(22px,6.2vh,32px)",
                    background: "linear-gradient(180deg,#ffe27a,#e8a90c)",
                    clipPath: "polygon(50% 0,93% 25%,93% 75%,50% 100%,7% 75%,7% 25%)",
                    fontSize: "clamp(10px,3vh,15px)",
                    textShadow: "0 1px 0 rgba(255,255,255,.55)",
                  }}
                >
                  {lv.level}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                  <span className="text-[clamp(7px,2.1vh,10px)] font-extrabold leading-none text-[#ffe9a0]">
                    XP {Math.round(lv.cur)} / {Math.round(lv.need)}
                  </span>
                  <span className="relative h-[clamp(5px,1.6vh,9px)] overflow-hidden rounded-full" style={{ background: "rgba(3,8,20,.92)", boxShadow: "inset 0 1px 2px rgba(0,0,0,.9)" }}>
                    <span className="bar-grow absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.round((lv.cur / lv.need) * 100)}%`, background: "linear-gradient(90deg,#f59e0b,#fde68a)", boxShadow: "0 0 10px rgba(253,224,71,.8)" }} />
                  </span>
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* ------------------------- four big tiles ------------------------- */}
        <div className="grid shrink-0 grid-cols-4 gap-[clamp(6px,1.8vh,14px)]" style={{ height: "clamp(44px,13.2vh,78px)" }}>
          <BigTile icon="gear" label={fa ? "تنظیمات" : "Settings"} bg="linear-gradient(180deg,#b06bff 0%,#8b3ff0 42%,#56209c 100%)" edge="rgba(216,180,254,.95)" glow="rgba(168,85,247,.75)" screen="settings" />
          <BigTile icon="cart" label={fa ? "فروشگاه" : "Shop"} bg="linear-gradient(180deg,#3ee8ff 0%,#0ea5c9 45%,#0a6277 100%)" edge="rgba(165,243,252,.95)" glow="rgba(34,211,238,.7)" screen="shop" />
          <BigTile icon="trophy" label={fa ? "ماموریت‌ها" : "Missions"} bg="linear-gradient(180deg,#5cff9a 0%,#16c25c 45%,#0a6b3a 100%)" edge="rgba(187,247,208,.95)" glow="rgba(52,211,153,.7)" screen="missions" />
          <BigTile icon="target" label={fa ? "حالت‌های بازی" : "Game modes"} bg="linear-gradient(180deg,#ffc46b 0%,#f97316 45%,#a34208 100%)" edge="rgba(254,215,170,.95)" glow="rgba(251,146,60,.7)" screen="play" />
        </div>

        {/* ------------------------- footer ------------------------- */}
        <div className="hm-panel flex shrink-0 items-center gap-2 rounded-[11px] px-2" style={{ height: "clamp(20px,5.6vh,32px)" }}>
          <span
            className="grid shrink-0 place-items-center rounded-full"
            style={{ width: "clamp(14px,4vh,20px)", height: "clamp(14px,4vh,20px)", background: "rgba(126,164,255,.22)", border: "1px solid rgba(146,178,255,.6)" }}
          >
            <Icon name="info" size={10} color="#dbeafe" />
          </span>
          <span dir="rtl" className="min-w-0 flex-1 overflow-hidden">
            <span className="block truncate text-[clamp(8px,2.3vh,11px)] font-bold text-white/90">
              {fa ? "به دنیای Raven خوش آمدید!" : "Welcome to the world of Raven!"}
            </span>
          </span>
          <span className="shrink-0 text-[clamp(8px,2.3vh,11px)] text-white/25">|</span>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              go("friends");
            }}
            className="flex shrink-0 items-center gap-1 rounded-full px-1.5 py-[1px]"
            style={{ background: "rgba(74,222,128,.18)", border: "1px solid rgba(74,222,128,.55)", boxShadow: "0 0 12px rgba(74,222,128,.25)", touchAction: "manipulation" }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: "#4ade80", boxShadow: "0 0 6px #4ade80" }} />
            <span className="text-[clamp(8px,2.3vh,11px)] font-black text-[#bbf7d0]">{fa ? "آنلاین دوستان" : "friends online"}</span>
            <span className="text-[clamp(8px,2.3vh,11px)] font-black text-[#86efac]" dir="ltr">{onlineFriends ?? 1}</span>
          </button>
          <span className="shrink-0 text-[clamp(6px,1.7vh,9px)] font-bold tracking-[0.18em] text-white/25" dir="ltr">{BUILD_TAG}</span>
        </div>
      </div>

      {/* ------------------------------ hero stage ------------------------------ */}
      <div className="pointer-events-none absolute inset-0">
        {/* the hero stands on the pedestal that is painted into the artwork */}
        <div className="absolute" style={{ left: "47.2%", width: "17.5%", top: "22%", bottom: "41%" }}>
          <CharacterPreview skin={skin} accent="#a855f7" platform={false} paused={covered} drop={0.106} className="absolute inset-0" />
        </div>

        {/* long-press hotspot over the baked wordmark opens the developer panel */}
        <div
          className="pointer-events-auto absolute"
          style={{ left: "13%", top: "15%", width: "35%", height: "19%", touchAction: "manipulation", WebkitTouchCallout: "none" } as CSSProperties}
          onPointerDown={holdArm}
          onPointerUp={holdDrop}
          onPointerLeave={holdDrop}
          onPointerCancel={holdDrop}
          onContextMenu={(e) => e.preventDefault()}
          aria-hidden
        />

        {/* the golden play plate under the wordmark */}
        <button
          type="button"
          onClick={() => {
            sfx.click();
            go("play");
          }}
          className="pointer-events-auto absolute flex items-center justify-center active:translate-y-[2px]"
          style={{ left: "15.4%", top: "32.5%", width: "30.2%", height: "13.4vh", touchAction: "manipulation" }}
        >
          <span
            aria-hidden
            className="absolute inset-x-[-1%] -bottom-[6px] top-[5px]"
            style={{
              background: "linear-gradient(180deg,#7a4300 0%,#3a1e00 55%,#150a00 100%)",
              clipPath: "polygon(2.5% 0,100% 0,97% 100%,0 100%)",
              boxShadow: "0 12px 24px rgba(0,0,0,.7), 0 0 26px rgba(255,150,20,.45)",
            }}
          />
          <span className="cta-gold absolute inset-0" style={{ clipPath: "polygon(2.5% 0,100% 0,97% 100%,0 100%)", boxShadow: "none" }} />
          <span className="relative flex w-full items-center justify-center gap-[clamp(6px,1.6vw,16px)]">
            <span
              className="grid shrink-0 place-items-center rounded-full"
              style={{
                width: "clamp(24px,7.4vh,42px)",
                height: "clamp(24px,7.4vh,42px)",
                background: "radial-gradient(circle at 35% 28%, #fffdf2, #ffe9a8 62%, #f0b429)",
                boxShadow: "0 3px 0 rgba(120,60,0,.55), inset 0 1px 0 rgba(255,255,255,.95)",
              }}
            >
              <IconPlay size={20} />
            </span>
            <span
              className="font-display"
              style={{ fontSize: "clamp(15px,5.4vh,36px)", color: "#4a2600", textShadow: "0 1px 0 rgba(255,248,214,.75), 0 -1px 0 rgba(96,48,0,.45)" }}
            >
              {fa ? "شروع بازی" : "START GAME"}
            </span>
            <Icon name="chevron" size={22} color="#5b2f00" stroke={3.4} />
          </span>
        </button>

        {/* multiplayer + ranking, kept next to the primary action */}
        <div className="absolute flex gap-[1.4%]" style={{ left: "15.6%", top: "47.2%", width: "30%", height: "5.6vh" }}>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              go("online");
            }}
            className="pointer-events-auto flex flex-1 items-center justify-center gap-1.5 rounded-full"
            style={{
              background: "linear-gradient(180deg,#22b8d8 0%,#0f7d99 55%,#0b4f63 100%)",
              border: "1.5px solid rgba(165,243,252,.9)",
              boxShadow: "inset 0 2px 0 rgba(255,255,255,.45), 0 0 18px rgba(34,211,238,.55), 0 6px 12px rgba(2,6,20,.5)",
              touchAction: "manipulation",
            }}
          >
            <Icon name="users" size={17} color="#ffffff" stroke={2.4} />
            <span className="font-display text-outline text-[clamp(9px,2.9vh,15px)] text-white">{fa ? "چندنفره" : "Multiplayer"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              go("board");
            }}
            className="pointer-events-auto flex flex-1 items-center justify-center gap-1.5 rounded-full"
            style={{
              background: "linear-gradient(180deg,#ffd766 0%,#e5a41a 52%,#a2650a 100%)",
              border: "1.5px solid rgba(255,236,170,.95)",
              boxShadow: "inset 0 2px 0 rgba(255,255,255,.6), 0 0 18px rgba(245,197,66,.55), 0 6px 12px rgba(2,6,20,.5)",
              touchAction: "manipulation",
            }}
          >
            <Icon name="trophy" size={17} color="#4a2600" stroke={2.4} />
            <span className="font-display text-[clamp(9px,2.9vh,15px)]" style={{ color: "#4a2600", textShadow: "0 1px 0 rgba(255,248,214,.6)" }}>
              {fa ? "رتبه‌بندی" : "Ranking"}
            </span>
          </button>
        </div>
      </div>

      {askName && <NameModal onDone={() => setAskName(false)} />}
      {admin && <AdminPanel onClose={() => setAdmin(false)} />}
      {rootConsole && <AdminConsole onClose={() => setRootConsole(false)} />}
      {creators && <CreatorsModal onClose={() => setCreators(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* profile & records                                                   */
/* ------------------------------------------------------------------ */
export function ProfileScreen({ back }: { back: () => void }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const myCreator = useIsCreator(save.name);
  const lv = levelInfo(save.xp);
  const st = save.stats;
  const skin = getSkin(save.skin);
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
  return (
    <ScreenFrame title={t("prof.title")} onBack={back}>
      <div className="scroll-y flex h-full flex-col gap-2 pe-0.5">
        {/* hero banner */}
        <Panel className="shrink-0">
          <div className="relative">
            <img src={showcaseBg} alt="" draggable={false} className="h-[clamp(58px,16vh,104px)] w-full object-cover" style={{ objectPosition: "50% 38%" }} />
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
                  {rec === undefined ? "—" : m.id === "speed" ? `${rec}s` : m.id === "br" ? (rec ? <Icon name="crown" size={13} fill color={m.color} /> : "—") : rec}
                </span>
                {lower && <span className="text-[8px] font-black text-white/35">s</span>}
              </div>
            );
          })}
        </div>
        <div className="pb-1 text-center text-[10px] font-bold text-white/35">{t("prof.hint")}</div>
      </div>
    </ScreenFrame>
  );
}

