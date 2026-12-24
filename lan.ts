/* ------------------------------------------------------------------ */
/* nearby play: two phones on the same Wi-Fi / hotspot, no server      */
/* ------------------------------------------------------------------ */
/**
 * Browsers cannot discover devices on a LAN, so the two players swap one
 * short code each and WebRTC opens a direct channel between them. With no
 * STUN/TURN configured only local candidates are gathered, which is exactly
 * what a shared Wi-Fi access point or a phone hotspot provides: the match
 * works with no internet at all.
 *
 * The message protocol is the one in ./net.ts, so the engine and the rooms
 * screen treat a Wi-Fi peer exactly like an online one.
 */
import mqtt, { type MqttClient } from "mqtt";
import { BROKERS, NetSession } from "./net";
import { openPresence, type PresenceLink } from "./realtime";
import type { NetMsg } from "./net";

const CHANNEL = "raven-lan";

const pack = (v: unknown): string => {
  const json = JSON.stringify(v);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/=+$/, "");
};

const unpack = <T,>(code: string): T => {
  const raw = atob(code.trim().replace(/\s+/g, ""));
  const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
};

export type LanState = "idle" | "waiting" | "connected" | "closed";

export interface LanSession {
  role: "host" | "guest";
  send: (m: NetMsg) => void;
  onMessage: (cb: (m: NetMsg) => void) => () => void;
  onState: (cb: (s: LanState) => void) => () => void;
  close: () => void;
  state: () => LanState;
}

function wire(role: "host" | "guest", pc: RTCPeerConnection, dc: RTCDataChannel): LanSession {
  let state: LanState = "waiting";
  const msgCbs = new Set<(m: NetMsg) => void>();
  const stCbs = new Set<(s: LanState) => void>();
  const setState = (s: LanState) => {
    state = s;
    stCbs.forEach((cb) => cb(s));
  };
  dc.onopen = () => setState("connected");
  dc.onclose = () => setState("closed");
  dc.onmessage = (e) => {
    try {
      const m = JSON.parse(String(e.data)) as NetMsg;
      msgCbs.forEach((cb) => cb(m));
    } catch {
      /* ignore a malformed packet */
    }
  };
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === "failed" || pc.connectionState === "disconnected" || pc.connectionState === "closed") setState("closed");
  };
  return {
    role,
    send: (m) => {
      if (dc.readyState === "open") dc.send(JSON.stringify(m));
    },
    onMessage: (cb) => {
      msgCbs.add(cb);
      return () => msgCbs.delete(cb);
    },
    onState: (cb) => {
      stCbs.add(cb);
      return () => stCbs.delete(cb);
    },
    close: () => {
      try { dc.close(); } catch { /* already closed */ }
      try { pc.close(); } catch { /* already closed */ }
      setState("closed");
    },
    state: () => state,
  };
}

/** wait until every local candidate has been gathered, then hand out the code */
function whenGathered(pc: RTCPeerConnection, offline = false): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      if (pc.iceGatheringState === "complete") {
        pc.removeEventListener("icegatheringstatechange", done);
        resolve();
      }
    };
    pc.addEventListener("icegatheringstatechange", done);
    window.setTimeout(resolve, offline ? 1500 : 6500);
  });
}

function newPeer(offline = false): RTCPeerConnection {
  // offline hotspot mode gathers ONLY local host candidates with zero STUN stall
  return new RTCPeerConnection({
    iceServers: offline ? [] : [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }],
    iceCandidatePoolSize: offline ? 0 : 2,
  });
}

export interface OfferPeer {
  /** the offer sdp, ready to hand to the answering phone */
  sdp: string;
  session: LanSession;
  /** the answer that comes back before the channel opens */
  acceptAnswer: (sdp: string) => Promise<void>;
}

