import { useSyncExternalStore } from "react";
import { FREE_WEAPONS } from "./weapons";
import type { MatchMode } from "./teams";

export type Quality = "low" | "medium" | "high";
export type Difficulty = "easy" | "normal" | "hard";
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
  /** scope lens tint preset id (see lens.ts) */
  lens: string;
  /** touch buttons: horizontal / vertical nudge in % of the screen */
  padX: number;
  padY: number;
  /** mirror the action buttons to the left side */
  leftHanded: boolean;
  /** how fast the camera turns while scoped (0.4 - 1.8) */
  scopeSens: number;
}

export interface Stats {
  kills: number;
  deaths: number;
  matches: number;
  wins: number;
  bestStreak: number;
  headshots: number;
}

export interface SaveData {
  name: string;
  nameSet: boolean;
  coins: number;
  xp: number;
  unlocked: string[];
  skin: string;
  map: string;
  duration: number; // seconds
  difficulty: Difficulty;
  /** free-for-all or team deathmatch */
  mode: MatchMode;
  /** cosmetic weapon finish per weapon id */
  finishes: Record<string, string>;
  weapon: string;
  /** sniper rifles owned by the player */
  weapons: string[];
  lang: Lang;
  /** true once the player picked a language manually */
  langSet: boolean;
  /** private relay base url (Cloudflare Worker); empty = public MQTT brokers */
  relayUrl: string;
  botCount: number;
  lastDaily: number;
  /** creator-channel rewards already claimed: id -> timestamp */
  channels: Record<string, number>;
  settings: Settings;
  stats: Stats;
}

const KEY = "blockstrike.save.v1";

function defaults(): SaveData {
  return {
    name: "Player" + Math.floor(1000 + Math.random() * 9000),
    nameSet: false,
    coins: 250,
    xp: 0,
    unlocked: ["rookie"],
    skin: "rookie",
    map: "city",
    duration: 120,
    difficulty: "normal",
    mode: "ffa",
    finishes: {},
    weapon: "awm",
    weapons: [...FREE_WEAPONS],
    lang: "en",
    langSet: false,
    relayUrl: "",
    botCount: 7,
    lastDaily: 0,
    channels: {},
    settings: {
      sensitivity: 1,
      volume: 0.8,
      quality: "medium",
      invertY: false,
      controlScale: 1,
      aimAssist: true,
      ambient: true,
      showFps: false,
      vivid: true,
      lens: "clear",
      padX: 0,
      padY: 0,
      leftHanded: false,
      scopeSens: 1,
    },
    stats: { kills: 0, deaths: 0, matches: 0, wins: 0, bestStreak: 0, headshots: 0 },
  };
}

function load(): SaveData {
  const d = defaults();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return d;
    const p = JSON.parse(raw);
    return {
      ...d,
      ...p,
      settings: { ...d.settings, ...(p.settings || {}) },
      stats: { ...d.stats, ...(p.stats || {}) },
      channels: { ...d.channels, ...(p.channels || {}) },
      unlocked: Array.isArray(p.unlocked) && p.unlocked.length ? Array.from(new Set(["rookie", ...p.unlocked])) : d.unlocked,
      // the cloud map was removed: migrate those saves to the default map
      map: typeof p.map === "string" && p.map !== "sky" && p.map !== "random" ? p.map : d.map,
      weapons: Array.from(new Set<string>([...FREE_WEAPONS, ...(Array.isArray(p.weapons) ? p.weapons.filter((w: unknown) => typeof w === "string") : [])])),
      weapon: (Array.isArray(p.weapons) ? p.weapons : FREE_WEAPONS).includes(p.weapon) || FREE_WEAPONS.includes(p.weapon) ? p.weapon : d.weapon,
      // fresh installs / never-chosen profiles start in English
      lang: p.langSet && p.lang === "fa" ? "fa" : "en",
      langSet: !!p.langSet,
      mode: p.mode === "tdm" ? "tdm" : "ffa",
      finishes: p.finishes && typeof p.finishes === "object" ? p.finishes : {},
    };
  } catch {
    return d;
  }
}

let state: SaveData = load();
const listeners = new Set<() => void>();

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

export function updateSave(patch: Partial<SaveData>) {
  state = { ...state, ...patch };
  persist();
  listeners.forEach((l) => l());
}

export function updateSettings(patch: Partial<Settings>) {
  updateSave({ settings: { ...state.settings, ...patch } });
}

/** settings only — coins, weapons, skins and stats are untouched */
export function resetSettings() {
  updateSave({ settings: { ...defaults().settings } });
}

/** pick the cosmetic finish for a weapon */
export function setFinish(weapon: string, finish: string) {
  updateSave({ finishes: { ...state.finishes, [weapon]: finish } });
}

export function addCoins(n: number) {
  updateSave({ coins: Math.max(0, Math.round(state.coins + n)) });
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

export function unlockWeapon(id: string, price: number): boolean {
  if (state.weapons.includes(id)) return true;
  if (state.coins < price) return false;
  updateSave({ coins: state.coins - price, weapons: [...state.weapons, id] });
  return true;
}

export function unlockSkin(id: string, price: number): boolean {
  if (state.unlocked.includes(id)) return true;
  if (state.coins < price) return false;
  updateSave({ coins: state.coins - price, unlocked: [...state.unlocked, id] });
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
