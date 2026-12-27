/* ------------------------------------------------------------------ */
/* account sync: wallet, inventory and level follow the signed-in user */
/* ------------------------------------------------------------------ */
/**
 * The save lives in localStorage so the game runs offline. When an account is
 * signed in the same blob is mirrored to Supabase and merged on launch, focus,
 * and genuine local edits.
 *
 * Wallet merging uses delta tracking against `walletBase` (this device's last
 * synced snapshot) so spending coins/gems is NEVER undone by the cloud copy,
 * while earnings made simultaneously on another device are preserved too.
 */
import { getSave, subscribeLocal, updateSave, type SaveData, type Stats } from "./storage";
import { authUser, progressGet, progressPut } from "./cloud";

/** device-only fields: never uploaded, never overwritten */
const PRIVATE: (keyof SaveData)[] = ["settings", "map", "mode", "duration", "difficulty", "botCount", "lang", "langSet", "thirdPerson"];

const num = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const list = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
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
  const out: Record<string, string> = { ...(a || {}) };
  if (b && typeof b === "object") {
    for (const [k, v] of Object.entries(b as Record<string, unknown>)) if (typeof v === "string" && v) out[k] = v;
  }
  return out;
}

function maxStats(a: Stats | undefined, b: unknown): Stats {
  const base: Stats = a ?? { kills: 0, deaths: 0, matches: 0, wins: 0, bestStreak: 0, headshots: 0 };
  const r = (b && typeof b === "object" ? b : {}) as Partial<Stats>;
  return {
    kills: Math.max(base.kills, num(r.kills)),
    deaths: Math.max(base.deaths, num(r.deaths)),
    matches: Math.max(base.matches, num(r.matches)),
    wins: Math.max(base.wins, num(r.wins)),
    bestStreak: Math.max(base.bestStreak, num(r.bestStreak)),
    headshots: Math.max(base.headshots, num(r.headshots)),
  };
}

const nums = (v: unknown): number[] => (Array.isArray(v) ? v.filter((x): x is number => typeof x === "number") : []);
const big = (a: unknown, b: unknown) => Math.max(num(a, 0), num(b, 0));
/* Day stamps are stored with Date#toDateString ("Sat Dec 27 2026"), and those
   strings sort by weekday name, not by date: a Wednesday beat a Saturday and
   the daily wheel came back the moment a sync landed. Compare real dates. */
const when = (v: unknown): number => {
  const t = String(v ?? "").trim();
  if (!t) return 0;
  const ms = Date.parse(t);
  if (Number.isFinite(ms)) return ms;
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
};
const stamp = (a: unknown, b: unknown) => {
  const sa = String(a ?? ""), sb = String(b ?? "");
  if (!sb) return sa;
  if (!sa) return sb;
  const ta = when(sa), tb = when(sb);
  if (ta || tb) return tb > ta ? sb : sa;
  return sb > sa ? sb : sa;
};

/** battle-pass card, rank rating and the seasonal counters travel too */
function mergeStorm(local: SaveData["storm"], remote: unknown): SaveData["storm"] {
  const r = (remote && typeof remote === "object" ? remote : {}) as Record<string, unknown>;
  const drop = local.drop ?? ((r.drop && typeof r.drop === "object" ? r.drop : null) as SaveData["storm"]["drop"]);
  return {
    ...local,
    size: (big(local.size || 1, r.size) || 1) as 1 | 2 | 4,
    mastery: maxMap(local.mastery, r.mastery),
    evolution: maxMap(local.evolution, r.evolution),
    channels: maxMap(local.channels, r.channels),
    prestige: big(local.prestige, r.prestige),
    days: big(local.days, r.days),
    wins: big(local.wins, r.wins),
    kills: big(local.kills, r.kills),
    runs: big(local.runs, r.runs),
    blackout: big(local.blackout, r.blackout),
    checkin: stamp(local.checkin, r.checkin),
    spin: stamp(local.spin, r.spin),
    week: stamp(local.week, r.week),
    claims: Array.from(new Set([...(local.claims || []), ...nums(r.claims)])).sort((a, b) => a - b),
    clan: local.clan || (typeof r.clan === "string" ? r.clan : undefined),
    drop,
  };
}

function mergeNight(local: SaveData["night"], remote: unknown): SaveData["night"] {
  const base = local ?? { tiers: [] as number[], crates: 0, opened: 0, rating: 0, lastPoints: 0 };
  const r = (remote && typeof remote === "object" ? remote : {}) as Record<string, unknown>;
  return {
    ...base,
    tiers: Array.from(new Set([...(base.tiers || []), ...nums(r.tiers)])).sort((a, b) => a - b),
    /* a case that was just opened must stay opened: taking the larger of the
       two counts handed the case back on the next sync, and the player could
       keep collecting its prize. Opening is local and immediate, so the local
       counter wins; `opened` stays a max only so the total is not lost. */
    crates: Math.max(0, Number(base.crates) || 0),
    opened: big(base.opened, r.opened),
    rating: big(base.rating, r.rating),
    music: base.music,
  };
}