/** create the offer half of a direct link and wait for every local candidate */
export async function makeOffer(offline = false): Promise<OfferPeer> {
  const pc = newPeer(offline);
  const dc = pc.createDataChannel(CHANNEL, { ordered: true });
  const session = wire("host", pc, dc);
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await whenGathered(pc, offline);
  return {
    sdp: pc.localDescription?.sdp ?? "",
    session,
    acceptAnswer: async (sdp: string) => {
      await pc.setRemoteDescription({ type: "answer", sdp });
    },
  };
}

/** answer an offer: one sdp goes back and the channel opens in both directions */
export async function answerOffer(sdp: string, offline = false): Promise<{ sdp: string; session: LanSession }> {
  const pc = newPeer(offline);
  const channel = new Promise<RTCDataChannel>((resolve) => {
    pc.ondatachannel = (e) => resolve(e.channel);
  });
  await pc.setRemoteDescription({ type: "offer", sdp });
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await whenGathered(pc, offline);
  const dc = await channel;
  const session = wire("guest", pc, dc);
  return { sdp: pc.localDescription?.sdp ?? "", session };
}

export interface LanHost {
  /** show this to the other player (the "invite" code) */
  offerCode: string;
  session: LanSession;
  /** paste the answer code the guest sends back */
  accept: (answerCode: string) => Promise<void>;
}

export async function createHost(offline = true): Promise<LanHost> {
  const peer = await makeOffer(offline);
  return {
    offerCode: pack({ v: 1, kind: "offer", sdp: peer.sdp }),
    session: peer.session,
    accept: async (answerCode: string) => {
      const data = unpack<{ kind: string; sdp: string }>(answerCode);
      if (data.kind !== "answer") throw new Error("that is not an answer code");
      await peer.acceptAnswer(data.sdp);
    },
  };
}

export interface LanGuest {
  /** send this back to the host */
  answerCode: string;
  session: LanSession;
}

export async function joinHost(offerCode: string, offline = true): Promise<LanGuest> {
  const data = unpack<{ kind: string; sdp: string }>(offerCode);
  if (data.kind !== "offer") throw new Error("that is not an invite code");
  const { sdp, session } = await answerOffer(data.sdp, offline);
  return { answerCode: pack({ v: 1, kind: "answer", sdp }), session };
}

/* ------------------------------------------------------------------ */
/* nearby: a live list of the phones around you, no codes to type      */
/* ------------------------------------------------------------------ */
/**
 * Phones on the same hotspot share one public address, so we hash the address
 * we learn from a STUN lookup into a "table" name and everybody on the same
 * network lands in the same tiny presence topic on the public brokers. Names
 * appear in a list, one player taps a name, the other accepts, and the two
 * phones then open the same direct WebRTC link the codes build by hand.
 * Without a STUN answer (no internet at all) every phone shares one table and
 * the manual code path below still works.
 */
export interface NearbyPeer {
  id: string;
  name: string;
  skin: string;
  /** ms since the last heartbeat */
  seen: number;
}

type NearbyMsg =
  | { t: "ni"; k: string; id: string; name: string; skin: string; ts: number }
  | { t: "nj"; k: string; from: string; to: string; name: string; skin: string; n: number }
  | { t: "nja"; k: string; from: string; to: string; ok: boolean; sdp?: string; code?: string; n: number }
  | { t: "njb"; k: string; from: string; to: string; sdp: string; n: number }
  | { t: "nx"; k: string; from: string; to: string; reason?: string; n: number };

const NEARBY_TOPIC = "raven-arena/v1/nearby/";
const NEARBY_HB_MS = 2500;
const NEARBY_TTL_MS = 9000;
const NEARBY_KEY_CACHE = "raven.nearby.table";

