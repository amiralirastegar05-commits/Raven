/**
 * Wi-Fi / online duel networking.
 *
 * Transport, in order of preference:
 *   1. a private relay (Cloudflare Worker + Durable Object, see /relay) when one
 *      is compiled in or passed with ?relay= — lowest latency, no quota
 *   2. every public MQTT broker that answers, joined at once as a mesh
 * Nobody has to configure anything: the room is a short code, the mesh removes
 * single-broker outages, and packets are de-duplicated by (sender, sequence).
 *
 * Because a public broker has no presence API we keep a small heartbeat:
 * every client publishes a "hb" packet every 2 s, the host turns the peers it
 * has seen recently into a roster, and guests treat a silent host as gone.
 */
import { useEffect, useState } from "react";
import mqtt, { type MqttClient } from "mqtt";
import { openRoom, type RoomLink } from "./realtime";


export type NetPlayerInfo = { id: string; name: string; skin: string; /** 0 blue / 1 red in team deathmatch */ team?: number };

/** high frequency gameplay traffic */
export type GameMsg =
  | {
      t: "st";
      f: string;
      x: number; y: number; z: number;
      yaw: number; pitch: number; hp: number;
      a: number; vx: number; vz: number;
      /** armor left (0..100) */
      ar?: number;
      /** equipped weapon id */
      w?: string;
    }
  | { t: "sh"; f: string; ox: number; oy: number; oz: number; ex: number; ey: number; ez: number }
  | { t: "hit"; f: string; to: string; dmg: number; head: number; /** 1 = ignores armor (grenade) */ g?: number }
  | { t: "kill"; f: string; victim: string; killer: string; head: number }
  | { t: "nade"; f: string; k: string; x: number; y: number; z: number; vx: number; vy: number; vz: number }
  | { t: "boom"; f: string; k: string; x: number; y: number; z: number };

/** lobby traffic */
export type CtrlMsg =
  | { t: "hello"; info: NetPlayerInfo; role: NetRole }
  | { t: "hb"; id: string; name: string; skin: string; role: NetRole; ts?: number }
  | { t: "pong"; to: string; ts: number; id: string }
  | { t: "roster"; players: NetPlayerInfo[] }
  | { t: "start"; map: string; duration: number; players: NetPlayerInfo[]; mode?: string }
  | { t: "bye"; id: string };

export type NetMsg = GameMsg | CtrlMsg;

export type NetRole = "host" | "guest";
export type NetPhase = "idle" | "creating" | "lobby" | "connecting" | "error" | "closed";

export interface MatchConfig {
  map: string;
  duration: number;
  players: NetPlayerInfo[];
  /** online rooms only host these three rule sets */
  mode: "ffa" | "tdm" | "duel";
}