/** scopes, charms and stickers: the local set wins, the cloud fills the gaps */
function mergeAttachments(local: SaveData["attachments"], remote: unknown): SaveData["attachments"] {
  const out: SaveData["attachments"] = { ...(local || {}) };
  if (remote && typeof remote === "object") {
    for (const [id, set] of Object.entries(remote as Record<string, unknown>)) {
      if (!out[id] && set && typeof set === "object") out[id] = set as SaveData["attachments"][string];
    }
  }
  return out;
}

/** what actually goes up to the server (walletBase stays per-device) */
function uploadable(s: SaveData): Record<string, unknown> {
  const out: Record<string, unknown> = { ...s };
  for (const k of PRIVATE) delete out[k];
  delete out.rootApplied;
  delete out.walletBase;
  delete out.syncDirty;
  return out;
}

function mergeCurrency(localVal: number, remoteVal: unknown, baseVal: number | undefined): number {
  const r = Math.max(0, Math.round(num(remoteVal, localVal)));
  const l = Math.max(0, Math.round(localVal));
  if (remoteVal === undefined) return l;
  if (baseVal === undefined || !Number.isFinite(baseVal)) {
    // First sync after upgrade: preserve whichever side holds more
    return Math.max(l, r);
  }
  const b = Math.max(0, Math.round(baseVal));
  return Math.max(0, b + (l - b) + (r - b));
}

function merge(local: SaveData, remote: Record<string, unknown>): SaveData {
  const unlocked = union(local.unlocked, remote.unlocked);
  const weapons = union(local.weapons, remote.weapons);
  const dances = union(local.dances, remote.dances);

  /* the senior console can force an exact wallet: a newer stamp wins and propagates to every device */
  const rStamp = num(remote.rootStamp);
  const lApplied = num(local.rootApplied);
  const forced = rStamp > lApplied && (remote.coins !== undefined || remote.gems !== undefined || remote.xp !== undefined);
  const nextRootStamp = Math.max(num(local.rootStamp), rStamp) || undefined;

  const pick = (mine: string, theirs: unknown, pool: string[]): string => {
    const t = typeof theirs === "string" ? theirs : "";
    if (mine && pool.includes(mine)) return mine;
    return t && pool.includes(t) ? t : mine;
  };

  /* equipping is a decision, not a value: the newest stamp wins, and only if
     that item is actually owned on this side. Without this a skin bought on
     the phone never showed up on the tablet (the local pick always won). */
  const lStamps = local.equipStamps || {};
  const rStamps = (remote.equipStamps && typeof remote.equipStamps === "object" ? remote.equipStamps : {}) as Record<string, unknown>;
  const pickEquipped = (key: string, mine: string, theirs: unknown, pool: string[]): string => {
    const ls = num(lStamps[key]);
    const rs = num(rStamps[key]);
    const t = typeof theirs === "string" ? theirs : "";
    if (rs > ls && t && pool.includes(t)) return t;
    return pick(mine, theirs, pool);
  };
  const stamps: Record<string, number> = { ...lStamps };
  for (const k of Object.keys(rStamps)) stamps[k] = Math.max(num(stamps[k]), num(rStamps[k]));

  const coins = forced ? Math.max(0, Math.round(num(remote.coins, local.coins))) : mergeCurrency(local.coins, remote.coins, local.walletBase?.coins);
  const gems = forced ? Math.max(0, Math.round(num(remote.gems, local.gems))) : mergeCurrency(local.gems, remote.gems, local.walletBase?.gems);

  const remoteDaily = (remote.daily && typeof remote.daily === "object" ? remote.daily : null) as { day?: string; progress?: Record<string, number>; claimed?: unknown } | null;

  return {
    ...local,
    rootApplied: forced ? rStamp : local.rootApplied,
    rootStamp: nextRootStamp,
    walletBase: { coins, gems },
    name: local.nameSet ? local.name : typeof remote.name === "string" && remote.name ? remote.name : local.name,
    coins,
    gems,
    xp: forced ? Math.max(0, Math.round(num(remote.xp, local.xp))) : Math.max(local.xp, num(remote.xp)),
    unlocked,
    weapons,
    dances,
    achieved: union(local.achieved, remote.achieved),
    weaponLevels: maxMap(local.weaponLevels, remote.weaponLevels),
    finishes: textMap(local.finishes, remote.finishes),
    stats: maxStats(local.stats, remote.stats),
    records: maxMap(local.records, remote.records),
    storm: mergeStorm(local.storm, remote.storm),
    night: mergeNight(local.night, remote.night),
    attachments: mergeAttachments(local.attachments, remote.attachments),
    pass: Math.max(local.pass, num(remote.pass)),
    lastDaily: Math.max(local.lastDaily, num(remote.lastDaily)),
    wheelDay: String(remote.wheelDay || "") > local.wheelDay ? String(remote.wheelDay) : local.wheelDay,
    daily:
      remoteDaily && String(remoteDaily.day || "") > local.daily.day
        ? { day: String(remoteDaily.day || ""), progress: remoteDaily.progress || {}, claimed: list(remoteDaily.claimed) }
        : local.daily,
    equipStamps: stamps,
    syncDirty: local.syncDirty,
    skin: pickEquipped("skin", local.skin, remote.skin, unlocked),
    weapon: pickEquipped("weapon", local.weapon, remote.weapon, weapons),
    secondary: pickEquipped("secondary", local.secondary, remote.secondary, weapons),
    dance: pickEquipped("dance", local.dance, remote.dance, dances),
  };
}