const hash = (v: string) => {
  let h = 2166136261;
  for (let i = 0; i < v.length; i++) {
    h ^= v.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};

/** the address every phone on this hotspot shares, or "" when STUN is blocked */
function sharedAddress(): Promise<string> {
  return new Promise((resolve) => {
    let done = false;
    let pc: RTCPeerConnection | null = null;
    const finish = (v: string) => {
      if (done) return;
      done = true;
      try { pc?.close(); } catch { /* ignore */ }
      resolve(v);
    };
    try {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }],
      });
    } catch {
      resolve("");
      return;
    }
    const timer = window.setTimeout(() => finish(""), 3200);
    pc.onicecandidate = (e) => {
      const c = e.candidate?.candidate || "";
      if (!c.includes(" typ srflx") && !c.includes(" typ relay")) return;
      const addr = c.split(" ")[4];
      if (addr) {
        window.clearTimeout(timer);
        finish(addr);
      }
    };
    pc.createDataChannel("probe");
    pc.createOffer()
      .then((o) => pc.setLocalDescription(o))
      .catch(() => finish(""));
  });
}

/** the tiny "table" name everybody on this network joins (5-min cache, refreshable) */
export async function nearbyTable(refresh = false): Promise<string> {
  if (!refresh) {
    try {
      const raw = sessionStorage.getItem(NEARBY_KEY_CACHE);
      if (raw) {
        const parsed = JSON.parse(raw) as { k?: string; at?: number };
        if (parsed?.k && parsed.at && Date.now() - parsed.at < 300_000) return parsed.k;
      }
    } catch {
      /* legacy plain string or storage error — recompute */
    }
  }
  const addr = await sharedAddress();
  const key = addr ? hash(addr) : "open";
  try { sessionStorage.setItem(NEARBY_KEY_CACHE, JSON.stringify({ k: key, at: Date.now() })); } catch { /* ignore */ }
  return key;
}

/** what an accepted invite hands back */
export interface NearbyLink {
  peer: NearbyPeer;
  /** the cloud room (preferred: no NAT to fight) */
  net?: NetSession;
  /** the old direct data channel, kept for the manual code path */
  session?: LanSession;
}

export class NearbyLobby {
  selfId = Math.random().toString(36).slice(2, 8);
  peers: NearbyPeer[] = [];
  table = "";
  live = false;
  onChange: (() => void) | null = null;
  /** somebody tapped our name: show an accept / reject card */
  onAsk: ((peer: NearbyPeer, reply: (ok: boolean) => void) => void) | null = null;
  /** both sides land here with an open channel */
  onLink: ((session: LanSession, peer: NearbyPeer) => void) | null = null;
  onError: ((reason: string) => void) | null = null;
  /** somebody accepted our invite: here is the cloud room for the match */
  onRoom: ((net: NetSession, peer: NearbyPeer, role: "host" | "guest") => void) | null = null;

  private name = "Player";
  private skin = "rookie";
  private clients = new Map<string, MqttClient>();
  private pres: PresenceLink | null = null;
  private seen = new Map<string, number>();
  private heard = new Set<string>();
  private hb = 0;
  private sweep = 0;
  private asked = new Map<string, { resolve: (v: NearbyLink) => void; reject: (e: Error) => void; timer: number }>();
  /** cloud rooms opened by this lobby (host or guest side) */
  private rooms = new Map<string, NetSession>();
  private offers = new Map<string, OfferPeer>();

  get topic() {
    return NEARBY_TOPIC + this.table;
  }

  private notify() {
    try { this.onChange?.(); } catch { /* ignore */ }
  }

  async start(name: string, skin: string) {
    this.name = name || "Player";
    this.skin = skin || "rookie";
    this.table = await nearbyTable();
    // 1st choice: the same Supabase socket the rest of the cloud uses. Presence
    // gives us the live list for free and broadcast carries the handshake.
    try {
      this.pres = openPresence(
        this.table,
        { id: this.selfId, name: this.name, skin: this.skin },
        (list) => {
          this.peers = list.filter((p) => p.id !== this.selfId).map((p) => ({ id: p.id, name: p.name, skin: p.skin, seen: 0 }));
          this.notify();
        },
        (_event, payload) => {
          if (payload && typeof payload === "object") this.handle(payload as NearbyMsg);
        },
        () => {
          // the cloud socket is not reachable: fall back to the public brokers
          this.pres?.stop();
          this.pres = null;
          this.startBrokers();
        }
      );
      this.live = this.pres.status === "open";
      this.hb = window.setInterval(() => {
        this.live = this.pres?.status === "open";
        this.notify();
      }, 2500);
      return;
    } catch {
      this.pres = null;
    }
    this.startBrokers();
  }