/** public brokers – none of them needs an account; tried in order */
export const BROKERS = [
  "wss://broker.emqx.io:8084/mqtt",
  // port 443 sneaks through networks that block other websocket ports
  "wss://mqtt.eclipseprojects.io:443/mqtt",
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://test.mosquitto.org:8081/mqtt",
];

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** trims a pasted url and adds the scheme when the player forgot it */
function cleanRelay(url: string): string {
  const v = url.trim().replace(/\/+$/, "");
  if (!v) return "";
  if (/^(https?|wss?):\/\//i.test(v)) return v;
  return "https://" + v;
}

/**
 * The relay is optional: players never configure anything. Leave this empty and
 * the game uses the public broker mesh; fill it in later (one shared address for
 * everybody) and every client silently prefers it.
 */
export const DEFAULT_RELAY = "";

/** relay url for this client: the ?relay= debug override wins over the default */
export function relayBaseUrl(): string {
  try {
    const q = typeof location !== "undefined" ? new URLSearchParams(location.search).get("relay") : null;
    if (q) return cleanRelay(q);
    const saved = localStorage.getItem(RELAY_KEY) || DEFAULT_RELAY;
    if (saved) return cleanRelay(saved);
  } catch {
    /* ignore */
  }
  return "";
}
export const RELAY_KEY = "raven.relay.url";

export function setRelayBaseUrl(url: string) {
  try {
    if (cleanRelay(url)) localStorage.setItem(RELAY_KEY, cleanRelay(url));
    else localStorage.removeItem(RELAY_KEY);
  } catch {
    /* ignore */
  }
}
const TOPIC_PREFIX = "raven-arena/v1/room/";
/** how many public brokers we join at once */
const MAX_BROKERS = 4;
/** give up on a single broker after this long */
const BROKER_OPEN_MS = 6000;
const RELAY_OPEN_MS = 6000;
/** a broker that dropped is re-attached this often, up to MAX_RETRY times */
const RETRY_MS = 4000;
const MAX_RETRY = 4;
const MAX_PLAYERS = 4;
const HB_MS = 2000;
const PEER_TTL_MS = 8000;
const HOST_TTL_MS = 10000;
const JOIN_LOOKUP_MS = 7000;
const HOST_OPEN_MS = 12000;

const randCode = (n = 5) => {
  let s = "";
  for (let i = 0; i < n; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
};

/** quick reachability probe used by the "test connection" button */
export async function probeServer(): Promise<{ ok: boolean; ms: number; via: "relay" | "realtime" | "mesh"; links: number }> {
  const t0 = performance.now();
  const relay = relayBaseUrl();
  if (relay) {
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), RELAY_OPEN_MS);
      const res = await fetch(`${relay.replace(/^ws/, "http")}/health`, { signal: ctrl.signal });
      window.clearTimeout(timer);
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (res.ok && body?.ok) return { ok: true, ms: Math.round(performance.now() - t0), via: "relay", links: 1 };
    } catch {
      /* fall back to the broker check below */
    }
  }
  // the room transport is Supabase Realtime; the brokers are only the fallback
  const rt = await probeRealtime();
  if (rt.ok) return { ok: true, ms: rt.ms, via: "realtime", links: 1 };
  const results = await Promise.all(BROKERS.map((url) => probeBroker(url)));
  const alive = results.filter((r) => r.ok);
  return {
    ok: alive.length > 0,
    ms: alive.length ? Math.min(...alive.map((r) => r.ms)) : Math.round(performance.now() - t0),
    via: "mesh",
    links: alive.length,
  };
}

/** does the Supabase Realtime socket answer? (the room's first choice) */
function probeRealtime(): Promise<{ ok: boolean; ms: number }> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    let done = false;
    let timer = 0;
    const link = openRoom(
      `probe${randCode(4)}`,
      () => {},
      () => finish(true),
      () => finish(false)
    );
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      window.clearTimeout(timer);
      try { link.stop(); } catch { /* ignore */ }
      resolve({ ok, ms: Math.round(performance.now() - t0) });
    };
    timer = window.setTimeout(() => finish(false), 6500);
  });
}

function probeBroker(url: string): Promise<{ ok: boolean; ms: number }> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      resolve({ ok, ms: Math.round(performance.now() - t0) });
    };
    try {
      // mqtt.js is already in the bundle and speaks the broker handshake
      const client = mqtt.connect(url, {
        clientId: `raven_probe_${Math.random().toString(16).slice(2, 10)}`,
        clean: true,
        connectTimeout: BROKER_OPEN_MS,
        reconnectPeriod: 0,
        protocolVersion: 4,
      });
      const timer = window.setTimeout(() => {
        try {
          client.end(true);
        } catch {
          /* ignore */
        }
        finish(false);
      }, BROKER_OPEN_MS);
      client.on("connect", () => {
        window.clearTimeout(timer);
        try {
          client.end(true);
        } catch {
          /* ignore */
        }
        finish(true);
      });
      client.on("error", () => {
        window.clearTimeout(timer);
        try {
          client.end(true);
        } catch {
          /* ignore */
        }
        finish(false);
      });
    } catch {
      finish(false);
    }
  });
}

type Peer = NetPlayerInfo & { role: NetRole; seen: number };

export class NetSession {
  role: NetRole = "host";
  phase: NetPhase = "idle";
  code = "";
  error = "";
  self: NetPlayerInfo = { id: "host", name: "Player", skin: "rookie" };
  players: NetPlayerInfo[] = [];
  /** true once the broker connection + subscription are ready */
  live = false;
  broker = "";

  onGame: ((from: string, msg: GameMsg) => void) | null = null;
  onStart: ((cfg: MatchConfig) => void) | null = null;
  onPeerGone: ((id: string) => void) | null = null;

