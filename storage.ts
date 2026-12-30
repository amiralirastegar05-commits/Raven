import {isRoyale} from "./modes";
import {isMelee} from "./weapons";
import {LOW_END} from "./perf";
import { sanitizeAttachments } from "./attachments";
import { useSyncExternalStore } from "react";
import { FREE_WEAPONS,WEAPONS } from "./weapons";
import { asMode, type MatchMode } from "./modes";
import { CUSTOM_DEFAULT, CUSTOM_ID, setCustomSkin, type CustomSkinCfg } from "./skins";
import { DEFAULT_COS, sanitizeCosmetics, type Cosmetics } from "./cosmetics";

export type Quality = "low" | "medium" | "high" | "ultra";

/* ------------------------------------------------------------------ */
/* on-screen control layout                                            */
/* ------------------------------------------------------------------ */
/** the buttons the player may drag around and resize */
export type ControlId =
  | "fire"
  | "aim"
  | "jump"
  | "nade"
  | "slide"
  | "prone"
  | "dance"
  /* the gear buttons that used to live behind a sheet: now they are ordinary
     controls, so they can be dragged, resized or hidden like the rest */
  | "leanL"
  | "leanR"
  | "inspect"
  | "nadeType"
  | "heal"
  | "gas"
  | "brake"
  | "steerL"
  | "steerR";

/** x/y are the centre of the button as a fraction of the screen (0..1) */
export interface BtnBox {
  x: number;
  y: number;
  /** multiplier on top of controlScale */
  size: number;
}

/** reference diameter in px at controlScale = 1 */
export const CONTROL_BASE: Record<ControlId, number> = {
  fire: 92, aim: 62, jump: 72, nade: 62, slide: 58, prone: 58, dance: 54,
  leanL: 54, leanR: 54, inspect: 50, nadeType: 54, heal: 50,
  gas: 78, brake: 62, steerL: 62, steerR: 62,
};

export const CONTROL_LABEL: Record<ControlId, { en: string; fa: string }> = {
  fire: { en: "Fire", fa: "شلیک" },
  aim: { en: "Scope", fa: "زوم" },
  jump: { en: "Jump", fa: "پرش" },
  nade: { en: "Grenade", fa: "نارنجک" },
  slide: { en: "Slide", fa: "سرخوردن" },
  prone: { en: "Down", fa: "دراز کشیدن" },
  dance: { en: "Dance", fa: "رقص" },
  leanL: { en: "Lean left", fa: "خم چپ" },
  leanR: { en: "Lean right", fa: "خم راست" },
  inspect: { en: "Inspect", fa: "بررسی" },
  nadeType: { en: "Grenade type", fa: "نوع نارنجک" },
  heal: { en: "Heal kit", fa: "کیت درمان" },
  gas: { en: "Gas", fa: "گاز" },
  brake: { en: "Brake", fa: "ترمز" },
  steerL: { en: "Steer left", fa: "فرمان چپ" },
  steerR: { en: "Steer right", fa: "فرمان راست" },
};

export const CONTROL_IDS: ControlId[] = [
  "fire", "aim", "jump", "nade", "slide", "dance",
  "leanL", "leanR", "inspect", "nadeType", "heal",
  "gas", "brake", "steerL", "steerR",
];