export type SyncState = "off" | "busy" | "ok" | "error";

let state: SyncState = "off";
let last = 0;
let busy = false;
const listeners = new Set<(s: SyncState) => void>();

const set = (s: SyncState) => {
  state = s;
  if (s === "ok") last = Date.now();
  listeners.forEach((cb) => cb(s));
};

export const syncState = () => ({ state, last, signedIn: !!authUser() });
export function onSync(cb: (s: SyncState) => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** pull the cloud copy, merge it into the local save (does not re-trigger sync loop) */
export async function pullCloud(): Promise<boolean> {
  if (!authUser()) return false;
  const remote = await progressGet();
  if (!remote) return true;
  updateSave(merge(getSave(), remote), { fromSync: true });
  return true;
}

/** upload the local save (merged with what is already there) */
export async function pushCloud(): Promise<boolean> {
  if (!authUser()) return false;
  const remote = await progressGet();
  const snapshot = getSave();
  let merged = remote
    ? merge(snapshot, remote)
    : { ...snapshot, walletBase: { coins: snapshot.coins, gems: snapshot.gems } };
  const ok = await progressPut(uploadable(merged));
  if (!ok) return false;
  /* the round trip takes a few hundred milliseconds and the player keeps
     playing through it: a gift code, a case or the wheel can pay out in that
     window, and writing the older merge back would silently undo it (the
     "coins never arrive" report). Merge again, from the state as it is now. */
  const fresh = getSave();
  if (fresh !== snapshot) {
    merged = remote
      ? merge(fresh, remote)
      : { ...fresh, walletBase: { coins: fresh.coins, gems: fresh.gems } };
    void progressPut(uploadable(merged)).catch(() => false);
  }
  updateSave(merged, { fromSync: true });
  return ok;
}

/** one full round trip; safe to call as often as you like */
export async function syncNow(): Promise<SyncState> {
  if (!authUser()) {
    set("off");
    return "off";
  }
  if (busy) return state;
  busy = true;
  set("busy");
  try {
    let ok = await pushCloud();
    if (!ok) {
      /* one quick retry: the first attempt usually fails because the token was
         mid-refresh or the tab had just woken up */
      await new Promise((r) => window.setTimeout(r, 1200));
      ok = await pushCloud();
    }
    set(ok ? "ok" : "error");
    window.dispatchEvent(new CustomEvent("raven-sync", { detail: ok }));
    return ok ? "ok" : "error";
  } catch {
    set("error");
    return "error";
  } finally {
    busy = false;
  }
}

/** merge and sync on focus, online recovery, every 2 min, and coalesced local edits */
export function startCloudSync(): () => void {
  const intervalId = window.setInterval(() => void syncNow(), 120_000);
  let debounceId = 0;
  const wake = () => {
    if (document.visibilityState === "visible") void syncNow();
  };
  document.addEventListener("visibilitychange", wake);
  window.addEventListener("online", wake);
  const off = subscribeLocal(() => {
    window.clearTimeout(debounceId);
    debounceId = window.setTimeout(() => void syncNow(), 4000);
  });
  /* a fresh sign-in has to fetch the account's inventory and wallet at once,
     otherwise the player plays a whole session on the device's own copy */
  let linking = false;
  const onAuth = async () => {
    if (!authUser() || linking) return;
    linking = true;
    try {
      const { linkAccount } = await import("./cloud");
      const linked = await linkAccount();
      if (linked) window.localStorage.setItem("raven.linked.v1", "1");
    } catch {
      /* offline: the next round trip retries */
    } finally {
      linking = false;
    }
    await syncNow();
  };
  window.addEventListener("raven-auth-changed", () => void onAuth());
  window.addEventListener("online", () => void onAuth());
  if (authUser()) void onAuth();
  void syncNow();
  return () => {
    window.clearInterval(intervalId);
    window.clearTimeout(debounceId);
    document.removeEventListener("visibilitychange", wake);
    window.removeEventListener("online", wake);
    off();
  };
}
