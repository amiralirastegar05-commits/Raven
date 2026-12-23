/* ------------------------------------------------------------------ */
/* the lobby channel — one public chat room for everybody in the app   */
/* ------------------------------------------------------------------ */
/**
 * The old build had a global chat next to the friend DMs. Message history is
 * kept on the phone (localStorage) and new lines travel over the same Supabase
 * presence channel that carries the "who is nearby" list, so the room needs no
 * extra server table. Messages are ephemeral: whoever is online sees them.
 */
import { useEffect, useState } from "react";
import { openPresence, type PresenceLink } from "./realtime";

export interface GlobalMsg {
  id: string;
  name: string;
  body: string;
  at: number;
  mine: boolean;
}

const KEY = "raven.chat.global";
const TOPIC = "lobby-chat";
const LIMIT = 80;

const load = (): GlobalMsg[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((m): m is GlobalMsg => !!m && typeof m === "object" && typeof (m as GlobalMsg).body === "string")
      .slice(-LIMIT);
  } catch {
    return [];
  }
};

let msgs: GlobalMsg[] = load();
let unread = 0;
let link: PresenceLink | null = null;
let who = "";
const subs = new Set<() => void>();
const bump = () => subs.forEach((f) => f());

const persist = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(msgs.slice(-LIMIT)));
  } catch {
    /* storage full — the thread still lives in memory */
  }
};

const push = (m: GlobalMsg) => {
  msgs = [...msgs.slice(-(LIMIT - 1)), m];
  persist();
  bump();
};

/** open the channel once, from App, so unread counts work outside the screen */
export function startGlobalChat(name: string, skin: string) {
  who = name || "Player";
  if (link) return;
  link = openPresence(
    TOPIC,
    { id: `c${Math.random().toString(36).slice(2, 8)}`, name: who, skin: skin || "rookie" },
    () => {},
    (event, payload) => {
      if (event !== "gmsg" || !payload || typeof payload !== "object") return;
      const p = payload as { id?: string; name?: string; body?: string; at?: number };
      const body = String(p.body || "").slice(0, 220).trim();
      if (!body) return;
      const id = String(p.id || `${p.at || 0}${p.name || ""}`);
      if (msgs.some((m) => m.id === id)) return;
      push({ id, name: String(p.name || "Player").slice(0, 18), body, at: Number(p.at) || Date.now(), mine: false });
      unread += 1;
      bump();
    },
    () => {
      link = null;
    }
  );
}

export function sendGlobal(body: string): boolean {
  const text = body.trim().slice(0, 220);
  if (!text) return false;
  const msg: GlobalMsg = {
    id: `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: who || "Player",
    body: text,
    at: Date.now(),
    mine: true,
  };
  push(msg);
  link?.broadcast("gmsg", { id: msg.id, name: msg.name, body: msg.body, at: msg.at });
  return true;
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
  return { msgs, unread, send: sendGlobal, clear: clearGlobalUnread, online: !!link };
}