/** right-handed defaults, mirrored for left-handed players */
function baseLayout(s: Settings): Record<ControlId, BtnBox> {
  const mirror = s.leftHanded === true ? (x: number) => 1 - x : (x: number) => x;
  return {
    fire: { x: mirror(0.84) + (s.padX || 0) / 100, y: 0.74 + (s.padY || 0) / 100, size: 1 },
    aim: { x: mirror(0.69) + (s.padX || 0) / 100, y: 0.80 + (s.padY || 0) / 100, size: 0.68 },
    nade: { x: mirror(0.92) + (s.padX || 0) / 100, y: 0.56 + (s.padY || 0) / 100, size: 0.68 },
    jump: { x: mirror(0.91) + (s.padX || 0) / 100, y: 0.90 + (s.padY || 0) / 100, size: 0.78 },
    slide: { x: mirror(0.78) + (s.padX || 0) / 100, y: 0.88 + (s.padY || 0) / 100, size: 0.66 },
    prone: { x: mirror(0.63) + (s.padX || 0) / 100, y: 0.92 + (s.padY || 0) / 100, size: 0.6 },
    dance: { x: mirror(0.92) + (s.padX || 0) / 100, y: 0.40 + (s.padY || 0) / 100, size: 0.7 },
    /* a quiet column down the free edge: the top band belongs to the score chip
       and the map, so these no longer sit on either of them */
    leanL: { x: mirror(0.062) + (s.padX || 0) / 100, y: 0.30 + (s.padY || 0) / 100, size: 0.5 },
    leanR: { x: mirror(0.062) + (s.padX || 0) / 100, y: 0.375 + (s.padY || 0) / 100, size: 0.5 },
    inspect: { x: mirror(0.062) + (s.padX || 0) / 100, y: 0.45 + (s.padY || 0) / 100, size: 0.48 },
    nadeType: { x: mirror(0.062) + (s.padX || 0) / 100, y: 0.525 + (s.padY || 0) / 100, size: 0.52 },
    heal: { x: mirror(0.062) + (s.padX || 0) / 100, y: 0.60 + (s.padY || 0) / 100, size: 0.48 },
    /* the driving pad only shows up behind a wheel, and it has its own corners
       so a thumb never has to leave the trigger to steer */
    gas: { x: mirror(0.90) + (s.padX || 0) / 100, y: 0.60 + (s.padY || 0) / 100, size: 0.72 },
    brake: { x: mirror(0.74) + (s.padX || 0) / 100, y: 0.68 + (s.padY || 0) / 100, size: 0.62 },
    steerL: { x: mirror(0.28) + (s.padX || 0) / 100, y: 0.66 + (s.padY || 0) / 100, size: 0.66 },
    steerR: { x: mirror(0.42) + (s.padX || 0) / 100, y: 0.66 + (s.padY || 0) / 100, size: 0.66 },
  };
}

const clampBox = (b: BtnBox): BtnBox => ({
  x: Math.max(0.06, Math.min(0.94, b.x)),
  y: Math.max(0.08, Math.min(0.92, b.y)),
  size: Math.max(0.55, Math.min(1.9, b.size)),
});

/** the boxes actually used on screen: saved layout merged over the defaults */
export function controlLayout(s: Settings): Record<ControlId, BtnBox> {
  const base = baseLayout(s);
  const saved = s.layout || {};
  const out = {} as Record<ControlId, BtnBox>;
  for (const id of CONTROL_IDS) {
    const b = saved[id];
    out[id] = clampBox(b && Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.size) ? { x: b.x, y: b.y, size: b.size } : base[id]);
  }
  return out;
}

/** controls the player switched off in the layout editor */
export function controlHidden(s: Settings, id: ControlId): boolean {
  return (s.hiddenControls || []).includes(id);
}
export function setControlHidden(id: ControlId, off: boolean) {
  const s = getSave().settings;
  const next = (s.hiddenControls || []).filter((x) => x !== id && CONTROL_IDS.includes(x));
  updateSave({ settings: { ...s, hiddenControls: off ? [...next, id] : next } });
}

/** px diameter for a control at the current control scale */
export function controlSize(s: Settings, id: ControlId): number {
  return CONTROL_BASE[id] * controlLayout(s)[id].size * (s.controlScale || 1);
}
/* ------------------------------------------------------------------ */
/* input: one command set, three devices                               */
/* ------------------------------------------------------------------ */
/** how the player drives the match; touch is the default and never changes */
export type ControlMode = "touch" | "gamepad" | "kbm";

/**
 * Every device — thumb, pad or keyboard — ends up as one of these commands, so the
 * engine only ever sees a single vocabulary (see input.ts / commands.ts).
 */