  /** every broker we are joined to, so packets reach the room even if one dies */
  private clients = new Map<string, MqttClient>();
  private active = new Set<string>();
  private retries = new Set<number>();
  private seenSeq = new Map<string, { max: number; set: Set<number> }>();
  private lastRosterSeq = new Map<string, number>();
  /** brokers that carry the high frequency packets — same pair on every client */
  private primary = new Set<string>();
  private readySent = false;
  private seq = 0;
  /** bumped by reset() so late timers from an old room cannot touch a new one */
  private gen = 0;
  private ws: WebSocket | null = null;
  /** the Supabase Realtime channel – the transport that actually gets through */
  private rt: RoomLink | null = null;
  private brokers: string[];
  private topic = "";
  private subs = new Set<() => void>();
  private peers = new Map<string, Peer>();
  private hbTimer = 0;
  private joinTimer = 0;
  private openTimer = 0;
  private startSeen = false;
  private lastState: { x: number; y: number; z: number; yaw: number; pitch: number; at: number } | null = null;
  /** round-trip time in ms per peer, plus the worst one for the HUD */
  /** true while a dropped relay socket is being re-attached */
  reconnecting = false;
  /** true from the moment a match starts until the room is reset: a dropped
   *  socket here must be repaired, never turned into a failed match */
  inMatch = false;
  pings = new Map<string, number>();
  ping = 0;

  constructor(brokers: string[] = BROKERS) {
    this.brokers = brokers.length ? brokers : BROKERS;
  }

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
  /* socket                                                            */
  /* ---------------------------------------------------------------- */
  /** a configured relay is used on its own; otherwise we join every broker */
  private openSocket(onReady: () => void) {
    const relay = relayBaseUrl();
    if (relay) {
      this.openRelay(relay, onReady);
      return;
    }
    this.openRealtime(onReady);
  }

  /**
   * Supabase Realtime runs on the same host that serves accounts and the board,
   * so it works wherever those work — the public brokers do not. It is tried
   * first and the broker mesh stays as the safety net underneath.
   */
  private openRealtime(onReady: () => void) {
    const gen = this.gen;
    let fell = false;
    const fall = () => {
      if (fell || gen !== this.gen) return;
      fell = true;
      this.rt?.stop();
      this.rt = null;
      this.openMesh(onReady);
    };
    this.rt = openRoom(
      this.code,
      (raw) => {
        if (gen === this.gen) this.handleWire(raw);
      },
      () => {
        if (gen !== this.gen) return;
        this.live = true;
        this.broker = "supabase";
        onReady();
      },
      fall
    );
  }

  /** the relay already fans out to the whole room, so it needs no company */
  private openRelay(relay: string, onReady: () => void, attempt = 0) {
    const base = relay.replace(/^http/, "ws");
    const url = `${base}/room/${this.code}`;
    const gen = this.gen;
    let opened = false;
    /** a relay that blinked mid-match is re-attached on the same room code */
    const retryLater = () => {
      this.reconnecting = true;
      this.notify();
      window.setTimeout(() => {
        if (gen !== this.gen || this.phase === "idle" || this.phase === "closed") return;
        this.openRelay(relay, onReady, attempt + 1);
      }, 500 * (attempt + 1));
    };
    try {
      const ws = new WebSocket(url);
      this.ws = ws;
      const timer = window.setTimeout(() => {
        if (opened || gen !== this.gen) return;
        try {
          ws.close();
        } catch {
          /* ignore */
        }
        this.ws = null;
        this.openMesh(onReady);
      }, RELAY_OPEN_MS);
      ws.onopen = () => {
        if (gen !== this.gen) return;
        opened = true;
        window.clearTimeout(timer);
        this.live = true;
        this.broker = relay;
        this.reconnecting = false;
        if (attempt > 0) {
          // re-announce ourselves right away so the room's roster heals fast
          onReady();
          this.publish({ t: "hb", id: this.self.id, name: this.self.name, skin: this.self.skin, role: this.role, ts: Date.now() });
          this.notify();
          return;
        }
        onReady();
      };
      ws.onmessage = (ev) => {
        if (gen === this.gen) this.handleWire(String(ev.data));
      };
      const down = () => {
        if (gen !== this.gen) return;
        if (!opened) {
          window.clearTimeout(timer);
          this.ws = null;
          if (attempt > 0 || this.inMatch) {
            // the relay stopped answering while we were already playing: keep
            // trying on the same code instead of throwing the match away
            if (attempt < MAX_RETRY) retryLater();
            else this.fail("network");
            return;
          }
          this.openMesh(onReady);
          return;
        }
        // during a match a blip must not end the round: re-attach instead
        if (this.inMatch && attempt < MAX_RETRY) {
          retryLater();
          return;
        }
        if (this.phase === "lobby" || this.phase === "connecting") this.fail("network");
      };
      ws.onerror = down;
      ws.onclose = down;
      return;
    } catch {
      this.ws = null;
    }
    this.openMesh(onReady);
  }

