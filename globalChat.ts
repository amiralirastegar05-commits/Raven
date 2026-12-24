/* ------------------------------------------------------------------ */
/* the lobby channel — one persistent 24h public chat room            */
/* ------------------------------------------------------------------ */
/**
 * Messages persist in Supabase (`raven_global_chat`, auto-pruned after 24h)
 * with server-side rate limit (3s), profanity/URL masking, block list and
 * report support. New lines also travel over Supabase Realtime broadcast so
 * online players see them instantly; a slow poll backfills anything missed.
 */
import { useEffect, useState } from "react";
import { openPresence, type PresenceLink } from "./realtime";
import { globalList, globalSend, globalReport, blockPlayer } from "./cloud";
import { getSave } from "./storage";

export interface GlobalMsg {
  id: string;
  dbId?: number;
  name: string;
  body: string;
  at: number;
  mine: boolean;
}

const KEY = "raven.chat.global";
const TOPIC = "lobby-chat";
const LIMIT = 80;
const DAY_MS = 24 * 60 * 60 * 1000;

const load = (): GlobalMsg[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    const minAt = Date.now() - DAY_MS;
    return raw
      .filter((m): m is GlobalMsg => !!m && typeof m === "object" && typeof (m as GlobalMsg).body === "string" && (m as GlobalMsg).at > minAt)
      .slice(-LIMIT);
  } catch {
    return [];
  }
};

let msgs: GlobalMsg[] = load();
let lastDbId = msgs.reduce((m, x) => Math.max(m, x.dbId || 0), 0);
let unread = 0;
let watching = false;
let link: PresenceLink | null = null;
let started = false;
let pollId = 0;
let reconnectId = 0;
const subs = new Set<() => void>();
const bump = () => subs.forEach((f) => f());

const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(msgs.slice(-LIMIT)));
  } catch {
    /* storage full — the thread still lives in memory */
  }
};

const addMsg = (m: GlobalMsg, countUnread: boolean) => {
  if (msgs.some((x) => x.id === m.id || (m.dbId && x.dbId === m.dbId))) return;
  const next = [...msgs, m]
    .filter((x) => x.at > Date.now() - DAY_MS)
    .sort((a, b) => a.at - b.at)
    .slice(-LIMIT);
  msgs = next;
  if (m.dbId && m.dbId > lastDbId) lastDbId = m.dbId;
  persist();
  if (countUnread && !m.mine && !watching) unread += 1;
  bump();
};

async function pullHistory(initial = false) {
  const rows = await globalList(initial ? 0 : lastDbId, 60);
  if (initial && rows.length) {
    msgs = rows.map((r) => ({ id: `db-${r.id}`, dbId: r.id, name: r.name, body: r.body, at: r.at, mine: r.mine })).slice(-LIMIT);
    lastDbId = rows.reduce((m, r) => Math.max(m, r.id), 0);
    persist();
    bump();
    return;
  }
  for (const r of rows) {
    addMsg({ id: `db-${r.id}`, dbId: r.id, name: r.name, body: r.body, at: r.at, mine: r.mine }, true);
  }
}

function connectSocket() {
  if (link) return;
  const s = getSave();
  link = openPresence(
    TOPIC,
    { id: `c${Math.random().toString(36).slice(2, 8)}`, name: s.name || "Player", skin: s.skin || "rookie" },
    () => {},
    (event, payload) => {
      if (event !== "gmsg" || !payload || typeof payload !== "object") return;
      const p = payload as { id?: string; dbId?: number; name?: string; body?: string; at?: number };
      const body = String(p.body || "").slice(0, 220).trim();
      if (!body) return;
      const dbId = Number(p.dbId) || undefined;
      const id = dbId ? `db-${dbId}` : String(p.id || `${p.at || 0}${p.name || ""}`);
      addMsg({ id, dbId, name: String(p.name || "Player").slice(0, 18), body, at: Number(p.at) || Date.now(), mine: false }, true);
    },
    () => {
      link = null;
      window.clearTimeout(reconnectId);
      reconnectId = window.setTimeout(() => {
        if (started && !link) connectSocket();
      }, 15_000);
    }
  );
}

/** open the channel once from App; history loads from DB and socket auto-reconnects */
export function startGlobalChat() {
  if (started) return;
  started = true;
  void pullHistory(true);
  connectSocket();
  pollId = window.setInterval(() => {
    if (document.visibilityState === "visible") void pullHistory(false);
  }, 15_000);
}

export function setGlobalWatching(on: boolean) {
  watching = on;
  if (on && unread) {
    unread = 0;
    bump();
  }
}

export async function sendGlobal(body: string): Promise<{ ok: boolean; reason?: string }> {
  const text = body.trim().slice(0, 220);
  if (!text) return { ok: false, reason: "empty" };
  const liveName = getSave().name || "Player";
  const r = await globalSend(text);
  if (!r.ok) {
    return { ok: false, reason: r.reason || "offline" };
  }
  const msg: GlobalMsg = {
    id: r.id ? `db-${r.id}` : `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    dbId: r.id,
    name: r.name || liveName,
    body: r.body || text,
    at: r.at || Date.now(),
    mine: true,
  };
  addMsg(msg, false);
  link?.broadcast("gmsg", { id: msg.id, dbId: msg.dbId, name: msg.name, body: msg.body, at: msg.at });
  return { ok: true };
}

export async function refreshGlobal() {
  await pullHistory(true);
}

export async function reportGlobal(dbId: number) {
  return globalReport(dbId);
}

export async function blockGlobalName(name: string) {
  const ok = await blockPlayer(name);
  if (ok) {
    msgs = msgs.filter((m) => m.name !== name || m.mine);
    persist();
    bump();
  }
  return ok;
}

export function clearGlobalUnread() {
  if (!unread) return;
  unread = 0;
  bump();
}

export function useGlobalChat() {
  const [, force] = useState(0);
  useEffect(() => {
    const f = () => force((n) => n + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  return {
    msgs,
    unread,
    send: sendGlobal,
    clear: clearGlobalUnread,
    refresh: refreshGlobal,
    report: reportGlobal,
    block: blockGlobalName,
    setWatching: setGlobalWatching,
    online: !!link,
  };
}

/** optional cleanup (for hot reload) */
export function stopGlobalChat() {
  started = false;
  window.clearInterval(pollId);
  window.clearTimeout(reconnectId);
  link?.stop();
  link = null;
}