export type InputAction =
  | "moveF" | "moveB" | "moveL" | "moveR"
  | "fire" | "aim" | "jump" | "sprint" | "crouch" | "prone" | "slide"
  | "reload" | "interact" | "grenade" | "dance" | "inspect" | "heal"
  | "nadeType" | "nv" | "leanL" | "leanR" | "thirdPerson" | "power" | "swap"
  | "map" | "pause";

export const INPUT_ACTIONS: InputAction[] = [
  "moveF", "moveB", "moveL", "moveR",
  "fire", "aim", "jump", "sprint", "crouch", "prone", "slide",
  "reload", "interact", "grenade", "dance", "inspect", "heal",
  "nadeType", "nv", "leanL", "leanR", "thirdPerson", "power", "swap",
  "map", "pause",
];

/** the four actions a keyboard can hold as a direction; everything else is a tap or a hold */
export const MOVE_ACTIONS: InputAction[] = ["moveF", "moveB", "moveL", "moveR"];

export type Difficulty = "easy" | "normal" | "hard" | "nightmare";
export type Lang = "fa" | "en";

export interface Settings {
  sensitivity: number; // 0.3 - 2.0
  volume: number; // 0 - 1
  quality: Quality;
  invertY: boolean;
  controlScale: number; // 0.7 - 1.5
  aimAssist: boolean;
  ambient: boolean;
  showFps: boolean;
  /** punchy saturated colour grade */
  vivid: boolean;
  /** soft corner vignette overlay during combat */
  vignette?: boolean;
  /** scope lens tint preset id (see lens.ts) */
  lens: string;
  /** touch buttons: horizontal / vertical nudge in % of the screen */
  padX: number;
  padY: number;
  /** mirror the action buttons to the left side */
  leftHanded: boolean;
  /** how fast the camera turns while scoped (0.4 - 1.8) */
  scopeSens: number;
  /** tap scope once to stay zoomed instead of holding it */
  aimToggle: boolean;
  /** free-form button placement from the layout editor (empty = defaults) */
  layout: Partial<Record<ControlId, BtnBox>>;
  /** controls switched off in the layout editor */
  hiddenControls?: ControlId[];
  /** opacity of the on-screen touch buttons (0.35 - 1) */
  hudOpacity?: number;
  /** touch / gamepad / keyboard+mouse — "touch" is the factory default */
  controlMode?: ControlMode;
  /** keyboard + mouse codes per command (KeyboardEvent.code, or "Mouse0".."Mouse4") */
  keyBind?: Partial<Record<InputAction, string>>;
  /** gamepad button index per command (standard mapping) */
  padBind?: Partial<Record<InputAction, number>>;
  /** right stick look speed multiplier for the pad */
  padLook?: number;
  /** mouse look multiplier on top of the shared sensitivity */
  mouseSense?: number;
}

export interface Stats {
  kills: number;
  deaths: number;
  matches: number;
  wins: number;
  bestStreak: number;
  headshots: number;
}