  /**
   * Public brokers are best-effort, so we join all of them at once and mirror
   * every packet: one that is down, slow or blocked by the player's network
   * simply drops out of the mesh and the match never notices. Every packet
   * carries (sender, sequence), so the copies that arrive from the other
   * brokers are handled once and thrown away.
   */
  private openMesh(onReady: () => void) {
    this.topic = TOPIC_PREFIX + this.code;
    this.readySent = false;
    for (const url of this.brokers.slice(0, MAX_BROKERS)) this.attachBroker(url, onReady, 0);
  }

  private attachBroker(url: string, onReady: () => void, attempt: number) {
    const gen = this.gen;
    if (this.phase === "idle" || this.phase === "closed" || this.clients.has(url)) return;
    let client: MqttClient;
    try {
      client = mqtt.connect(url, {
        clientId: `raven_${this.self.id}_${Math.random().toString(16).slice(2, 10)}`,
        clean: true,
        keepalive: 30,
        connectTimeout: BROKER_OPEN_MS,
        reconnectPeriod: 0, // retries are ours, so a dead broker never stalls the room
        protocolVersion: 4,
      });
    } catch {
      return;
    }
    this.clients.set(url, client);
    let ready = false;

    const later = () => {
      if (gen !== this.gen) return;
      this.clients.delete(url);
      try {
        client.end(true);
      } catch {
        /* ignore */
      }
      if (attempt >= MAX_RETRY || this.phase === "idle" || this.phase === "closed") return;
      const timer = window.setTimeout(() => {
        this.retries.delete(timer);
        if (gen !== this.gen) return;
        this.attachBroker(url, onReady, attempt + 1);
      }, RETRY_MS);
      this.retries.add(timer);
    };

    client.on("connect", () => {
      if (gen !== this.gen) return;
      client.subscribe(this.topic, { qos: 0 }, (err) => {
        if (gen !== this.gen) return;
        if (err) {
          later();
          return;
        }
        ready = true;
        this.active.add(url);
        this.refreshPrimary();
        if (!this.broker) this.broker = url;
        if (!this.readySent) {
          this.readySent = true;
          this.live = true;
          window.clearTimeout(this.openTimer);
          onReady();
        }
      });
    });
    client.on("message", (_topic, payload) => {
      if (gen === this.gen) this.handleWire(payload.toString());
    });
    client.on("error", () => {
      if (!ready) later();
    });
    client.on("close", () => {
      this.active.delete(url);
      this.refreshPrimary();
      ready = false;
      later();
    });
  }

  /**
   * The configured order is the same on every phone, so "the first two brokers
   * we are joined to" is a deterministic pair: everybody publishes the busy
   * packets to it and everybody listens on all of them.
   */
  private refreshPrimary() {
    const pair = this.brokers.slice(0, 2).filter((u) => this.active.has(u));
    this.primary = new Set(pair.length ? pair : [...this.active]);
  }

  /** single entry point for relay frames and broker payloads, de-duplicated */
  private handleWire(raw: string) {
    let msg: NetMsg;
    try {
      msg = JSON.parse(raw) as NetMsg;
    } catch {
      return;
    }
    const from = (msg as { f?: string }).f ?? "";
    const seq = (msg as { s?: number }).s;
    if (from && typeof seq === "number") {
      // Deduplicate mirrored broker copies with a 256-slot sliding window so
      // out-of-order combat packets (sh/hit/nade/kill) are NEVER dropped.
      let win = this.seenSeq.get(from);
      if (!win) {
        win = { max: seq, set: new Set([seq]) };
        this.seenSeq.set(from, win);
      } else {
        // client restart resets seq back to 1
        if (seq <= 2 && win.max > 10) {
          win.max = seq;
          win.set.clear();
          win.set.add(seq);
          this.lastRosterSeq.delete(from);
        } else if (win.set.has(seq) || seq < win.max - 256) {
          return;
        } else {
          win.set.add(seq);
          if (seq > win.max) win.max = seq;
          if (win.set.size > 320) {
            const floor = win.max - 256;
            for (const v of win.set) if (v < floor) win.set.delete(v);
          }
        }
      }
      // roster snapshots must still apply monotonically
      if (msg.t === "roster") {
        const lastR = this.lastRosterSeq.get(from) ?? -1;
        if (seq <= lastR) return;
        this.lastRosterSeq.set(from, seq);
      }
    }
    this.handleData(msg);
  }

