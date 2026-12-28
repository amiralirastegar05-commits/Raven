/* ------------------------------------------------------------------ */
/* global ranking — Raven's own tables in Supabase (not the Arkid app)  */
/* ------------------------------------------------------------------ */
/**
 * Every call goes through the `raven_*` RPCs, which are security-definer
 * functions: the tables themselves are locked down, so the public key in this
 * file can only join a player, post a personal best and read the board.
 */
export const CLOUD_URL = "https://xorsueznslmcmkfqizqn.supabase.co";
const URL_BASE = CLOUD_URL;

/** public publishable-style anon key: safe to ship, RLS does the guarding */
export const CLOUD_ANON =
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

async function rpcWith<T>(token: string, fn: string, args: Record<string, unknown>, timeout = 7000): Promise<T> {
  return rpc<T>(fn, args, timeout, token);
}

async function rpc<T>(fn: string, args: Record<string, unknown>, timeout = 7000, token?: string): Promise<T> {
  /* offline: fail in a millisecond instead of waiting out the socket timeout.
     Everything local keeps working, the queued call is retried on reconnect. */
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new Error(`${fn} offline`);
  const bearer = token || (await ensureAuthToken()) || CLOUD_ANON;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(`${URL_BASE}/rest/v1/rpc/${fn}`, {
      method: "POST",
      headers: {
        apikey: CLOUD_ANON,
        Authorization: `Bearer ${bearer}`,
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

/** create or rename this device's player row.
 *
 *  Nothing is created on a plain launch any more: before release every install
 *  was writing a row the moment the app opened, which filled the table with
 *  throwaway "players". A row now only exists for a real account. */
export async function joinCloud(name: string, avatar: string, token?: string): Promise<void> {
  const tok = token || authUser()?.token;
  if (!tok) return;
  await rpc("raven_join", { p_key: playerKey(), p_name: name.slice(0, 20), p_avatar: avatar.slice(0, 32) }, 7000, tok);
  markJoined();
}

/** true when this device has a real account (ranked, chat and online need one) */
export function accountReady(): boolean {
  return !!authUser();
}

export interface RunPayload {
  mode: string;
  value: number;
  kills: number;
  headshots: number;
  coins: number;
  online?: boolean;
}

/** post a finished match; the server keeps only personal bests */
export async function submitRun(run: RunPayload, name: string, avatar: string): Promise<boolean> {
  // a match only reaches the board when it belongs to an account
  if (!authUser()) return false;
  await joinCloud(name, avatar);
  const out = await rpc<{ ok?: boolean; reason?: string }>("raven_submit", {
    p_key: playerKey(),
    p_mode: run.mode,
    p_value: run.value,
    p_kills: Math.round(run.kills),
    p_headshots: Math.round(run.headshots),
    p_coins: Math.round(run.coins),
    p_online: !!run.online,
  });
  return !!out?.ok;
}

export async function fetchBoard(mode: string, limit = 25, onlyOnline = false): Promise<BoardRow[]> {
  const rows = await rpc<BoardRow[]>("raven_board", {
    p_mode: mode,
    p_limit: limit,
    p_key: playerKey(),
    p_only_online: onlyOnline,
  });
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

export async function joinCloudSafe(token?: string): Promise<void> {
  if (!token && !authUser()) return;
  try {
    const { getSave } = await import("./storage");
    const save = getSave();
    await joinCloud(save.name || "Player", save.skin || "rookie", token);
  } catch {
    /* offline: the caller falls back to a local view */
  }
}

/* ------------------------------------------------------------------ */
/* accounts (Supabase email + password)                                 */
/* ------------------------------------------------------------------ */
export interface AuthUser {
  email: string;
  token: string;
  refresh: string;
  expires: number;
}

const AUTH_STORE = "raven.auth.v1";
let authCache: AuthUser | null | undefined;
let refreshInflight: Promise<string | null> | null = null;

export function authUser(): AuthUser | null {
  if (authCache !== undefined) return authCache;
  try {
    const raw = localStorage.getItem(AUTH_STORE);
    authCache = raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    authCache = null;
  }
  return authCache;
}

/** returns a valid access token for the signed-in user, refreshing when near expiry */
async function ensureAuthToken(): Promise<string | null> {
  const u = authUser();
  if (!u?.token) return null;
  if (!u.expires || u.expires - Date.now() > 60_000) return u.token;
  if (!u.refresh) return u.token;
  if (!refreshInflight) {
    refreshInflight = (async () => {
      try {
        const res = await fetch(`${URL_BASE}/auth/v1/token?grant_type=refresh_token`, {
          method: "POST",
          headers: { apikey: CLOUD_ANON, Authorization: `Bearer ${CLOUD_ANON}`, "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: u.refresh }),
        });
        if (!res.ok) {
          if (res.status === 400 || res.status === 401) setAuth(null);
          return null;
        }
        const data = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; user?: { email?: string } };
        if (!data.access_token) return null;
        const next: AuthUser = {
          email: data.user?.email || u.email,
          token: data.access_token,
          refresh: data.refresh_token || u.refresh,
          expires: Date.now() + (data.expires_in ?? 3600) * 1000,
        };
        setAuth(next);
        return next.token;
      } catch {
        return u.token;
      } finally {
        refreshInflight = null;
      }
    })();
  }
  return refreshInflight;
}

/** server-side check: true only when the signed-in account has creator/admin access */
export async function isAdmin(): Promise<boolean> {
  if (!authUser()) return false;
  try {
    return !!(await rpc<boolean>("raven_is_admin", {}));
  } catch {
    return false;
  }
}

function setAuth(u: AuthUser | null) {
  authCache = u;
  try {
    if (u) localStorage.setItem(AUTH_STORE, JSON.stringify(u));
    else localStorage.removeItem(AUTH_STORE);
  } catch {
    /* ignore */
  }
}

async function authCall(path: string, body: unknown): Promise<AuthUser> {
  const res = await fetch(`${URL_BASE}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: CLOUD_ANON, Authorization: `Bearer ${CLOUD_ANON}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    user?: { email?: string };
    error_description?: string;
    msg?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.msg || `auth ${res.status}`);
  }
  const user: AuthUser = {
    email: data.user?.email || "",
    token: data.access_token,
    refresh: data.refresh_token || "",
    expires: Date.now() + (data.expires_in ?? 3600) * 1000,
  };
  setAuth(user);
  return user;
}

function notifyAuthChanged() {
  try {
    window.dispatchEvent(new Event("raven-auth-changed"));
  } catch {
    /* ignore */
  }
}

export async function signUp(email: string, password: string): Promise<AuthUser> {
  const user = await authCall("signup", { email, password });
  await joinCloudSafe(user.token);
  await linkAccount(user.token);
  notifyAuthChanged();
  return user;
}

export async function signIn(email: string, password: string): Promise<AuthUser> {
  const user = await authCall("token?grant_type=password", { email, password });
  await joinCloudSafe(user.token);
  await linkAccount(user.token);
  notifyAuthChanged();
  return user;
}

export function signOut() {
  setAuth(null);
  notifyAuthChanged();
}

/** attaches this device's player row to the signed-in account */
export async function linkAccount(token?: string): Promise<boolean> {
  const t = token || authUser()?.token;
  if (!t) return false;
  try {
    const out = await rpcWith<{ ok?: boolean }>(t, "raven_link_account", { p_key: playerKey() });
    return !!out?.ok;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* cross-device progress (wallet, inventory, level …)                   */
/* ------------------------------------------------------------------ */
/** the whole save blob, stored per account once the device is linked */
export async function progressGet(): Promise<Record<string, unknown> | null> {
  try {
    const out = await rpc<Record<string, unknown>>("raven_progress_get", { p_key: playerKey() }, 9000);
    return out && typeof out === "object" ? out : null;
  } catch {
    return null;
  }
}

export async function progressPut(data: unknown): Promise<boolean> {
  try {
    await rpc("raven_progress_put", { p_key: playerKey(), p_data: data }, 9000);
    return true;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* friends / gifts / periods                                            */
/* ------------------------------------------------------------------ */
export interface MeInfo {
  name: string;
  avatar: string | null;
  code: string;
  email: string | null;
}

export interface FriendRow {
  name: string;
  avatar: string | null;
  online: boolean;
  last_seen: string | null;
}

export async function cloudMe(): Promise<MeInfo | null> {
  await joinCloudSafe();
  try {
    return await rpc<MeInfo | null>("raven_me", { p_key: playerKey() });
  } catch {
    return null;
  }
}

export async function addFriend(code: string): Promise<{ ok: boolean; reason?: string }> {
  await joinCloudSafe();
  try {
    return await rpc<{ ok: boolean; reason?: string }>("raven_friend_add", { p_key: playerKey(), p_code: code });
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function friendList(): Promise<FriendRow[]> {
  try {
    return (await rpc<FriendRow[]>("raven_friends_list", { p_key: playerKey() })) || [];
  } catch {
    return [];
  }
}

export async function removeFriend(name: string): Promise<void> {
  try {
    await rpc("raven_friend_remove", { p_key: playerKey(), p_name: name });
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* friend chat — every message self-destructs after 24 hours            */
/* ------------------------------------------------------------------ */
export interface ChatMsg {
  id: number;
  body: string;
  mine: boolean;
  at: string;
}

export interface ChatPing {
  unread: number;
  last: string;
  at: string | null;
}

export async function chatSend(withName: string, body: string): Promise<{ ok: boolean; reason?: string }> {
  await joinCloudSafe();
  try {
    return await rpc<{ ok: boolean; reason?: string }>("raven_chat_send", {
      p_key: playerKey(),
      p_with: withName,
      p_body: body.slice(0, 300),
    });
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function chatList(withName: string): Promise<ChatMsg[]> {
  try {
    const rows = await rpc<ChatMsg[]>("raven_chat_list", { p_key: playerKey(), p_with: withName });
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** names flagged as game creators (see raven_players.is_creator) */
export async function fetchCreators(): Promise<string[]> {
  try {
    const out = await rpc<string[] | null>("raven_creators", {}, 6000);
    return Array.isArray(out) ? out.filter((n): n is string => typeof n === "string") : [];
  } catch {
    return [];
  }
}

/** server-side purge of everything older than 24 hours */
export async function chatWipe(): Promise<void> {
  try {
    await rpc("raven_chat_wipe", {}, 6000);
  } catch {
    /* offline is fine, the next call will clean up */
  }
}

export async function chatInbox(): Promise<Record<string, ChatPing>> {
  try {
    const out = await rpc<Record<string, ChatPing>>("raven_chat_inbox", { p_key: playerKey() });
    return out && typeof out === "object" ? out : {};
  } catch {
    return {};
  }
}

export type BoardPeriod = "day" | "week" | "month" | "year" | "all";

export async function fetchPeriodBoard(mode: string, period: BoardPeriod, limit = 25, onlyOnline = false): Promise<BoardRow[]> {
  try {
    const rows = await rpc<BoardRow[]>("raven_board_period", {
      p_mode: mode,
      p_period: period,
      p_limit: limit,
      p_key: playerKey(),
      p_only_online: onlyOnline,
    });
    return (rows || []).map((r) => ({ ...r, value: Number(r.value), rank: Number(r.rank), isMe: !!r.isMe }));
  } catch {
    /* offline or blocked: an empty board is better than a crashed screen */
    return [];
  }
}

export interface PeriodPrize {
  ok: boolean;
  reason?: string;
  rank?: number;
  coins?: number;
  gems?: number;
}

export async function claimPeriodPrize(mode: string, period: BoardPeriod): Promise<PeriodPrize> {
  try {
    return await rpc<PeriodPrize>("raven_claim_period", { p_key: playerKey(), p_period: period, p_mode: mode });
  } catch {
    return { ok: false, reason: "error" };
  }
}

export interface GrantResult {
  coins: number;
  gems: number;
}

export async function claimGrants(): Promise<GrantResult> {
  try {
    return (await rpc<GrantResult>("raven_claim_grants", { p_key: playerKey() })) || { coins: 0, gems: 0 };
  } catch {
    return { coins: 0, gems: 0 };
  }
}

export interface GlobalChatRow {
  id: number;
  name: string;
  body: string;
  mine: boolean;
  at: number;
}

export async function globalList(afterId = 0, limit = 60): Promise<GlobalChatRow[]> {
  try {
    const rows = await rpc<GlobalChatRow[]>("raven_global_list", {
      p_key: playerKey(),
      p_after_id: afterId,
      p_limit: limit,
    });
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export async function globalSend(body: string): Promise<{ ok: boolean; reason?: string; id?: number; name?: string; body?: string; at?: number }> {
  await joinCloudSafe();
  try {
    return (await rpc<{ ok: boolean; reason?: string; id?: number; name?: string; body?: string; at?: number }>("raven_global_send", {
      p_key: playerKey(),
      p_body: body.slice(0, 220),
    })) || { ok: false, reason: "error" };
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function globalWipe(): Promise<boolean> {
  try {
    const r = await rpc<{ ok?: boolean }>("raven_global_wipe", {});
    return !!r?.ok;
  } catch {
    return false;
  }
}

export async function globalReport(msgId: number, reason = "spam"): Promise<boolean> {
  try {
    const r = await rpc<{ ok?: boolean }>("raven_global_report", { p_key: playerKey(), p_msg_id: msgId, p_reason: reason });
    return !!r?.ok;
  } catch {
    return false;
  }
}

export async function blockPlayer(targetName: string): Promise<boolean> {
  try {
    const r = await rpc<{ ok?: boolean }>("raven_player_block", { p_key: playerKey(), p_target_name: targetName });
    return !!r?.ok;
  } catch {
    return false;
  }
}

export interface AdminPlayerRow {
  player_key: string;
  friend_code: string | null;
  name: string;
  /** guests have no account yet — deposits fall back to the player key */
  email: string | null;
  online: boolean;
  last_seen: string | null;
  /** lifetime credits (claimed and pending) */
  coins: number;
  gems: number;
  /** actual current wallet balance in raven_progress */
  wallet_coins: number;
  wallet_gems: number;
  /** number of deposits the player has not picked up yet */
  pending: number;
  pending_coins: number;
  pending_gems: number;
  deposited: number;
}

/** every player (guests included), newest activity first — creator JWT required */
export async function adminPlayers(limit = 60): Promise<AdminPlayerRow[]> {
  try {
    const rows = await rpc<AdminPlayerRow[]>("raven_admin_players", { p_limit: limit });
    return (rows || []).map((r) => ({
      ...r,
      coins: Number(r.coins) || 0,
      gems: Number(r.gems) || 0,
      wallet_coins: Number(r.wallet_coins) || 0,
      wallet_gems: Number(r.wallet_gems) || 0,
      pending: Number(r.pending) || 0,
      pending_coins: Number(r.pending_coins) || 0,
      pending_gems: Number(r.pending_gems) || 0,
      deposited: Number(r.deposited) || 0,
    }));
  } catch {
    return [];
  }
}

export interface AdminDepositResult {
  ok: boolean;
  reason?: string;
  name?: string;
  email?: string | null;
  player_key?: string;
  online?: boolean;
  coins?: number;
  gems?: number;
  pending_coins?: number;
  pending_gems?: number;
}

/**
 * credit RayCoins/gems to one player (creator JWT required).
 * `playerKeyArg` targets an exact row (avoiding guest name collisions); `target`
 * may also be an email, player name or friend code.
 */
export async function adminDeposit(target: string, coins: number, gems: number, note = "admin", playerKeyArg?: string): Promise<AdminDepositResult> {
  try {
    return (await rpc<AdminDepositResult>("raven_admin_deposit", {
      p_target: target,
      p_coins: Math.min(Math.max(0, Math.round(coins)), 1000000000),
      p_gems: Math.min(Math.max(0, Math.round(gems)), 100000000),
      p_note: note.slice(0, 120),
      p_player_key: playerKeyArg || null,
    })) || { ok: false, reason: "error" };
  } catch (e) {
    return { ok: false, reason: (e instanceof Error ? e.message : String(e)).slice(0, 140) || "error" };
  }
}

export interface AdminGrantRow {
  name: string;
  email: string | null;
  coins: number;
  gems: number;
  note: string | null;
  created_at: string;
  claimed: boolean;
}

/** the deposit ledger, newest first — creator JWT required */
export async function adminGrantLog(limit = 20): Promise<AdminGrantRow[]> {
  try {
    const rows = await rpc<AdminGrantRow[]>("raven_admin_grant_log", { p_limit: limit });
    return (rows || []).map((r) => ({ ...r, coins: Number(r.coins) || 0, gems: Number(r.gems) || 0 }));
  } catch {
    return [];
  }
}

/* ------------------------------------------------------------------ */
/* gift codes (کد هدیه)                                                */
/* ------------------------------------------------------------------ */
export interface GiftRedeemResult {
  ok: boolean;
  /** not_found | already | used_up | expired | inactive | no_player | bad_code | error */
  reason?: string;
  code?: string;
  coins?: number;
  gems?: number;
  remaining?: number;
}

/** normalise a code the same way the server does, so the UI can echo it back */
export function giftNorm(code: string): string {
  return (code || "").toUpperCase().replace(/\s+/g, "");
}

/** a friendly random code: RAVEN-XXXX-XXXX (no 0/O/1/I to keep it readable) */
export function giftNewCode(): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const pick = (n: number) => Array.from({ length: n }, () => abc[Math.floor(Math.random() * abc.length)]).join("");
  return `RAVEN-${pick(4)}-${pick(4)}`;
}

/** redeem one code for this device's player; the reward lands via the grant queue */
export async function giftRedeem(code: string): Promise<GiftRedeemResult> {
  const clean = giftNorm(code);
  if (clean.length < 4) return { ok: false, reason: "bad_code" };
  try {
    const r = await rpc<GiftRedeemResult>("raven_gift_redeem", { p_key: playerKey(), p_code: clean });
    return r || { ok: false, reason: "error" };
  } catch (e) {
    return { ok: false, reason: (e instanceof Error ? e.message : String(e)).slice(0, 140) || "error" };
  }
}

export interface GiftCodeRow {
  code: string;
  coins: number;
  gems: number;
  max_uses: number;
  uses: number;
  active: boolean;
  note: string | null;
  created_at: string;
  expires_at: string | null;
  redeems: number;
}

/** create (or overwrite) a code — creator JWT required */
export async function adminGiftCreate(
  code: string,
  coins: number,
  gems: number,
  maxUses = 1,
  days: number | null = null,
  note = ""
): Promise<{ ok: boolean; reason?: string; code?: string }> {
  try {
    return await rpc<{ ok: boolean; reason?: string; code?: string }>("raven_gift_create", {
      p_code: giftNorm(code),
      p_coins: Math.min(Math.max(0, Math.round(coins)), 1000000000),
      p_gems: Math.min(Math.max(0, Math.round(gems)), 100000000),
      p_max_uses: Math.max(1, Math.round(maxUses)),
      p_days: days === null ? null : Math.max(0, Math.round(days)),
      p_note: note.slice(0, 120),
    });
  } catch (e) {
    return { ok: false, reason: (e instanceof Error ? e.message : String(e)).slice(0, 140) || "error" };
  }
}

/** every code, newest first — creator JWT required */
export async function adminGiftList(limit = 40): Promise<GiftCodeRow[]> {
  try {
    const r = await rpc<{ ok: boolean; rows?: GiftCodeRow[] }>("raven_gift_list", { p_limit: limit });
    return (r?.rows || []).map((x) => ({ ...x, coins: Number(x.coins) || 0, gems: Number(x.gems) || 0 }));
  } catch {
    return [];
  }
}

/** switch a code on or off — creator JWT required */
export async function adminGiftSet(code: string, active: boolean): Promise<boolean> {
  try {
    const r = await rpc<{ ok: boolean }>("raven_gift_set", { p_code: giftNorm(code), p_active: active });
    return !!r?.ok;
  } catch {
    return false;
  }
}

/** remove a code — creator JWT required */
export async function adminGiftDelete(code: string): Promise<boolean> {
  try {
    const r = await rpc<{ ok: boolean }>("raven_gift_delete", { p_code: giftNorm(code) });
    return !!r?.ok;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* room invites                                                        */
/* ------------------------------------------------------------------ */
export interface RoomInvite {
  id: number;
  from_name: string;
  from_avatar: string | null;
  code: string;
  map: string | null;
  mode: string | null;
  age: number;
}

/** pull a friend into my room code; `target` is their friend code or exact name */
export async function inviteFriend(code: string, map: string, mode: string, target: string): Promise<{ ok: boolean; reason?: string }> {
  try {
    return await rpc<{ ok: boolean; reason?: string }>("raven_room_invite", {
      p_key: playerKey(),
      p_code: code,
      p_map: map,
      p_mode: mode,
      p_target: target,
    });
  } catch {
    return { ok: false, reason: "error" };
  }
}

/** invite every friend that is online right now */
export async function inviteOnline(code: string, map: string, mode: string): Promise<number> {
  try {
    const res = await rpc<{ ok: boolean; sent?: number }>("raven_room_invite_online", {
      p_key: playerKey(),
      p_code: code,
      p_map: map,
      p_mode: mode,
    });
    return res?.sent ?? 0;
  } catch {
    return 0;
  }
}

/** invites waiting for this device */
export async function invitesIn(): Promise<RoomInvite[]> {
  try {
    const rows = await rpc<RoomInvite[]>("raven_invites_in", { p_key: playerKey() });
    return (rows || []).filter((r) => r && r.code);
  } catch {
    return [];
  }
}

export async function inviteSeen(id: number): Promise<void> {
  try {
    await rpc("raven_invite_seen", { p_key: playerKey(), p_id: id });
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* senior console — root RPCs                                          */
/* a separate secret code, every mutation written to raven_root_log    */
/* ------------------------------------------------------------------ */
/** jsonb can come back as an array or as an encoded string depending on the client path */
function asRows<T>(v: unknown): T[] {
  if (Array.isArray(v)) return v as T[];
  if (typeof v === "string") {
    try {
      const parsed = JSON.parse(v);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export interface RootPlayerRow {
  id: string;
  name: string;
  email: string | null;
  pkey: string;
  creator: boolean;
  last_seen: string | null;
  online: boolean;
  coins: number;
  gems: number;
  xp: number;
  skins: number;
  weapons: number;
  matches: number;
}

export interface RootScoreRow {
  id: number;
  name: string;
  email: string | null;
  pkey: string;
  mode: string;
  value: number;
  kills: number;
  headshots: number;
  created_at: string;
}

export interface RootLogRow {
  id: number;
  action: string;
  detail: string | null;
  created_at: string;
}

/** accounts with their live wallet, newest activity first — creator JWT required */
export async function rootSearch(q = "", limit = 60): Promise<RootPlayerRow[]> {
  try {
    const rows = asRows<RootPlayerRow>(await rpc<unknown>("raven_root_search", { p_q: q, p_limit: limit }));
    return rows.map((r) => ({
      ...r,
      coins: Number(r.coins) || 0,
      gems: Number(r.gems) || 0,
      xp: Number(r.xp) || 0,
      skins: Number(r.skins) || 0,
      weapons: Number(r.weapons) || 0,
      matches: Number(r.matches) || 0,
    }));
  } catch {
    return [];
  }
}

/** rewrite an account: profile fields plus a patch merged into its cloud save */
export async function rootUpdate(
  key: string,
  patch: { name?: string | null; email?: string | null; creator?: boolean | null; data?: Record<string, unknown> | null },
): Promise<{ ok: boolean; reason?: string }> {
  try {
    return await rpc<{ ok: boolean; reason?: string }>("raven_root_update", {
      p_key: key,
      p_name: patch.name ?? null,
      p_email: patch.email ?? null,
      p_creator: patch.creator ?? null,
      p_patch: patch.data ?? null,
    });
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function rootBoard(mode: string | null, period = "all", limit = 60): Promise<RootScoreRow[]> {
  try {
    const rows = asRows<RootScoreRow>(await rpc<unknown>("raven_root_board", { p_mode: mode, p_period: period, p_limit: limit }));
    return rows.map((r) => ({ ...r, id: Number(r.id), value: Number(r.value), kills: Number(r.kills), headshots: Number(r.headshots) }));
  } catch {
    return [];
  }
}

export async function rootBoardSet(
  id: number,
  v: { value?: number; kills?: number; headshots?: number; mode?: string },
): Promise<boolean> {
  try {
    await rpc("raven_root_board_set", {
      p_id: id,
      p_value: v.value ?? null,
      p_kills: v.kills ?? null,
      p_headshots: v.headshots ?? null,
      p_mode: v.mode ?? null,
    });
    return true;
  } catch {
    return false;
  }
}

export async function rootBoardDelete(id: number): Promise<boolean> {
  try {
    await rpc("raven_root_board_delete", { p_id: id });
    return true;
  } catch {
    return false;
  }
}

export async function rootBoardClear(mode: string): Promise<number> {
  try {
    const r = await rpc<{ ok: boolean; rows: number }>("raven_root_board_clear", { p_mode: mode });
    return Number(r?.rows) || 0;
  } catch {
    return 0;
  }
}

export async function rootBoardAdd(
  name: string,
  mode: string,
  value: number,
  kills = 0,
  headshots = 0,
): Promise<boolean> {
  try {
    await rpc("raven_root_board_add", {
      p_name: name,
      p_mode: mode,
      p_value: value,
      p_kills: kills,
      p_headshots: headshots,
    });
    return true;
  } catch {
    return false;
  }
}

export async function rootLog(limit = 40): Promise<RootLogRow[]> {
  try {
    return asRows<RootLogRow>(await rpc<unknown>("raven_root_log_list", { p_limit: limit }));
  } catch {
    return [];
  }
}