export interface StormData {
 classicBR?:boolean; xlDrop?:{x:number,z:number}|null; xlRole?:number;
 size?:1|2|4; drop?:{x:number,z:number}|null; checkin?:string;days?:number;prestige?:number;clan?:string;accessory?:number;mastery?:Record<string,number>;evolution?:Record<string,number>; lobby?:number; frame?:number; spin?:string; spinAt?:number;
 week?:string; claims?:number[]; wins?:number; kills?:number; runs?:number; blackout?:number;
 scale?:number; shadows?:boolean; shake?:boolean; grip?:boolean; barrel?:boolean; magazine?:boolean;
 /** creator channels already claimed (url -> 1) */
 channels?: Record<string, number>;
 /** gift codes already redeemed on this device (code -> true) */
 giftCodes?: Record<string, string>;
 /** when the lobby asked for a Myket rating — the ask happens once, ever */
 rateAsk?: number;
  /** the player opened the Myket review page */
  rated?: number;
  /** last time the floating "join the channel" card popped up */
  joinNudge?: number;
  /** the player tapped «دیگه نشونم نده» — the card never comes back */
  joinNudgeOff?: number;
 qBump?: number;
}
export interface SaveData {
 storm: StormData;
  name: string;
  nameSet: boolean;
  coins: number;
  /** premium currency: hard to earn, used for the best cosmetics */
  gems: number;
  xp: number;
  unlocked: string[];
  skin: string;
  map: string;
  duration: number; // seconds
  difficulty: Difficulty;
  /** free-for-all or team deathmatch */
  mode: MatchMode;
  /** the personal skin: palette + optional uploaded face */
  custom: CustomSkinCfg;
  /** emotes owned and the one that is worn */
  dances: string[];
  dance: string;
  /** cosmetic weapon finish per weapon id */
  finishes: Record<string, string>;
  /** scope / charm / sticker bolted to each rifle */
  attachments: Record<string, import("./attachments").AttachmentSet>;
  weapon: string;
  /** the rifle you flick to with the swap button mid-match */
  secondary: string;
  /** sniper rifles owned by the player */
  weapons: string[];
  /** upgrade tier per weapon id, 1..WEAPON_MAX_LEVEL */
  weaponLevels: Record<string, number>;
  lang: Lang;
  /** true once the player picked a language manually */
  langSet: boolean;
  botCount: number;
  lastDaily: number;
  /** the moment of the last wheel spin: a second gate next to `wheelDay` */
  wheelAt?: number;
  settings: Settings;
  stats: Stats;
  /** battle-pass card expiry (0 = not owned) */
  pass: number;
  night?: { tiers:number[]; crates:number; opened:number; music?:boolean; rating:number; lastPoints:number; bonus?:number };
  /** daily missions: the local day they belong to, progress and claimed ids */
  daily: { day: string; progress: Record<string, number>; claimed: string[] };
  /** ids of achievement rewards already claimed */
  achieved: string[];
  /** local day the free wheel was last spun */
  wheelDay: string;
  /** personal best per mode: kills, waves, seconds, deliveries … */
  records: Record<string, number>;
  /** camera: play the match from behind the shoulder */
  thirdPerson: boolean;
  /** hat / mask / backpack worn over the skin */
  cos: Cosmetics;
  /** stamp of the last forced wallet pushed by the senior console */
  rootApplied?: number;
  /** forced wallet stamp published by the senior console (preserved across devices) */
  rootStamp?: number;
  /** last successfully synced wallet snapshot (enables delta merge on spend) */
  walletBase?: { coins: number; gems: number };
  /** when each equipped cosmetic was last changed (ms). The newest pick wins
      across devices instead of "whatever this phone had" — that was why a
      skin bought on one device never appeared on the other one. */
  equipStamps?: Record<string, number>;
  /** pending local edits that still have to reach the account */
  syncDirty?: number;
}

const KEY = "blockstrike.save.v1";

