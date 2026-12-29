import { addCoins, addGems, addXp, getSave, updateSave, type SaveData } from "./storage";
import { MODES } from "./modes";

/* ------------------------------------------------------------------ */
/* day bookkeeping                                                      */
/* ------------------------------------------------------------------ */
const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`);

export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** resets the daily missions when the local date changes (safe to call often) */
export function syncDay() {
  const save = getSave();
  const today = todayKey();
  if (save.daily.day === today) return;
  updateSave({ daily: { day: today, progress: {}, claimed: [] } });
}

/* ------------------------------------------------------------------ */
/* daily missions                                                       */
/* ------------------------------------------------------------------ */
export type MissionKey = "matches" | "kills" | "wins" | "heads" | "objective";

export interface MissionDef {
  id: MissionKey;
  icon: string;
  target: number;
  coins: number;
  xp: number;
  gems: number;
}

/** five rotating-style daily tasks; the last one pays gems */
export const MISSIONS: MissionDef[] = [
  { id: "matches", icon: "play", target: 3, coins: 300, xp: 40, gems: 0 },
  { id: "kills", icon: "target", target: 15, coins: 400, xp: 40, gems: 0 },
  { id: "heads", icon: "scope", target: 4, coins: 350, xp: 25, gems: 0 },
  { id: "wins", icon: "trophy", target: 1, coins: 500, xp: 60, gems: 0 },
  { id: "objective", icon: "flag", target: 1, coins: 600, xp: 80, gems: 2 },
];

/** every mission of the day finished */
export const MISSION_ALL_GEMS = 5;

export interface MissionView extends MissionDef {
  progress: number;
  claimed: boolean;
  done: boolean;
}

export function missionList(): MissionView[] {
  const save = getSave();
  const today = todayKey();
  const daily = save.daily.day === today ? save.daily : { day: today, progress: {}, claimed: [] };
  return MISSIONS.map((m) => {
    const progress = Math.min(m.target, Math.max(0, Math.round(daily.progress[m.id] || 0)));
    return { ...m, progress, claimed: daily.claimed.includes(m.id), done: progress >= m.target };
  });
}

export function claimMission(id: MissionKey): boolean {
  syncDay();
  const save = getSave();
  const list = missionList();
  const m = list.find((x) => x.id === id);
  if (!m || !m.done || m.claimed) return false;
  const claimed = [...save.daily.claimed, id];
  updateSave({ daily: { ...save.daily, claimed } });
  if (m.coins) addCoins(m.coins);
  if (m.gems) addGems(m.gems);
  if (m.xp) addXp(m.xp);
  // finishing the whole set pays a small gem bonus once
  if (claimed.length === MISSIONS.length) addGems(MISSION_ALL_GEMS);
  return true;
}

/** called at the end of every match (engine) */
export function trackDaily(delta: Partial<Record<MissionKey, number>>) {
  syncDay();
  const save = getSave();
  const progress = { ...save.daily.progress };
  (Object.keys(delta) as MissionKey[]).forEach((k) => {
    const add = delta[k] || 0;
    if (add > 0) progress[k] = Math.min(999, (progress[k] || 0) + add);
  });
  updateSave({ daily: { ...save.daily, progress } });
}

/* ------------------------------------------------------------------ */
/* achievements                                                         */
/* ------------------------------------------------------------------ */
export interface AchDef {
  id: string;
  icon: string;
  goal: number;
  coins: number;
  gems: number;
  /** what the number under the card counts */
  metric: "kills" | "wins" | "heads" | "streak" | "matches" | "level" | "skins" | "speed" | "wave" | "modes" | "gems";
}

export const ACHIEVEMENTS: AchDef[] = [
  { id: "firstBlood", icon: "target", goal: 1, coins: 100, gems: 0, metric: "kills" },
  { id: "hundred", icon: "skull", goal: 100, coins: 600, gems: 1, metric: "kills" },
  { id: "thousand", icon: "skull", goal: 1000, coins: 4000, gems: 5, metric: "kills" },
  { id: "winner", icon: "trophy", goal: 1, coins: 300, gems: 0, metric: "wins" },
  { id: "champion", icon: "trophy", goal: 25, coins: 2500, gems: 4, metric: "wins" },
  { id: "marksman", icon: "scope", goal: 50, coins: 800, gems: 1, metric: "heads" },
  { id: "sniperElite", icon: "scope", goal: 500, coins: 3000, gems: 3, metric: "heads" },
  { id: "streaker", icon: "flame", goal: 10, coins: 900, gems: 1, metric: "streak" },
  { id: "veteran", icon: "play", goal: 50, coins: 1200, gems: 2, metric: "matches" },
  { id: "level20", icon: "star", goal: 20, coins: 1500, gems: 3, metric: "level" },
  { id: "collector", icon: "crown", goal: 10, coins: 2000, gems: 3, metric: "skins" },
  { id: "speedster", icon: "clock", goal: 45, coins: 1500, gems: 3, metric: "speed" },
  { id: "survivor", icon: "virus", goal: 8, coins: 1500, gems: 3, metric: "wave" },
  { id: "allRounder", icon: "globe", goal: 10, coins: 2500, gems: 4, metric: "modes" },
];

export function achValue(metric: AchDef["metric"], save: SaveData): number {
  switch (metric) {
    case "kills": return save.stats.kills;
    case "wins": return save.stats.wins;
    case "heads": return save.stats.headshots;
    case "streak": return save.stats.bestStreak;
    case "matches": return save.stats.matches;
    case "level": return Math.max(1, Math.floor(save.xp / 100) + 1);
    case "skins": return save.unlocked.length;
    case "speed": {
      const r = save.records?.speed;
      return r && r > 0 ? Math.min(999, r) : 0;
    }
    case "wave": return Math.max(save.records?.zombie || 0, save.records?.build || 0);
    case "modes": return MODES.filter((m) => save.records?.[m.id] !== undefined).length;
    case "gems": return save.gems;
    default: return 0;
  }
}

export interface AchView extends AchDef {
  value: number;
  progress: number;
  claimed: boolean;
  done: boolean;
}

export function achList(): AchView[] {
  const save = getSave();
  return ACHIEVEMENTS.map((a) => {
    const value = achValue(a.metric, save);
    // the speed record is the only goal you reach from above
    const done = a.metric === "speed" ? value > 0 && value <= a.goal : value >= a.goal;
    const progress = a.metric === "speed" ? (done ? 1 : 0) : Math.min(1, value / a.goal);
    return { ...a, value, progress, claimed: save.achieved.includes(a.id), done };
  });
}

export function claimAchievement(id: string): boolean {
  const save = getSave();
  const a = achList().find((x) => x.id === id);
  if (!a || !a.done || a.claimed) return false;
  updateSave({ achieved: [...save.achieved, id] });
  if (a.coins) addCoins(a.coins);
  if (a.gems) addGems(a.gems);
  return true;
}

/* ------------------------------------------------------------------ */
/* daily wheel                                                          */
/* ------------------------------------------------------------------ */
export interface WheelSlot {
  id: string;
  icon: string;
  kind: "coins" | "gems" | "xp";
  amount: number;
  /** relative chance */
  weight: number;
  color: string;
}

/** 8 slices: coins are common, gems and the jackpot are rare */
export const WHEEL: WheelSlot[] = [
  { id: "c200", icon: "coin", kind: "coins", amount: 200, weight: 24, color: "#fbbf24" },
  { id: "g1", icon: "gem", kind: "gems", amount: 1, weight: 12, color: "#a78bfa" },
  { id: "c500", icon: "coin", kind: "coins", amount: 500, weight: 18, color: "#f59e0b" },
  { id: "x60", icon: "star", kind: "xp", amount: 60, weight: 16, color: "#38bdf8" },
  { id: "c1000", icon: "coin", kind: "coins", amount: 1000, weight: 10, color: "#fcd34d" },
  { id: "g3", icon: "gem", kind: "gems", amount: 3, weight: 8, color: "#8b5cf6" },
  { id: "c2000", icon: "coin", kind: "coins", amount: 2000, weight: 6, color: "#fde68a" },
  { id: "jackpot", icon: "gem", kind: "gems", amount: 10, weight: 3, color: "#f472b6" },
];

/** the wheel is a once-a-day gift; a 20 hour wall backs up the date stamp so a
    save that lost `wheelDay` (an old merge, a restored backup) cannot be spun
    over and over */
export const WHEEL_GAP = 20 * 60 * 60 * 1000;
export function wheelReady(): boolean {
  const s = getSave();
  return s.wheelDay !== todayKey() && Date.now() - (s.wheelAt || 0) >= WHEEL_GAP;
}

export interface SpinResult {
  index: number;
  slot: WheelSlot;
  amount: number;
}

/** spins the daily wheel once per local day */
export function spinWheel(): SpinResult | null {
  if (!wheelReady()) return null;
  const total = WHEEL.reduce((n, s) => n + s.weight, 0);
  let roll = Math.random() * total;
  let index = WHEEL.length - 1;
  for (let i = 0; i < WHEEL.length; i++) {
    roll -= WHEEL[i].weight;
    if (roll <= 0) {
      index = i;
      break;
    }
  }
  const slot = WHEEL[index];
  updateSave({ wheelDay: todayKey(), wheelAt: Date.now() });
  if (slot.kind === "coins") addCoins(slot.amount);
  else if (slot.kind === "gems") addGems(slot.amount);
  else addXp(slot.amount);
  return { index, slot, amount: slot.amount };
}

/* ------------------------------------------------------------------ */
/* battle pass                                                          */
/* ------------------------------------------------------------------ */
export const PASS_PRICE_GEMS = 300;
export const PASS_DAYS = 30;

export function passActive(): boolean {
  return getSave().pass > Date.now();
}

export function passDaysLeft(): number {
  const left = getSave().pass - Date.now();
  return left > 0 ? Math.ceil(left / 86400000) : 0;
}

export function buyPass(): boolean {
  const save = getSave();
  if (save.pass > Date.now()) return false;
  if (save.gems < PASS_PRICE_GEMS) return false;
  updateSave({ gems: save.gems - PASS_PRICE_GEMS, pass: Date.now() + PASS_DAYS * 86400000 });
  return true;
}

/* ------------------------------------------------------------------ */
/* login streak                                                        */
/* ------------------------------------------------------------------ */
export interface StreakState {
  day: string;
  n: number;
}

const STREAK_KEY = "raven.streak.v1";

function readStreak(): StreakState {
  try {
    const raw = localStorage.getItem(STREAK_KEY);
    const p = raw ? JSON.parse(raw) : null;
    if (p && typeof p.day === "string" && Number.isFinite(p.n)) return { day: p.day, n: Math.max(0, Math.min(30, Math.round(p.n))) };
  } catch {
    /* first run */
  }
  return { day: "", n: 0 };
}

/** today's streak, without mutating anything (safe to call every render) */
export function streakInfo(): { n: number; next: number; ready: boolean; gems: number } {
  const st = readStreak();
  const today = todayKey();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  const yesterday = todayKey(y);
  if (st.day === today) return { n: st.n, next: Math.min(7, st.n + 1), ready: false, gems: streakGems(st.n + 1) };
  const carry = st.day === yesterday ? st.n : 0;
  return { n: carry, next: Math.min(7, carry + 1), ready: true, gems: streakGems(carry + 1) };
}

/** 1..7 gems, capped so the wheel stays the better pay-out */
export function streakGems(n: number): number {
  return Math.min(7, Math.max(1, n));
}

/** collect today's streak gems */
export function claimStreak(): { gems: number; n: number } | null {
  const info = streakInfo();
  if (!info.ready) return null;
  const n = Math.min(7, info.n + 1);
  try {
    localStorage.setItem(STREAK_KEY, JSON.stringify({ day: todayKey(), n }));
  } catch {
    /* ignore */
  }
  return { gems: streakGems(n), n };
}