  private startBrokers() {
    const topic = this.topic;
    for (const url of BROKERS.slice(0, 3)) {
      let client: MqttClient;
      try {
        client = mqtt.connect(url, {
          clientId: `raven_nb_${this.selfId}_${Math.random().toString(16).slice(2, 8)}`,
          clean: true,
          keepalive: 30,
          connectTimeout: 6000,
          reconnectPeriod: 4000,
          protocolVersion: 4,
        });
      } catch { continue; }
      this.clients.set(url, client);
      client.on("connect", () => {
        client.subscribe(topic, { qos: 0 });
        this.live = true;
        this.hello();
        this.notify();
      });
      client.on("message", (_t, payload) => {
        try { this.handle(JSON.parse(payload.toString()) as NearbyMsg); } catch { /* ignore */ }
      });
    }
    this.hb = window.setInterval(() => this.hello(), NEARBY_HB_MS);
    this.sweep = window.setInterval(() => this.prune(), 2000);
    window.setTimeout(() => this.hello(), 400);
  }

  stop() {
    window.clearInterval(this.hb);
    window.clearInterval(this.sweep);
    this.asked.forEach((a) => { window.clearTimeout(a.timer); a.reject(new Error("closed")); });
    this.asked.clear();
    this.offers.forEach((o) => o.session.close());
    this.offers.clear();
    this.rooms.forEach((r) => { try { r.leave(); } catch { /* ignore */ } });
    this.rooms.clear();
    this.clients.forEach((c) => { try { c.end(true); } catch { /* ignore */ } });
    this.clients.clear();
    try { this.pres?.stop(); } catch { /* ignore */ }
    this.pres = null;
    this.peers = [];
    this.live = false;
    this.notify();
  }

  private send(m: NearbyMsg) {
    if (this.pres && this.pres.status === "open") {
      this.pres.broadcast(m.t, m);
      return;
    }
    const raw = JSON.stringify(m);
    this.clients.forEach((c) => {
      try { if (c.connected) c.publish(this.topic, raw, { qos: 0 }); } catch { /* ignore */ }
    });
  }

  private hello() {
    this.send({ t: "ni", k: this.table, id: this.selfId, name: this.name, skin: this.skin, ts: Date.now() });
  }

  private prune() {
    const now = Date.now();
    let changed = false;
    for (const [id, at] of this.seen) {
      if (now - at > NEARBY_TTL_MS) {
        this.seen.delete(id);
        changed = true;
      }
    }
    if (changed) {
      this.peers = this.peers.filter((p) => this.seen.has(p.id));
      this.notify();
    }
  }

  private touch(id: string, name: string, skin: string) {
    const known = this.seen.has(id);
    this.seen.set(id, Date.now());
    const peer: NearbyPeer = { id, name, skin, seen: 0 };
    const list = this.peers.filter((p) => p.id !== id);
    list.push(peer);
    this.peers = list.sort((a, b) => a.name.localeCompare(b.name));
    if (!known) this.notify();
  }

