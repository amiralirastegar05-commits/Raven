/* ------------------------------------------------------------------ */
/* global ranking — Raven's own tables in Supabase (not the Arkid app)  */
/* ------------------------------------------------------------------ */
/**
 * Every call goes through the `raven_*` RPCs, which are security-definer
 * functions: the tables themselves are locked down, so the public key in this
 * file can only join a player, post a personal best and read the board.
 */
const URL_BASE = "https://xorsueznslmcmkfqizqn.supabase.co";

/** public publishable-style anon key: safe to ship, RLS does the guarding */
const ANON =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhvcnN1ZXpuc2xtY21rZnFpenFuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUxMDAxNTksImV4cCI6MjExMDY3NjE1OX0.9SE8NIOqDJ8juZOe4w5rzTAM1SPu4OotmU87fn_Va5I";

const KEY_STORE = "raven.online.key.v1";

export interface BoardRow {
  rank: number;
  name: string;
  avatar: string | null;
  value: number;
  betterHigh: boolean;
  kills: number;
  headshots: number;
  isMe: boolean;
}

export interface CloudStats {
  players: number;
  scores: number;
  last: string | null;
}

/** in-memory copy, so a blocked localStorage still keeps one identity per session */
let cachedKey: string | null = null;

/** stable per-device id; the board uses it to recognise "you" */
export function playerKey(): string {
  if (cachedKey) return cachedKey;
  let key: string | null = null;
  try {
    key = localStorage.getItem(KEY_STORE);
  } catch {
    /* private mode */
  }
  if (key && key.length >= 16 && key.length <= 80) {
    cachedKey = key;
    return key;
  }
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  key = `raven-${rnd}`;
  cachedKey = key;
  try {
    localStorage.setItem(KEY_STORE, key);
  } catch {
    /* ignore */
  }
  return key;
}

/** true when a name has ever been pushed to the cloud from this device */
export function cloudKnown(): boolean {
  try {
    return localStorage.getItem(KEY_STORE + ".joined") === "1";
  } catch {
    return false;
  }
}

function markJoined() {
  try {
    localStorage.setItem(KEY_STORE + ".joined", "1");
  } catch {
    /* ignore */
  }
}

async function rpc<T>(fn: string, args: Record<string, unknown>, timeout = 7000): Promise<T> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(`${URL_BASE}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: ANON,
        Authorization: `Bearer ${ANON}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(args),
      signal: ctl.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`${fn} ${res.status} ${text.slice(0, 120)}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** create or rename this device's player row */
export async function joinCloud(name: string, avatar: string): Promise<void> {
  await rpc("raven_join", { p_key: playerKey(), p_name: name.slice(0, 20), p_avatar: avatar.slice(0, 32) });
  markJoined();
}

export interface RunPayload {
  mode: string;
  value: number;
  kills: number;
  headshots: number;
  coins: number;
}

/** post a finished match; the server keeps only personal bests */
export async function submitRun(run: RunPayload, name: string, avatar: string): Promise<boolean> {
  await joinCloud(name, avatar);
  const out = await rpc<{ ok?: boolean; reason?: string }>("raven_submit", {
    p_key: playerKey(),
    p_mode: run.mode,
    p_value: run.value,
    p_kills: Math.round(run.kills),
    p_headshots: Math.round(run.headshots),
    p_coins: Math.round(run.coins),
  });
  return !!out?.ok;
}

export async function fetchBoard(mode: string, limit = 25): Promise<BoardRow[]> {
  const rows = await rpc<BoardRow[]>("raven_board", { p_mode: mode, p_limit: limit, p_key: playerKey() });
  return (rows || []).map((r) => ({
    ...r,
    value: Number(r.value),
    rank: Number(r.rank),
    isMe: !!r.isMe,
  }));
}

export async function fetchCloudStats(): Promise<CloudStats | null> {
  try {
    return await rpc<CloudStats>("raven_stats", {});
  } catch {
    return null;
  }
}

/** how a value reads for a mode: seconds for speed, waves for horde, else score */
export function formatBoardValue(mode: string, v: number): string {
  if (mode === "speed") return `${v.toFixed(1)}s`;
  return `${Math.round(v).toLocaleString("en-US")}`;
}
