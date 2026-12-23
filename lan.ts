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
function whenGathered(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      if (pc.iceGatheringState === "complete") {
        pc.removeEventListener("icegatheringstatechange", done);
        resolve();
      }
    };
    pc.addEventListener("icegatheringstatechange", done);
    window.setTimeout(resolve, 4000); // never hang the lobby
  });
}

function newPeer(): RTCPeerConnection {
  // no STUN/TURN on purpose: only local/LAN candidates, which is what a shared
  // Wi-Fi or a phone hotspot gives us. The code carries the rest.
  return new RTCPeerConnection({ iceServers: [] });
}

export interface LanHost {
  /** show this to the other player (the "invite" code) */
  offerCode: string;
  session: LanSession;
  /** paste the answer code the guest sends back */
  accept: (answerCode: string) => Promise<void>;
}

export async function createHost(): Promise<LanHost> {
  const pc = newPeer();
  const dc = pc.createDataChannel(CHANNEL, { ordered: true });
  const session = wire("host", pc, dc);
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  await whenGathered(pc);
  const offerCode = pack({ v: 1, kind: "offer", sdp: pc.localDescription?.sdp ?? "" });
  return {
    offerCode,
    session,
    accept: async (answerCode: string) => {
      const data = unpack<{ kind: string; sdp: string }>(answerCode);
      if (data.kind !== "answer") throw new Error("that is not an answer code");
      await pc.setRemoteDescription({ type: "answer", sdp: data.sdp });
    },
  };
}

export interface LanGuest {
  /** send this back to the host */
  answerCode: string;
  session: LanSession;
}

export async function joinHost(offerCode: string): Promise<LanGuest> {
  const data = unpack<{ kind: string; sdp: string }>(offerCode);
  if (data.kind !== "offer") throw new Error("that is not an invite code");
  const pc = newPeer();
  const channel = new Promise<RTCDataChannel>((resolve) => {
    pc.ondatachannel = (e) => resolve(e.channel);
  });
  await pc.setRemoteDescription({ type: "offer", sdp: data.sdp });
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);
  await whenGathered(pc);
  const dc = await channel;
  const session = wire("guest", pc, dc);
  const answerCode = pack({ v: 1, kind: "answer", sdp: pc.localDescription?.sdp ?? "" });
  return { answerCode, session };
}