  private publish(msg: NetMsg) {
    if (!this.live) return;
    const out = { ...msg, f: (msg as { f?: string }).f || this.self.id, s: ++this.seq };
    const data = JSON.stringify(out);
    if (this.ws && this.ws.readyState === 1) {
      try {
        this.ws.send(data);
      } catch {
        /* ignore */
      }
      return;
    }
    if (this.rt && this.rt.status === "open") {
      this.rt.send(out, out.t !== "st");
      return;
    }
    const gameplay = out.t === "st" || out.t === "sh" || out.t === "hit" || out.t === "kill" || out.t === "nade" || out.t === "boom";
    this.clients.forEach((client, url) => {
      if (!this.active.has(url)) return;
      // state packets are frequent: keep them on the primary pair so the public
      // brokers stay happy, while lobby traffic goes everywhere
      if (gameplay && this.primary.size && !this.primary.has(url)) return;
      try {
        client.publish(this.topic, data, { qos: 0, retain: false });
      } catch {
        /* ignore */
      }
    });
  }

  /** which pipe the room uses right now */
  get transport(): "relay" | "realtime" | "mesh" {
    if (this.ws) return "relay";
    return this.rt && this.rt.status === "open" ? "realtime" : "mesh";
  }

  /** how many brokers we are currently joined to (1..MAX_BROKERS) */
  get links(): number {
    return this.active.size;
  }

  private startHeartbeat() {
    window.clearInterval(this.hbTimer);
    const beat = () => {
      this.publish({ t: "hb", id: this.self.id, name: this.self.name, skin: this.self.skin, role: this.role, ts: Date.now() });
      this.prunePeers();
    };
    beat();
    this.hbTimer = window.setInterval(beat, HB_MS);
  }

  /** drop peers we have not heard from and refresh the roster (host only) */
  private prunePeers() {
    const now = Date.now();
    let changed = false;
    this.peers.forEach((p, id) => {
      if (now - p.seen > PEER_TTL_MS) {
        this.peers.delete(id);
        changed = true;
        this.onPeerGone?.(id);
      }
    });
    if (this.role === "host") {
      void changed;
      this.pushRoster();
    } else if (this.phase === "lobby") {
      const hostSeen = [...this.peers.values()].find((p) => p.role === "host");
      if (!hostSeen || now - hostSeen.seen > HOST_TTL_MS) this.fail("hostGone");
    }
  }

  private pushRoster() {
    const list: NetPlayerInfo[] = [this.self, ...[...this.peers.values()].filter((p) => p.role !== "host").map((p) => ({ id: p.id, name: p.name, skin: p.skin }))]
      .slice(0, MAX_PLAYERS);
    const same = list.length === this.players.length && list.every((p, i) => p.id === this.players[i]?.id && p.name === this.players[i]?.name);
    if (!same) {
      this.players = list;
      this.notify();
    }
    this.publish({ t: "roster", players: this.players });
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
    this.openSocket(() => {
      if (this.phase === "creating") this.phase = "lobby";
      this.startHeartbeat();
      this.notify();
    });
    this.openTimer = window.setTimeout(() => {
      if (!this.live && this.phase === "creating") this.fail("network");
    }, HOST_OPEN_MS);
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
    this.openSocket(() => {
      this.startHeartbeat();
      this.notify();
    });
    this.joinTimer = window.setTimeout(() => {
      if (this.phase !== "connecting") return;
      const host = [...this.peers.values()].find((p) => p.role === "host");
      if (host) {
        this.phase = "lobby";
        this.notify();
        return;
      }
      this.fail(this.live ? "badCode" : "network");
    }, JOIN_LOOKUP_MS);
  }

