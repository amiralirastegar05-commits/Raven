/* ------------------------------------------------------------------ */
/* account sync: wallet, inventory and level follow the signed-in user  */
/* ------------------------------------------------------------------ */
/**
 * The save lives in localStorage so the game runs offline and on a guest
 * device. When an account is signed in, the same blob is mirrored to
 * Supabase and merged on every launch / focus, so coins, gems, skins,
 * weapons and levels travel between phones.
 *
 * Merge is "best of both": money and level take the larger value, the
 * inventories are unioned, records keep the better run. Nothing is ever
 * deleted locally, so an offline session can never lose progress.
 */
import { getSave, updateSave, subscribe, type SaveData, type Stats } from "./storage";
import { authUser, progressGet, progressPut } from "./cloud";

/** device-only fields: never uploaded, never overwritten */
const PRIVATE: (keyof SaveData)[] = ["settings", "relayUrl"];

const num = (v: unknown, fallback = 0): number =>
  typeof v === "number" && Number.isFinite(v) ? v : fallback;

const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

const union = (a: string[], b: unknown): string[] => Array.from(new Set([...a, ...list(b)]));

function maxMap(a: Record<string, number> | undefined, b: unknown): Record<string, number> {
  const out: Record<string, number> = { ...(a || {}) };
  if (b && typeof b === "object") {
    for (const [k, v] of Object.entries(b as Record<string, unknown>)) {
      const n = num(v, NaN);
      if (Number.isFinite(n)) out[k] = Math.max(num(out[k], 0), n);
    }
  }
  return out;
}

function textMap(a: Record<string, string> | undefined, b: unknown): Record<string, string> {
  const remote: Record<string, string> = {};
  if (b && typeof b === "object") {
    for (const [k, v] of Object.entries(b as Record<string, unknown>)) {
      if (typeof v === "string") remote[k] = v;
    }
  }
  return { ...remote, ...(a || {}) };
}

function maxStats(a: Stats, b: unknown): Stats {
  const r = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  return {
    kills: Math.max(a.kills, num(r.kills)),
    deaths: Math.max(a.deaths, num(r.deaths)),
    matches: Math.max(a.matches, num(r.matches)),
    wins: Math.max(a.wins, num(r.wins)),
    bestStreak: Math.max(a.bestStreak, num(r.bestStreak)),
    headshots: Math.max(a.headshots, num(r.headshots)),
  };
}

/** fields that are safe to ship: everything except device preferences */
export function publicSave(s: SaveData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s)) {
    if (PRIVATE.includes(k as keyof SaveData)) continue;
    out[k] = v;
  }
  out.savedAt = Date.now();
  return out;
}

export function mergeSave(local: SaveData, remote: Record<string, unknown> | null): SaveData {
  if (!remote || typeof remote !== "object") return local;
  const unlocked = union(local.unlocked, remote.unlocked);
  const weapons = union(local.weapons, remote.weapons);
  const dances = union(local.dances, remote.dances);

  // equipped items: keep the local pick, unless it is still the starter item
  const pick = (mine: string, theirs: unknown, pool: string[], starter: string) => {
    const t = typeof theirs === "string" ? theirs : "";
    if (mine && mine !== starter) return mine;
    return t && pool.includes(t) ? t : mine;
  };

  const customRemote = remote.custom && typeof remote.custom === "object" ? (remote.custom as SaveData["custom"]) : null;

  /* the senior console can force an exact wallet: a newer stamp wins over "keep the bigger number" */
  const stamp = num(remote.rootStamp);
  const forced = stamp > num(local.rootApplied) && (remote.coins !== undefined || remote.gems !== undefined || remote.xp !== undefined);

  return {
    ...local,
    rootApplied: forced ? stamp : local.rootApplied,
    coins: forced ? Math.max(0, Math.round(num(remote.coins))) : Math.max(local.coins, num(remote.coins)),
    gems: forced ? Math.max(0, Math.round(num(remote.gems))) : Math.max(local.gems, num(remote.gems)),
    xp: forced ? Math.max(0, Math.round(num(remote.xp))) : Math.max(local.xp, num(remote.xp)),
    unlocked,
    weapons,
    dances,
    achieved: union(local.achieved, remote.achieved),
    weaponLevels: maxMap(local.weaponLevels, remote.weaponLevels),
    finishes: textMap(local.finishes, remote.finishes),
    stats: maxStats(local.stats, remote.stats),
    records: maxMap(local.records, remote.records),
    pass: Math.max(local.pass, num(remote.pass)),
    lastDaily: Math.max(local.lastDaily, num(remote.lastDaily)),
    channels: maxMap(local.channels as Record<string, number>, remote.channels) as SaveData["channels"],
    wheelDay: String(remote.wheelDay || "") > local.wheelDay ? String(remote.wheelDay) : local.wheelDay,
    daily:
      remote.daily && typeof remote.daily === "object" && String((remote.daily as { day?: string }).day || "") > local.daily.day
        ? { day: String((remote.daily as { day?: string }).day || ""), progress: ((remote.daily as { progress?: Record<string, number> }).progress || {}), claimed: list((remote.daily as { claimed?: unknown }).claimed) }
        : local.daily,
    skin: pick(local.skin, remote.skin, unlocked, "rookie"),
    weapon: pick(local.weapon, remote.weapon, weapons, "awm"),
    secondary: pick(local.secondary, remote.secondary, weapons, "sidearm"),
    dance: pick(local.dance, remote.dance, dances, "classic"),
    custom: local.custom.photo || !customRemote ? local.custom : customRemote,
  };
}

let timer: number | null = null;
let running = false;
let lastJson = "";
let stop: (() => void) | null = null;

async function push(): Promise<boolean> {
  if (!authUser()) return false;
  const data = publicSave(getSave());
  const json = JSON.stringify(data);
  if (json === lastJson) return true;
  const ok = await progressPut(data);
  if (ok) lastJson = json;
  return ok;
}

function schedule(delay = 2200) {
  if (!authUser()) return;
  if (timer !== null) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = null;
    void push();
  }, delay);
}

/** pull the account copy, merge it into the device save, then push the result */
export async function syncNow(): Promise<boolean> {
  if (!authUser()) return false;
  if (running) return false;
  running = true;
  try {
    const remote = await progressGet();
    const merged = mergeSave(getSave(), remote);
    const changed =
      merged.coins !== getSave().coins ||
      merged.gems !== getSave().gems ||
      merged.xp !== getSave().xp ||
      merged.unlocked.length !== getSave().unlocked.length ||
      merged.weapons.length !== getSave().weapons.length ||
      merged.dances.length !== getSave().dances.length ||
      merged.skin !== getSave().skin ||
      merged.weapon !== getSave().weapon ||
      merged.dance !== getSave().dance;
    if (changed) updateSave(merged);
    lastJson = "";
    return await push();
  } finally {
    running = false;
  }
}

/** wire the auto-push: save changes, tab focus and a wake-up after signing in */
export function startProgressSync(): () => void {
  if (stop) return stop;
  const unsub = subscribe(() => schedule());
  const onVisible = () => {
    if (document.visibilityState === "visible") void syncNow();
    else void push();
  };
  const onHide = () => void push();
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("pagehide", onHide);
  window.addEventListener("online", () => void syncNow());
  // first run of the session
  if (authUser()) void syncNow();
  stop = () => {
    unsub();
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("pagehide", onHide);
    if (timer !== null) window.clearTimeout(timer);
    timer = null;
    stop = null;
  };
  return stop;
}