function defaults(): SaveData {
  return {
    storm:{}, name: "Player" + Math.floor(1000 + Math.random() * 9000),
    nameSet: false,
    coins: 250,
    gems: 120,
    xp: 0,
    unlocked: ["arvand","rookie","glacier","novaops"],
    skin: "novaops",
    map: "neocity",
    duration: 120,
    difficulty: "normal",
    mode: "blackout",
    custom: { ...CUSTOM_DEFAULT },
    dances: ["classic"],
    dance: "classic",
    finishes: {},
    attachments: {},
    thirdPerson: false,
    weapon: "atlas",
    secondary: "knife",
    weapons: [...FREE_WEAPONS],
    weaponLevels: {},
    lang: "fa",
    langSet: false,
    botCount: 7,
    lastDaily: 0,
    settings: {
      sensitivity: 1,
      volume: 0.8,
      quality: LOW_END?"low":"high",
      invertY: false,
      controlScale: 1,
      aimAssist: true,
      ambient: true,
      showFps: false,
      vivid: true,
      vignette: true,
      lens: "clear",
      padX: 0,
      padY: 0,
      leftHanded: false,
      scopeSens: 1,
      aimToggle: false,
      layout: {},
      /* the lean / inspect / grenade-type / heal column used to sit on top of
         the weapon switch buttons; it starts hidden and can be brought back
         from the layout editor */
      hiddenControls: ["leanL", "leanR", "inspect", "nadeType", "heal"],
      hudOpacity: 1,
      controlMode: "touch",
      padLook: 1,
      mouseSense: 1,
    },
    stats: { kills: 0, deaths: 0, matches: 0, wins: 0, bestStreak: 0, headshots: 0 },
    pass: 0,
    daily: { day: "", progress: {}, claimed: [] },
    achieved: [],
    wheelDay: "",
    wheelAt: 0,
    records: {},
    cos: { ...DEFAULT_COS },
  };
}

function load(): SaveData {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const p = JSON.parse(raw);
    if(!WEAPONS.some(w=>w.id===p.weapon)||isMelee(p.weapon))p.weapon="atlas";
    if(!isMelee(p.secondary)||!p.weapons?.includes(p.secondary))p.secondary="knife";
    if(p.storm)delete p.storm.pet;
    /* one-time visual upgrade for saves made before the quality pass */
    if(p.storm&&typeof p.storm==="object"){
      if(!p.storm.qBump){
        p.storm.qBump=1;
        const cur=p.settings?.quality;
        if(cur==="medium"||cur==="low")p.settings={...(p.settings||{}),quality:LOW_END?"low":"high"};
      }
    }
    if(Array.isArray(p.unlocked))p.unlocked.push("arvand");
    if(p.skin==="watch")p.skin="arvand";
    if(Array.isArray(p.weapons))p.weapons=p.weapons.filter((id:string)=>WEAPONS.some(w=>w.id===id));
    const known=Object.fromEntries(Object.keys(d).filter(key=>Object.prototype.hasOwnProperty.call(p,key)).map(key=>[key,p[key]]));
    return {
      ...d,
      ...known,
      storm:p.storm||{},
      night:p.night&&Array.isArray(p.night.tiers)?p.night:undefined,
      settings: sanitizeSettings(d.settings, p.settings),
      stats: { ...d.stats, ...(p.stats || {}) },
      records: { ...d.records, ...(p.records || {}) },
      gems: Number.isFinite(p.gems) ? Math.max(0, Math.round(p.gems)) : d.gems,
      pass: Number.isFinite(p.pass) ? p.pass : 0,
      daily: p.daily && typeof p.daily === "object" ? { day: String(p.daily.day || ""), progress: p.daily.progress || {}, claimed: Array.isArray(p.daily.claimed) ? p.daily.claimed : [] } : d.daily,
      achieved: Array.isArray(p.achieved) ? p.achieved.filter((x: unknown) => typeof x === "string") : d.achieved,
      wheelDay: typeof p.wheelDay === "string" ? p.wheelDay : "",
      wheelAt: typeof p.wheelAt === "number" && Number.isFinite(p.wheelAt) ? p.wheelAt : 0,
      thirdPerson: p.thirdPerson === true,
      rootApplied: typeof p.rootApplied === "number" && Number.isFinite(p.rootApplied) ? p.rootApplied : undefined,
      rootStamp: typeof p.rootStamp === "number" && Number.isFinite(p.rootStamp) ? p.rootStamp : undefined,
      walletBase:
        p.walletBase && typeof p.walletBase === "object" && Number.isFinite(p.walletBase.coins) && Number.isFinite(p.walletBase.gems)
          ? { coins: Math.max(0, Math.round(p.walletBase.coins)), gems: Math.max(0, Math.round(p.walletBase.gems)) }
          : undefined,
      cos: sanitizeCosmetics(p.cos),
      unlocked: Array.isArray(p.unlocked) && p.unlocked.length ? Array.from(new Set(["rookie", "glacier", "novaops", ...p.unlocked])) : d.unlocked,
      // the cloud map was removed: migrate those saves to the default map
      map: isRoyale(p.mode)?"island":typeof p.map === "string" && p.map !== "island" && p.map !== "sky" ? p.map : d.map,
      weapons: Array.from(new Set<string>([...FREE_WEAPONS, ...(Array.isArray(p.weapons) ? p.weapons.filter((w: unknown) => typeof w === "string") : [])])),
      weapon: (Array.isArray(p.weapons) ? p.weapons : FREE_WEAPONS).includes(p.weapon) || FREE_WEAPONS.includes(p.weapon) ? p.weapon : d.weapon,
      secondary: typeof p.secondary === "string" && p.secondary ? p.secondary : d.secondary,
      // Use Persian for new profiles and keep the saved language on update
      lang: p.langSet && p.lang === "en" ? "en" : "fa",
      langSet: !!p.langSet,
      mode: asMode(p.mode),
      finishes: p.finishes && typeof p.finishes === "object" ? p.finishes : {},
      attachments: sanitizeAttachments(p.attachments),
      custom: { ...d.custom, ...(p.custom && typeof p.custom === "object" ? p.custom : {}) },
      dances: Array.isArray(p.dances) ? Array.from(new Set(["classic", ...p.dances.filter((d: unknown) => typeof d === "string")])) : d.dances,
      dance: typeof p.dance === "string" ? p.dance : d.dance,
      weaponLevels: p.weaponLevels && typeof p.weaponLevels === "object" ? p.weaponLevels : {},
    };
  } catch {
    return d;
  }
}

