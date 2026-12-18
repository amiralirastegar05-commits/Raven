/**
 * Wi-Fi / online duel networking.
 *
 * Transport, in order of preference:
 *   1. the private relay (Cloudflare Worker + Durable Object, see /relay) when
 *      the player pasted its URL in the settings — lowest latency, no quota
 *   2. public MQTT brokers over WebSocket as a zero-setup fallback
 * Every room is addressed by the short room code, so the host and the guests
 * only need an internet connection — no NAT traversal and no accounts.
 *
 * Because a public broker has no presence API we keep a small heartbeat:
 * every client publishes a "hb" packet every 2 s, the host turns the peers it
 * has seen recently into a roster, and guests treat a silent host as gone.
 */
import { useEffect, useState } from "react";
import mqtt, { type MqttClient } from "mqtt";
import { getSave } from "./storage";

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
  | { t: "hello"; info: NetPlayerInfo; role: NetRole }
  | { t: "hb"; id: string; name: string; skin: string; role: NetRole; ts?: number }
  | { t: "pong"; to: string; ts: number; id: string }
  | { t: "roster"; players: NetPlayerInfo[] }
  | { t: "start"; map: string; duration: number; players: NetPlayerInfo[] }
  | { t: "bye"; id: string };

export type NetMsg = GameMsg | CtrlMsg;

export type NetRole = "host" | "guest";
export type NetPhase = "idle" | "creating" | "lobby" | "connecting" | "error" | "closed";