  /* ---------------------------------------------------------------- */
  /* traffic                                                           */
  /* ---------------------------------------------------------------- */
  private handleData(msg: NetMsg) {
    if (!msg || typeof msg !== "object" || !("t" in msg)) return;

    if (msg.t === "hb" || msg.t === "hello") {
      const info = msg.t === "hb" ? { id: msg.id, name: msg.name, skin: msg.skin, role: msg.role } : { ...msg.info, role: msg.role };
      if (!info.id || info.id === this.self.id) return;
      this.peers.set(info.id, { id: info.id, name: info.name || "Player", skin: info.skin || "rookie", role: info.role, seen: Date.now() });
      const ts = (msg as { ts?: number }).ts;
      if (typeof ts === "number") this.publish({ t: "pong", to: info.id, ts, id: this.self.id });
      if (this.role === "host") this.pushRoster();
      else if (info.role === "host") {
        window.clearTimeout(this.joinTimer);
        if (this.phase === "connecting") {
          this.phase = "lobby";
          this.notify();
        }
      }
      return;
    }

    if (msg.t === "roster") {
      if (this.role === "host") return;
      if (Array.isArray(msg.players) && msg.players.length) {
        // A snapshot without us was built before the host saw our heartbeat —
        // applying it made the guest look like it had been kicked.
        if (!msg.players.some((p) => p.id === this.self.id)) {
          if (msg.players.length >= MAX_PLAYERS) this.fail("full");
          return;
        }
        this.players = msg.players.slice(0, MAX_PLAYERS);
        if (this.phase === "connecting") this.phase = "lobby";
        this.notify();
      }
      return;
    }

    if (msg.t === "start") {
      if (this.role === "host" || this.startSeen) return;
      this.startSeen = true;
      this.inMatch = true;
      this.players = msg.players;
      this.phase = "lobby";
      this.notify();
      this.onStart?.({
        map: msg.map, duration: msg.duration, players: msg.players,
        mode: msg.mode === "tdm" ? "tdm" : msg.mode === "duel" ? "duel" : "ffa",
      });
      return;
    }

    if (msg.t === "pong") {
      if (msg.to === this.self.id && typeof msg.ts === "number") {
        const ms = Math.max(0, Math.min(9999, Date.now() - msg.ts));
        if (msg.id && msg.id !== this.self.id) this.pings.set(msg.id, Math.round(ms));
        this.ping = Math.round(ms);
      }
      return;
    }

    if ((msg as unknown as { t: string }).t === "full") {
      this.fail("full");
      return;
    }

    if (msg.t === "bye") {
      if (msg.id && msg.id !== this.self.id) {
        const wasHost = this.peers.get(msg.id)?.role === "host";
        this.peers.delete(msg.id);
        this.seenSeq.delete(msg.id);
        this.lastRosterSeq.delete(msg.id);
        this.onPeerGone?.(msg.id);
        if (this.role === "host") this.pushRoster();
        else if (wasHost) this.fail("hostGone");
      }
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
  startMatch(map: string, duration: number, mode: string = "ffa") {
    if (this.role !== "host") return;
    this.inMatch = true;
    // the host owns the team split, so both phones agree on who is blue / red
    const players = this.players.slice(0, MAX_PLAYERS).map((p, i) => (mode === "tdm" ? { ...p, team: i % 2 } : { ...p, team: undefined }));
    const packet = { t: "start", map, duration, players, mode } satisfies CtrlMsg;
    // public brokers are fire-and-forget: repeat the start packet a few times
    this.publish(packet);
    window.setTimeout(() => this.publish(packet), 250);
    window.setTimeout(() => this.publish(packet), 700);
    this.onStart?.({ map, duration, players, mode: mode === "tdm" ? "tdm" : mode === "duel" ? "duel" : "ffa" });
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
    this.publish(msg);
  }

  leave() {
    this.publish({ t: "bye", id: this.self.id });
    this.reset();
    this.notify();
  }

  reset() {
    this.gen += 1;
    window.clearTimeout(this.joinTimer);
    window.clearTimeout(this.openTimer);
    window.clearInterval(this.hbTimer);
    this.clients.forEach((client) => {
      try {
        client.end(true);
      } catch {
        /* ignore */
      }
    });
    this.clients.clear();
    this.active.clear();
    this.retries.forEach((id) => window.clearTimeout(id));
    this.retries.clear();
    this.seenSeq.clear();
    this.lastRosterSeq.clear();
    this.readySent = false;
    this.broker = "";
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* ignore */
      }
    }
    this.ws = null;
    if (this.rt) {
      try {
        this.rt.stop();
      } catch {
        /* ignore */
      }
    }
    this.rt = null;
    this.live = false;
    this.topic = "";
    this.peers.clear();
    this.lastState = null;
    this.startSeen = false;
    this.phase = "idle";
    this.inMatch = false;
    this.reconnecting = false;
    this.error = "";
    this.code = "";
    this.players = [this.self];
    // note: onGame/onStart/onPeerGone are owned by the screens and cleared
    // there on unmount – reset() must not drop them, otherwise starting a
    // hosted match would never reach the game screen.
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