let state: SaveData = load();
setCustomSkin(state.custom);
/* the studio is a paid maker now (diamonds only), so it is not handed out for
   free any more — it is bought once and the studio stays open afterwards */
const listeners = new Set<() => void>();
const localListeners = new Set<() => void>();

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable */
  }
}

export function getSave(): SaveData {
  return state;
}

const EQUIP_KEYS = ["skin", "weapon", "secondary", "dance"] as const;

export function updateSave(patch: Partial<SaveData>, opts?: { fromSync?: boolean }) {
  /* remember when a cosmetic was put on: the merge needs to know which device
     made the newest choice, values alone cannot tell */
  const stamps: Record<string, number> = { ...(state.equipStamps || {}) };
  let stamped = false;
  for (const k of EQUIP_KEYS) {
    const next = patch[k];
    if (typeof next === "string" && next !== (state as unknown as Record<string, unknown>)[k]) {
      stamps[k] = Date.now();
      stamped = true;
    }
  }
  state = { ...state, ...patch, ...(stamped ? { equipStamps: stamps } : null) };
  if (!opts?.fromSync) state.syncDirty = Date.now();
  if (patch.custom) setCustomSkin(state.custom);
  persist();
  listeners.forEach((l) => l());
  if (!opts?.fromSync) localListeners.forEach((l) => l());
}

/** listen only to genuine local edits (excludes merges written back by cloud sync) */
export function subscribeLocal(cb: () => void) {
  localListeners.add(cb);
  return () => {
    localListeners.delete(cb);
  };
}

/** keeps an old save (or a hand-edited one) on a control mode the game knows */
function sanitizeSettings(base: Settings, saved: Partial<Settings> | undefined): Settings {
  const out: Settings = { ...base, ...(saved || {}) };
  if (out.controlMode !== "touch" && out.controlMode !== "gamepad" && out.controlMode !== "kbm") out.controlMode = "touch";
  out.padLook = clampNum(out.padLook, 0.4, 2.5, 1);
  out.hudOpacity = clampNum(out.hudOpacity, 0.35, 1, 1);
  out.hiddenControls = (Array.isArray(out.hiddenControls) ? out.hiddenControls : []).filter(
    (id): id is ControlId => CONTROL_IDS.includes(id as ControlId),
  );
  out.mouseSense = clampNum(out.mouseSense, 0.3, 3, 1);
  const key = { ...(out.keyBind || {}) };
  for (const a of INPUT_ACTIONS) if (typeof key[a] !== "string" || !key[a]) delete key[a];
  out.keyBind = key;
  const pad = { ...(out.padBind || {}) };
  for (const a of INPUT_ACTIONS) {
    const v = pad[a];
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 19) delete pad[a];
  }
  out.padBind = pad;
  return out;
}

