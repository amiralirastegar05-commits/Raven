/**
 * Wi-Fi / online duel networking.
 *
 * Transport: Supabase Realtime (broadcast + presence) — the host and the guests
 * all join one Realtime channel named after the short room code, so no
 * peer-to-peer NAT traversal (STUN/TURN) is involved and the old public
 * PeerJS signalling server is no longer needed.
 *
 * Topology: every client broadcasts its own packets to the channel; hit
 * messages carry a `to` field so only the target applies them.
 */
import { useEffect, useState } from "react";
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";

/* ------------------------------------------------------------------ */
/* project credentials (public anon key – safe to ship in the client)  */
/* ------------------------------------------------------------------ */
export const SUPABASE_URL = "https://xorsueznslmcmkfqizqn.supabase.co";
export const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhvcnN1ZXpuc2xtY21rZnFpenFuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUxMDAxNTksImV4cCI6MjExMDY3NjE1OX0.9SE8NIOqDJ8juZOe4w5rzTAM1SPu4OotmU87fn_Va5I";

export type NetPlayerInfo = { id: string; name: string; skin: string };

/** high frequency gameplay traffic */
export type GameMsg =
  | {
      t: "st";
      f: string;
      x: number; y: number; z: number;
      yaw: number; pitch: number; hp: number;
      a: number; vx: number; vz: number;
    }
  | { t: "sh"; f: string; ox: number; oy: number; oz: number; ex: number; ey: number; ez: number }
  | { t: "hit"; f: string; to: string; dmg: number; head: number };

/** lobby traffic */
export type CtrlMsg =
  | { t: "hello"; info: NetPlayerInfo }
  | { t: "roster"; players: NetPlayerInfo[] }
  | { t: "start"; map: string; duration: number; players: NetPlayerInfo[] }
  | { t: "bye" };

export type NetMsg = GameMsg | CtrlMsg;

export type NetRole = "host" | "guest";
export type NetPhase = "idle" | "creating" | "lobby" | "connecting" | "error" | "closed";

export interface MatchConfig {
  map: string;
  duration: number;
  players: NetPlayerInfo[];
}

type Presence = { id: string; name: string; skin: string; role: NetRole; at: number };

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CHANNEL_PREFIX = "raven-room-";
const MAX_PLAYERS = 4;
/** how long a guest waits for the host to show up before "room not found" */
const JOIN_LOOKUP_MS = 5000;

const randCode = (n = 5) => {
  let s = "";
  for (let i = 0; i < n; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
};

/** quick reachability probe used by the "test connection" button */
export async function probeServer(): Promise<{ ok: boolean; ms: number }> {
  const t0 = performance.now();
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 6000);
    const r = await fetch(`${SUPABASE_URL}/rest/v1/?apikey=${encodeURIComponent(SUPABASE_ANON_KEY)}`, {
      method: "GET",
      signal: ctrl.signal,
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    });
    window.clearTimeout(timer);
    return { ok: r.status < 500, ms: Math.round(performance.now() - t0) };
  } catch {
    return { ok: false, ms: Math.round(performance.now() - t0) };
  }
}

export class NetSession {
  role: NetRole = "host";
  phase: NetPhase = "idle";
  code = "";
  error = "";
  self: NetPlayerInfo = { id: "host", name: "Player", skin: "rookie" };
  players: NetPlayerInfo[] = [];
  /** true once the realtime channel is subscribed and messages can flow */
  live = false;

  onGame: ((from: string, msg: GameMsg) => void) | null = null;
  onStart: ((cfg: MatchConfig) => void) | null = null;
  onPeerGone: ((id: string) => void) | null = null;

  private client: SupabaseClient | null = null;
  private channel: RealtimeChannel | null = null;
  private subs = new Set<() => void>();
  private joinTimer = 0;
  private hostTimer = 0;
  private lastState: { x: number; y: number; z: number; yaw: number; pitch: number; at: number } | null = null;
  private startSeen = false;

  get selfId() {
    return this.self.id;
  }

  get isHost() {
    return this.role === "host";
  }

  get others(): NetPlayerInfo[] {
    return this.players.filter((p) => p.id !== this.self.id);
  }

  /* ---------------------------------------------------------------- */
  /* react glue                                                        */
  /* ---------------------------------------------------------------- */
  subscribe(fn: () => void) {
    this.subs.add(fn);
    return () => {
      this.subs.delete(fn);
    };
  }

