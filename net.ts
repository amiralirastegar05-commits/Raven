/**
 * Wi-Fi / online duel networking.
 *
 * Transport: WebRTC data channels via PeerJS (public broker for signalling).
 * Topology:  star — the host relays every packet, so 2 to 4 phones can play
 *            together while all of them stay on the same Wi-Fi network.
 */
import { useEffect, useState } from "react";
import Peer, { type DataConnection } from "peerjs";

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

const ID_PREFIX = "raven-arena-";
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_PLAYERS = 4;

const randCode = (n = 5) => {
  let s = "";
  for (let i = 0; i < n; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
};

export class NetSession {
  role: NetRole = "host";
  phase: NetPhase = "idle";
  code = "";
  error = "";
  self: NetPlayerInfo = { id: "host", name: "Player", skin: "rookie" };
  players: NetPlayerInfo[] = [];

  /** engine hook – receives gameplay packets from other players */
  onGame: ((from: string, msg: GameMsg) => void) | null = null;
  /** fired on every client when the host starts the duel */
  onStart: ((cfg: MatchConfig) => void) | null = null;
  /** fired when somebody disconnects */
  onPeerGone: ((id: string) => void) | null = null;

  private peer: Peer | null = null;
  private conns = new Map<string, DataConnection>();
  private subs = new Set<() => void>();
  private hostConn: DataConnection | null = null;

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
  /* host                                                              */
  /* ---------------------------------------------------------------- */
  host(name: string, skin: string) {
    this.reset();
    this.role = "host";
    this.phase = "creating";
    this.self = { id: "host", name, skin };
    this.players = [this.self];
    this.openHost(randCode(), 0);
  }

  private openHost(code: string, attempt: number) {
    this.code = code;
    const peer = new Peer(ID_PREFIX + code, { debug: 0 });
    this.peer = peer;
    peer.on("open", () => {
      if (this.phase === "creating") this.phase = "lobby";
      this.notify();
    });
    peer.on("connection", (conn) => this.attach(conn));
    peer.on("error", (e: unknown) => {
      const type = (e as { type?: string })?.type ?? "error";
      if (type === "unavailable-id" && attempt < 4) {
        try {
          peer.destroy();
        } catch {
          /* ignore */
        }
        this.openHost(randCode(), attempt + 1);
        return;
      }
      this.fail(type === "network" || type === "server-error" ? "network" : type);
    });
    peer.on("disconnected", () => {
      if (this.phase === "lobby") {
        try {
          peer.reconnect();
        } catch {
          /* ignore */
        }
      }
    });
  }

  /* ---------------------------------------------------------------- */
  /* guest                                                             */
  /* ---------------------------------------------------------------- */
  join(code: string, name: string, skin: string) {
    this.reset();
    this.role = "guest";
    this.phase = "connecting";
    this.code = code.trim().toUpperCase();
    this.self = { id: "g" + randCode(4), name, skin };
    this.players = [this.self];

    const peer = new Peer({ debug: 0 });
    this.peer = peer;
    let opened = false;
    peer.on("open", () => {
      opened = true;
      const conn = peer.connect(ID_PREFIX + this.code, { reliable: true });
      this.hostConn = conn;
      this.attach(conn, true);
    });
    peer.on("error", (e: unknown) => {
      const type = (e as { type?: string })?.type ?? "error";
      if (type === "peer-unavailable") this.fail("badCode");
      else if (this.phase !== "idle") this.fail("network");
    });
    window.setTimeout(() => {
      if (this.phase === "connecting" && !opened) this.fail("network");
    }, 14000);
  }

  /* ---------------------------------------------------------------- */
  /* connections                                                       */
  /* ---------------------------------------------------------------- */
  private attach(conn: DataConnection, isHostLink = false) {
    conn.on("open", () => {
      this.conns.set(conn.peer, conn);
      if (this.role === "host") {
        // announce ourselves so the new guest learns its roster later
        conn.send({ t: "roster", players: this.players } satisfies CtrlMsg);
      } else {
        conn.send({ t: "hello", info: this.self } satisfies CtrlMsg);
      }
    });
    conn.on("data", (data) => this.handleData(conn, data, isHostLink));
    const drop = () => this.dropPeer(conn);
    conn.on("close", drop);
    conn.on("error", drop);
  }

  private handleData(conn: DataConnection, raw: unknown, isHostLink: boolean) {
    const msg = raw as NetMsg;
    if (!msg || typeof msg !== "object" || !("t" in msg)) return;

    if (msg.t === "hello") {
      if (this.role !== "host") return;
      const info: NetPlayerInfo = {
        id: msg.info?.id || conn.peer,
        name: (msg.info?.name || "Player").slice(0, 16),
        skin: msg.info?.skin || "rookie",
      };
      this.conns.delete(conn.peer);
      this.conns.set(info.id, conn);
      if (this.players.length >= MAX_PLAYERS && !this.players.some((p) => p.id === info.id)) {
        conn.send({ t: "bye" } satisfies CtrlMsg);
        window.setTimeout(() => conn.close(), 250);
        return;
      }
      this.players = [...this.players.filter((p) => p.id !== info.id), info];
      this.broadcastRoster();
      this.notify();
      return;
    }

    if (msg.t === "roster") {
      if (this.role === "host") return;
      if (Array.isArray(msg.players)) {
        this.players = msg.players;
        const me = msg.players.find((p) => p.id === this.self.id);
        if (me) this.self = me;
        if (this.phase === "connecting") this.phase = "lobby";
        this.notify();
      }
      return;
    }

    if (msg.t === "start") {
      if (this.role === "host") return;
      this.players = msg.players;
      this.phase = "lobby";
      this.notify();
      this.onStart?.({ map: msg.map, duration: msg.duration, players: msg.players });
      return;
    }

    if (msg.t === "bye") {
      this.dropPeer(conn);
      return;
    }

    /* ---- gameplay packets ---- */
    const from = msg.f;
    if (!from) return;
    if (this.role === "host") {
      if (msg.t === "hit") {
        if (msg.to === this.self.id) this.onGame?.(from, msg);
        else {
          const target = this.connFor(msg.to);
          target?.send(msg);
        }
      } else {
        this.onGame?.(from, msg);
        for (const [id, c] of this.conns) if (id !== from) c.send(msg);
      }
    } else {
      this.onGame?.(from, msg);
    }
    void isHostLink;
  }

  private connFor(id: string) {
    return this.conns.get(id) ?? null;
  }

  private dropPeer(conn: DataConnection) {
    const entry = [...this.conns.entries()].find(([, c]) => c === conn);
    if (!entry) return;
    const [id] = entry;
    this.conns.delete(id);
    if (this.role === "host") {
      this.players = this.players.filter((p) => p.id !== id);
      this.broadcastRoster();
      this.onPeerGone?.(id);
      this.notify();
    } else if (this.phase !== "idle") {
      this.fail("disconnected");
    }
  }

  private broadcastRoster() {
    this.broadcast({ t: "roster", players: this.players });
  }

  private broadcast(msg: NetMsg, exceptId?: string) {
    for (const [id, c] of this.conns) {
      if (exceptId && id === exceptId) continue;
      try {
        if (c.open) c.send(msg);
      } catch {
        /* ignore */
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* public API used by the game                                       */
  /* ---------------------------------------------------------------- */
  startMatch(map: string, duration: number) {
    if (this.role !== "host") return;
    const players = this.players.slice(0, MAX_PLAYERS);
    this.broadcast({ t: "start", map, duration, players });
    this.onStart?.({ map, duration, players });
  }

  sendGame(msg: GameMsg) {
    if (this.role === "host") this.broadcast(msg);
    else if (this.hostConn?.open) this.hostConn.send(msg);
  }

  leave() {
    this.broadcast({ t: "bye" });
    this.reset();
    this.notify();
  }

  reset() {
    this.conns.forEach((c) => {
      try {
        c.close();
      } catch {
        /* ignore */
      }
    });
    this.conns.clear();
    this.hostConn = null;
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        /* ignore */
      }
    }
    this.peer = null;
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