/** hoisted on purpose: load() runs while this module is still being evaluated */
function clampNum(v: unknown, lo: number, hi: number, fallback: number) {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
}

/** settings-only edit that does not disturb coins, skins or stats */
export function setControlMode(mode: ControlMode) {
  updateSettings({ controlMode: mode });
}

export function updateSettings(patch: Partial<Settings>) {
  updateSave({ settings: { ...state.settings, ...patch } });
}

/** settings only — coins, weapons, skins and stats are untouched */
export function resetSettings() {
  updateSave({ settings: { ...defaults().settings } });
}

/* ---------------- weapon upgrades ---------------- */
export const WEAPON_MAX_LEVEL = 5;
/** price of going from level n to n+1 (index 0 = 1 -> 2) */
export const UPGRADE_COST = [7500, 20000, 50000, 110000];

export function weaponLevel(id: string): number {
  const n = state.weaponLevels?.[id];
  return Math.max(1, Math.min(WEAPON_MAX_LEVEL, Number.isFinite(n) ? (n as number) : 1));
}

export function upgradeCost(id: string): number {
  const lv = weaponLevel(id);
  return lv >= WEAPON_MAX_LEVEL ? 0 : UPGRADE_COST[lv - 1];
}

/** spend coins to raise a weapon one tier; returns true on success */
export function upgradeWeapon(id: string): boolean {
  const lv = weaponLevel(id);
  if (lv >= WEAPON_MAX_LEVEL) return false;
  const cost = UPGRADE_COST[lv - 1];
  if (state.coins < cost) return false;
  updateSave({
    coins: state.coins - cost,
    weaponLevels: { ...state.weaponLevels, [id]: lv + 1 },
  });
  return true;
}

/* ---------------- mythic character evolution (diamonds) ---------------- */
/** top tier a mythic character can be pushed to */
export const EVOLVE_MAX = 10;
/** price of lv n -> n+1 in diamonds (index 0 = 2 -> 3) */
export const EVOLVE_GEMS = [20, 40, 50, 60, 70, 80, 90, 100, 150];

export function evolutionLevel(id: string): number {
  const n = state.storm?.evolution?.[id];
  return Math.max(1, Math.min(EVOLVE_MAX, Number.isFinite(n) ? (n as number) : 1));
}

/** 0 once the character is fully evolved */
export function evolveCost(id: string): number {
  const lv = evolutionLevel(id);
  return lv >= EVOLVE_MAX ? 0 : EVOLVE_GEMS[lv - 1];
}

/** diamonds only; returns true when the character went up a tier */
export function evolveCharacter(id: string): boolean {
  const lv = evolutionLevel(id);
  const cost = evolveCost(id);
  if (!cost || !spendGems(cost)) return false;
  updateSave({ storm: { ...state.storm, evolution: { ...(state.storm?.evolution || {}), [id]: lv + 1 } } });
  return true;
}

/** save a hand-placed button layout (see LayoutEditor) */
export function setLayout(layout: Partial<Record<ControlId, BtnBox>>) {
  updateSettings({ layout });
}

/** back to the stock button placement */
export function resetLayout() {
  updateSettings({ layout: {} });
}

/** pick the cosmetic finish for a weapon */
export function setFinish(weapon: string, finish: string) {
  updateSave({ finishes: { ...state.finishes, [weapon]: finish } });
}