  private notify() {
    this.subs.forEach((f) => {
      try {
        f();
      } catch {
        /* ignore */
      }
    });
  }

  private fail(reason: string) {
    this.phase = "error";
    this.error = reason;
    this.notify();
  }

  /* ---------------------------------------------------------------- */
  /* channel plumbing                                                  */
  /* ---------------------------------------------------------------- */
  private makeChannel(code: string) {
    if (!this.client) {
      this.client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { params: { eventsPerSecond: 40 } },
      });
    }
    const ch = this.client.channel(`${CHANNEL_PREFIX}${code}`, {
      config: {
        broadcast: { self: false, ack: false },
        presence: { key: this.self.id },
      },
    });
    this.channel = ch;

    ch.on("broadcast", { event: "m" }, ({ payload }) => this.handleData(payload as NetMsg));
    ch.on("presence", { event: "sync" }, () => this.syncRoster());
    return ch;
  }

  private subscribeChannel(onReady: () => void) {
    const ch = this.channel;
    if (!ch) return;
    let attempts = 0;
    const start = () => {
      ch.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          this.live = true;
          void ch.track({ ...this.self, role: this.role, at: Date.now() } satisfies Presence);
          onReady();
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          attempts += 1;
          this.live = false;
          if (attempts <= 4 && this.phase !== "idle") {
            // a channel instance can only be joined once -> build a fresh one
            try {
              void this.client?.removeChannel(ch);
            } catch {
              /* ignore */
            }
            window.setTimeout(() => {
              if (this.phase === "idle") return;
              this.makeChannel(this.code);
              this.subscribeChannel(onReady);
            }, 900 * attempts);
            return;
          }
          if (this.phase !== "idle") this.fail("network");
        }
      });
    };
    start();
  }

  /** rebuild the player list from the realtime presence state */
  private syncRoster() {
    const ch = this.channel;
    if (!ch) return;
    const state = ch.presenceState() as Record<string, Presence[]>;
    const found: (NetPlayerInfo & { role: NetRole; at: number })[] = [];
    Object.keys(state).forEach((key) => {
      const first = state[key]?.[0];
      if (!first) return;
      const id = key || first.id;
      found.push({ id, name: first.name || "Player", skin: first.skin || "rookie", role: first.role, at: first.at || 0 });
    });
    if (!found.length) return;
    // host first, then the order in which players joined
    found.sort((a, b) => (a.role === b.role ? a.at - b.at : a.role === "host" ? -1 : 1));
    const before = this.players.map((p) => p.id);
    this.players = found.slice(0, MAX_PLAYERS).map(({ id, name, skin }) => ({ id, name, skin }));
    const after = this.players.map((p) => p.id);

    if (this.role === "guest") {
      const host = found.find((p) => p.role === "host");
      if (!host && this.phase === "lobby" && before.length) {
        this.fail("hostGone");
        return;
      }
      if (host && this.phase === "connecting") {
        this.phase = "lobby";
        window.clearTimeout(this.joinTimer);
      }
      const myIndex = found.findIndex((p) => p.id === this.self.id);
      if (myIndex >= MAX_PLAYERS) {
        this.fail("full");
        return;
      }
    }
    before.forEach((id) => {
      if (!after.includes(id)) this.onPeerGone?.(id);
    });
    this.notify();
  }

  /* ---------------------------------------------------------------- */
  /* host                                                              */
  /* ---------------------------------------------------------------- */
  host(name: string, skin: string) {
    this.reset();
    this.role = "host";
    this.phase = "creating";
    this.self = { id: "host", name, skin };
    this.players = [this.self];
    this.code = randCode();
    this.makeChannel(this.code);
    this.subscribeChannel(() => {
      if (this.phase === "creating") this.phase = "lobby";
      this.notify();
    });
    // safety net: if the channel never subscribes, tell the user instead of spinning forever
    this.hostTimer = window.setTimeout(() => {
      if (this.phase === "creating" && !this.live) this.fail("network");
    }, 12000);
  }

  /* ---------------------------------------------------------------- */
  /* guest                                                             */
  /* ---------------------------------------------------------------- */
  join(rawCode: string, name: string, skin: string) {
    this.reset();
    this.role = "guest";
    this.phase = "connecting";
    this.code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    this.self = { id: "g" + randCode(4), name, skin };
    this.players = [this.self];
    this.makeChannel(this.code);
    this.subscribeChannel(() => this.notify());
    this.joinTimer = window.setTimeout(() => {
      if (this.phase !== "connecting") return;
      const state = this.channel?.presenceState() as Record<string, Presence[]> | undefined;
      const hasHost = state ? Object.values(state).some((list) => list?.[0]?.role === "host") : false;
      if (hasHost) return;
      this.fail(this.live ? "badCode" : "network");
    }, JOIN_LOOKUP_MS);
  }

  /* ---------------------------------------------------------------- */
  /* traffic                                                           */
  /* ---------------------------------------------------------------- */
  private send(msg: NetMsg) {
    const ch = this.channel;
    if (!ch || !this.live) return;
    void ch.send({ type: "broadcast", event: "m", payload: msg });
  }

  private handleData(msg: NetMsg) {
    if (!msg || typeof msg !== "object" || !("t" in msg)) return;

    if (msg.t === "hello") {
      // presence already carries the roster, nothing else to do
      return;
    }

    if (msg.t === "roster") {
      if (Array.isArray(msg.players) && msg.players.length > this.players.length) {
        this.players = msg.players;
        this.notify();
      }
      return;
    }

    if (msg.t === "start") {
      if (this.role === "host" || this.startSeen) return;
      this.startSeen = true;
      this.players = msg.players;
      this.phase = "lobby";
      this.notify();
      this.onStart?.({ map: msg.map, duration: msg.duration, players: msg.players });
      return;
    }

    if (msg.t === "bye") {
      // presence sync handles the roster update / hostGone detection
      return;
    }

    /* ---- gameplay packets ---- */
    const from = msg.f;
    if (!from || from === this.self.id) return;
    if (msg.t === "hit" && msg.to !== this.self.id) return;
    this.onGame?.(from, msg);
  }

  /* ---------------------------------------------------------------- */
  /* public API used by the game                                       */
  /* ---------------------------------------------------------------- */
  startMatch(map: string, duration: number) {
    if (this.role !== "host") return;
    const players = this.players.slice(0, MAX_PLAYERS);
    const packet = { t: "start", map, duration, players } satisfies CtrlMsg;
    // a couple of repeats: broadcast is fire-and-forget
    this.send(packet);
    window.setTimeout(() => this.send(packet), 260);
    window.setTimeout(() => this.send(packet), 620);
    this.onStart?.({ map, duration, players });
  }

  sendGame(msg: GameMsg) {
    // cheap idle-throttle: standing still only needs a keep-alive a few times/s
    if (msg.t === "st") {
      const prev = this.lastState;
      const same =
        prev &&
        Math.abs(prev.x - msg.x) < 0.02 &&
        Math.abs(prev.y - msg.y) < 0.02 &&
        Math.abs(prev.z - msg.z) < 0.02 &&
        Math.abs(prev.yaw - msg.yaw) < 0.01 &&
        Math.abs(prev.pitch - msg.pitch) < 0.01;
      const now = performance.now();
      if (same && prev && now - prev.at < 400) return;
      this.lastState = { x: msg.x, y: msg.y, z: msg.z, yaw: msg.yaw, pitch: msg.pitch, at: now };
    }
    this.send(msg);
  }

  leave() {
    this.send({ t: "bye" });
    this.reset();
    this.notify();
  }

  reset() {
    window.clearTimeout(this.joinTimer);
    window.clearTimeout(this.hostTimer);
    if (this.channel) {
      try {
        void this.channel.untrack();
        void this.client?.removeChannel(this.channel);
      } catch {
        /* ignore */
      }
    }
    if (this.client) {
      try {
        this.client.realtime.disconnect();
      } catch {
        /* ignore */
      }
    }
    this.channel = null;
    this.client = null;
    this.live = false;
    this.lastState = null;
    this.startSeen = false;
    this.phase = "idle";
    this.error = "";
    this.code = "";
    this.players = [this.self];
    this.onGame = null;
    this.onStart = null;
    this.onPeerGone = null;
  }
}

/** tiny react binding – re-renders the caller whenever the session changes */
export function useNetSession(session: NetSession | null) {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!session) return;
    return session.subscribe(() => bump((x) => x + 1));
  }, [session]);
  return session;
}