export interface MatchConfig {
  map: string;
  duration: number;
  players: NetPlayerInfo[];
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

/** the private relay base url: ?relay=… wins, then the saved setting */
export function relayBaseUrl(): string {
  try {
    const q = typeof location !== "undefined" ? new URLSearchParams(location.search).get("relay") : null;
    if (q) return cleanRelay(q);
    const saved = localStorage.getItem(RELAY_KEY) || getSave().relayUrl;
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
const MAX_PLAYERS = 4;
const HB_MS = 2000;
const PEER_TTL_MS = 6500;
const HOST_TTL_MS = 8000;
const JOIN_LOOKUP_MS = 7000;
const HOST_OPEN_MS = 12000;

const randCode = (n = 5) => {
  let s = "";
  for (let i = 0; i < n; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
};

/** quick reachability probe used by the "test connection" button */
export async function probeServer(broker = BROKERS[0]): Promise<{ ok: boolean; ms: number; via: "relay" | "broker" }> {
  const t0 = performance.now();
  const relay = relayBaseUrl();
  if (relay) {
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(`${relay.replace(/^ws/, "http")}/health`, { signal: ctrl.signal });
      window.clearTimeout(timer);
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean };
      if (res.ok && body?.ok) return { ok: true, ms: Math.round(performance.now() - t0), via: "relay" };
    } catch {
      /* fall back to the broker check below */
    }
  }
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok: boolean) => {
      if (done) return;
      done = true;
      resolve({ ok, ms: Math.round(performance.now() - t0), via: "broker" });
    };
    try {
      const ws = new WebSocket(broker, "mqtt");
      const timer = window.setTimeout(() => {
        try {
          ws.close();
        } catch {
          /* ignore */
        }
        finish(false);
      }, 6000);
      ws.onopen = () => {
        window.clearTimeout(timer);
        try {
          ws.close();
        } catch {
          /* ignore */
        }
        finish(true);
      };
      ws.onerror = () => {
        window.clearTimeout(timer);
        finish(false);
      };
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

  private client: MqttClient | null = null;
  private ws: WebSocket | null = null;
  private fallbackTimer = 0;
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
  /** try the private relay first, then the public brokers */
  private openSocket(onReady: () => void) {
    const relay = relayBaseUrl();
    if (relay) {
      const base = relay.replace(/^http/, "ws");
      const url = `${base}/room/${this.code}`;
      this.broker = relay;
      let opened = false;
      try {
        const ws = new WebSocket(url);
        this.ws = ws;
        const timer = window.setTimeout(() => {
          if (opened) return;
          try {
            ws.close();
          } catch {
            /* ignore */
          }
          this.ws = null;
          this.openMqtt(onReady);
        }, 6000);
        ws.onopen = () => {
          opened = true;
          window.clearTimeout(timer);
          this.live = true;
          this.broker = relay;
          onReady();
        };
        ws.onmessage = (ev) => {
          try {
            this.handleData(JSON.parse(String(ev.data)) as NetMsg);
          } catch {
            /* ignore malformed packets */
          }
        };
        const down = () => {
          if (!opened) {
            window.clearTimeout(timer);
            this.ws = null;
            this.openMqtt(onReady);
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
    }
    this.openMqtt(onReady);
  }

  private openMqtt(onReady: () => void) {
    this.topic = TOPIC_PREFIX + this.code;
    let idx = 0;

    const attempt = () => {
      if (this.phase === "idle" || this.phase === "closed") return;
      const url = this.brokers[idx];
      if (!url) {
        this.fail("network");
        return;
      }
      this.broker = url;
      let connected = false;
      let client: MqttClient;
      try {
        client = mqtt.connect(url, {
          clientId: `raven_${this.self.id}_${Math.random().toString(16).slice(2, 8)}`,
          clean: true,
          keepalive: 30,
          connectTimeout: 7000,
          reconnectPeriod: 0, // we handle retries ourselves so we can switch brokers
          protocolVersion: 4,
        });
      } catch {
        idx += 1;
        attempt();
        return;
      }
      this.client = client;
      const watchdog = window.setTimeout(() => {
        if (connected) return;
        try {
          client.end(true);
        } catch {
          /* ignore */
        }
        idx += 1;
        attempt();
      }, 8000);

      client.on("connect", () => {
        connected = true;
        window.clearTimeout(watchdog);
        window.clearTimeout(this.openTimer);
        client.subscribe(this.topic, { qos: 0 }, (err) => {
          if (err) {
            this.fail("network");
            return;
          }
          this.live = true;
          onReady();
        });
      });
      client.on("message", (_topic, payload) => {
        try {
          this.handleData(JSON.parse(payload.toString()) as NetMsg);
        } catch {
          /* ignore malformed packets */
        }
      });
      client.on("error", () => {
        if (connected || this.live) return;
        window.clearTimeout(watchdog);
        // fall through to the next broker
        try {
          client.end(true);
        } catch {
          /* ignore */
        }
        idx += 1;
        attempt();
      });
    };

    attempt();
  }

  private publish(msg: NetMsg) {
    if (!this.live) return;
    try {
      if (this.ws && this.ws.readyState === 1) {
        this.ws.send(JSON.stringify(msg));
        return;
      }
      const c = this.client;
      if (c) c.publish(this.topic, JSON.stringify(msg), { qos: 0, retain: false });
    } catch {
      /* ignore */
    }
  }

  /** "relay" or "broker" – shown in the online screen */
  get transport(): "relay" | "broker" {
    return this.ws ? "relay" : "broker";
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
        this.players = msg.players;
        if (msg.players.length > MAX_PLAYERS && !msg.players.some((p) => p.id === this.self.id)) {
          this.fail("full");
          return;
        }
        if (this.phase === "connecting") this.phase = "lobby";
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
  startMatch(map: string, duration: number) {
    if (this.role !== "host") return;
    const players = this.players.slice(0, MAX_PLAYERS);
    const packet = { t: "start", map, duration, players } satisfies CtrlMsg;
    // public brokers are fire-and-forget: repeat the start packet a few times
    this.publish(packet);
    window.setTimeout(() => this.publish(packet), 250);
    window.setTimeout(() => this.publish(packet), 700);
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
    this.publish(msg);
  }

  leave() {
    this.publish({ t: "bye", id: this.self.id });
    this.reset();
    this.notify();
  }

  reset() {
    window.clearTimeout(this.joinTimer);
    window.clearTimeout(this.openTimer);
    window.clearInterval(this.hbTimer);
    if (this.client) {
      try {
        this.client.end(true);
      } catch {
        /* ignore */
      }
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        /* ignore */
      }
    }
    this.ws = null;
    window.clearTimeout(this.fallbackTimer);
    this.client = null;
    this.live = false;
    this.topic = "";
    this.peers.clear();
    this.lastState = null;
    this.startSeen = false;
    this.phase = "idle";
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