  private handle(m: NearbyMsg) {
    if (!m || m.k !== this.table) return;
    if (m.t === "ni") {
      if (m.id === this.selfId) return;
      this.touch(m.id, m.name, m.skin);
      return;
    }
    const key = `${m.from}:${m.n}`;
    if (this.heard.has(key)) return;
    this.heard.add(key);
    if (this.heard.size > 400) this.heard = new Set([...this.heard].slice(-200));
    if (m.t === "nj") {
      if (m.to !== this.selfId) return;
      const peer: NearbyPeer = { id: m.from, name: m.name, skin: m.skin, seen: 0 };
      this.touch(m.from, m.name, m.skin);
      this.onAsk?.(peer, (ok) => void this.answerAsk(peer, ok));
      return;
    }
    if (m.t === "nja") {
      if (m.to !== this.selfId) return;
      const waiting = this.asked.get(m.from);
      if (!waiting) return;
      if (!m.ok) {
        this.asked.delete(m.from);
        window.clearTimeout(waiting.timer);
        waiting.reject(new Error("declined"));
        return;
      }
      // the accepter opened a cloud room: join it, no NAT traversal needed
      if (m.code) {
        this.asked.delete(m.from);
        window.clearTimeout(waiting.timer);
        const net = new NetSession();
        net.join(m.code, this.name, this.skin);
        this.rooms.set(m.from, net);
        waiting.resolve({ net, peer: this.peerOf(m.from) });
        return;
      }
      this.asked.delete(m.from);
      window.clearTimeout(waiting.timer);
      if (!m.sdp) {
        waiting.reject(new Error("declined"));
        return;
      }
      void (async () => {
        try {
          const { sdp, session } = await answerOffer(m.sdp!);
          this.send({ t: "njb", k: this.table, from: this.selfId, to: m.from, sdp, n: Math.random() });
          waiting.resolve({ session, peer: this.peerOf(m.from) });
        } catch (e) {
          waiting.reject(e as Error);
        }
      })();
      return;
    }
    if (m.t === "njb") {
      if (m.to !== this.selfId) return;
      const offer = this.offers.get(m.from);
      if (!offer) return;
      this.offers.delete(m.from);
      void offer
        .acceptAnswer(m.sdp)
        .then(() => this.onLink?.(offer.session, this.peerOf(m.from)))
        .catch((e) => this.onError?.(String((e as Error).message || "link failed")));
      return;
    }
    if (m.t === "nx") {
      if (m.to !== this.selfId) return;
      const waiting = this.asked.get(m.from);
      if (waiting) {
        this.asked.delete(m.from);
        window.clearTimeout(waiting.timer);
        waiting.reject(new Error(m.reason || "cancelled"));
      }
    }
  }

  private peerOf(id: string): NearbyPeer {
    return this.peers.find((p) => p.id === id) || { id, name: "nearby player", skin: "rookie", seen: 0 };
  }

  /** we asked somebody: resolves once their phone accepted and the link is up */
  invite(target: NearbyPeer): Promise<NearbyLink> {
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.asked.delete(target.id);
        reject(new Error("timeout"));
      }, 25000);
      this.asked.set(target.id, { resolve, reject, timer });
      this.send({ t: "nj", k: this.table, from: this.selfId, to: target.id, name: this.name, skin: this.skin, n: Math.random() });
    });
  }

  /** somebody asked us; the caller shows the accept card and calls this */
  private async answerAsk(peer: NearbyPeer, ok: boolean) {
    if (!ok) {
      this.send({ t: "nja", k: this.table, from: this.selfId, to: peer.id, ok: false, n: Math.random() });
      return;
    }
    /**
     * Accepting opens a cloud room and posts its short code back with the
     * answer. The old WebRTC offer/answer dance is still here as the fallback
     * for the manual (no-internet) path, but a room needs no ICE at all — which
     * is why "accept" now always ends in a playable match.
     */
    try {
      const net = new NetSession();
      net.host(this.name, this.skin);
      this.rooms.set(peer.id, net);
      this.send({ t: "nja", k: this.table, from: this.selfId, to: peer.id, ok: true, code: net.code, n: Math.random() });
      this.onRoom?.(net, peer, "host");
      return;
    } catch {
      /* fall through to the direct channel */
    }
    try {
      const offer = await makeOffer();
      this.offers.set(peer.id, offer);
      window.setTimeout(() => {
        if (this.offers.delete(peer.id)) this.onError?.("link timed out");
      }, 25000);
      this.send({ t: "nja", k: this.table, from: this.selfId, to: peer.id, ok: true, sdp: offer.sdp, n: Math.random() });
    } catch (e) {
      this.onError?.(String((e as Error).message || "link failed"));
    }
  }
}