export function addCoins(n: number) {
  updateSave({ coins: Math.max(0, Math.round(state.coins + n)) });
}

export function addGems(n: number) {
  updateSave({ gems: Math.max(0, Math.round(state.gems + n)) });
}

/** spend gems; returns false when the wallet is short */
export function spendGems(n: number): boolean {
  if (state.gems < n) return false;
  updateSave({ gems: state.gems - n });
  return true;
}

/** spend coins; returns false when the wallet is short */
export function spendCoins(n: number): boolean {
  if (state.coins < n) return false;
  updateSave({ coins: state.coins - n });
  return true;
}

export function addXp(n: number) {
  updateSave({ xp: state.xp + Math.round(n) });
}

export function addStats(patch: Partial<Stats>) {
  const s = { ...state.stats };
  (Object.keys(patch) as (keyof Stats)[]).forEach((k) => {
    if (k === "bestStreak") s.bestStreak = Math.max(s.bestStreak, patch.bestStreak || 0);
    else s[k] += patch[k] || 0;
  });
  updateSave({ stats: s });
}

/** keeps the best result the player has ever posted in a mode */
export function recordBest(mode: string, value: number, lowerIsBetter = false) {
  if (!Number.isFinite(value)) return;
  const prev = state.records[mode];
  const better = prev === undefined || (lowerIsBetter ? value < prev : value > prev);
  if (better) updateSave({ records: { ...state.records, [mode]: Math.round(value * 10) / 10 } });
}

export function getRecord(mode: string): number | undefined {
  return state.records[mode];
}

export function unlockWeapon(id: string, price: number): boolean {
  if (state.weapons.includes(id)) return true;
  if (state.coins < price) return false;
  updateSave({ coins: state.coins - price, weapons: [...state.weapons, id] });
  return true;
}

/** same gun, paid with diamonds instead of coins */
export function unlockWeaponGems(id: string, gem: number): boolean {
  if (state.weapons.includes(id)) return true;
  if (!spendGems(gem)) return false;
  updateSave({ weapons: [...state.weapons, id] });
  return true;
}

/** the personal skin maker costs diamonds and nothing else */
export const STUDIO_GEMS = 250;

export function studioOwned(): boolean {
  return state.unlocked.includes(CUSTOM_ID);
}

/** buy the skin studio once; diamonds only, never coins */
export function buyStudio(): boolean {
  if (state.unlocked.includes(CUSTOM_ID)) return true;
  if (state.gems < STUDIO_GEMS) return false;
  updateSave({ gems: state.gems - STUDIO_GEMS, unlocked: [...state.unlocked, CUSTOM_ID] });
  return true;
}

export function unlockSkin(id: string, price: number): boolean {
  if (state.unlocked.includes(id)) return true;
  if (state.coins < price) return false;
  updateSave({ coins: state.coins - price, unlocked: [...state.unlocked, id] });
  return true;
}

/** the same skin paid with diamonds */
export function unlockSkinGems(id: string, gem: number): boolean {
  if (state.unlocked.includes(id)) return true;
  if (!spendGems(gem)) return false;
  updateSave({ unlocked: [...state.unlocked, id] });
  return true;
}

export const DAILY_COOLDOWN = 20 * 60 * 60 * 1000;
export const DAILY_AMOUNT = 150;

export function dailyReady(): boolean {
  return Date.now() - state.lastDaily >= DAILY_COOLDOWN;
}

export function claimDaily(): number {
  if (!dailyReady()) return 0;
  updateSave({ coins: state.coins + DAILY_AMOUNT, lastDaily: Date.now() });
  return DAILY_AMOUNT;
}

export function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useSave(): SaveData {
  return useSyncExternalStore(subscribe, getSave, getSave);
}

export function levelInfo(xp: number) {
  let level = 1;
  let need = 40;
  let cur = xp;
  while (cur >= need) {
    cur -= need;
    level++;
    need = 40 + (level - 1) * 25;
  }
  return { level, cur, need };
}
