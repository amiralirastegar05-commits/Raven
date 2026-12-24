/* ------------------------------------------------------------------ */
/* live links over Supabase Realtime                                    */
/* ------------------------------------------------------------------ */
/**
 * The public MQTT brokers are the cheapest way to reach another phone, but they
 * are often blocked or simply down, which is why rooms "never worked". Raven
 * already talks to its own Supabase project for accounts, the board, friends
 * and chat, so the same socket is used here: a broadcast channel for the room
 * traffic and a presence channel for the "who is nearby" list.
 *
 * Everything in this file fails softly: the callers fall back to the brokers.
 */
import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import { CLOUD_ANON, CLOUD_URL } from "./cloud";

let client: SupabaseClient | null = null;

function supabase(): SupabaseClient {
  if (!client) {
    client = createClient(CLOUD_URL, CLOUD_ANON, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 25 } },
    });
  }
  return client;
}

export type LinkStatus = "connecting" | "open" | "closed";

export interface RoomLink {
  status: LinkStatus;
  send: (payload: unknown, priority?: boolean) => void;
  stop: () => void;
}

/**
 * Supabase counts the messages a client may publish (ten a second by default),
 * so the room keeps a token bucket and simply drops the extra state packets —
 * a missing 12 Hz frame is invisible, a throttled socket is not.
 */
function throttle(limit = 8) {
  let tokens = limit;
  let last = performance.now();
  return () => {
    const now = performance.now();
    tokens = Math.min(limit, tokens + ((now - last) / 1000) * limit);
    last = now;
    if (tokens < 1) return false;
    tokens -= 1;
    return true;
  };
}

/** a broadcast channel that carries the room's JSON packets */
export function openRoom(
  code: string,
  onData: (raw: string) => void,
  onOpen: () => void,
  onFail: () => void
): RoomLink {
  const link: RoomLink = { status: "connecting", send: () => {}, stop: () => {} };
  /** separate budgets: movement frames never starve shots, hits, nades or lobby control */
  const stateBudget = throttle(7);
  const priorityBudget = throttle(18);
  let channel: RealtimeChannel | null = null;
  let opened = false;
  let stopped = false;

  const timer = window.setTimeout(() => {
    if (!opened && !stopped) {
      link.status = "closed";
      onFail();
    }
  }, 7000);

  try {
    channel = supabase().channel(`raven-room-${code}`.toLowerCase(), {
      config: { broadcast: { self: false, ack: false }, presence: { key: code } },
    });
    channel.on("broadcast", { event: "m" }, (msg) => {
      const body = (msg as { payload?: unknown })?.payload;
      if (body === undefined) return;
      try {
        onData(JSON.stringify(body));
      } catch {
        /* a malformed frame is dropped */
      }
    });
    channel.subscribe((state) => {
      if (stopped) return;
      if (state === "SUBSCRIBED") {
        opened = true;
        link.status = "open";
        window.clearTimeout(timer);
        onOpen();
      } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") {
        link.status = "closed";
        if (!opened) {
          window.clearTimeout(timer);
          onFail();
        }
      }
    });
  } catch {
    link.status = "closed";
    window.clearTimeout(timer);
    onFail();
    return link;
  }

  link.send = (payload, priority = false) => {
    if (!channel || link.status !== "open") return;
    if (priority ? !priorityBudget() : !stateBudget()) return;
    try {
      void channel.send({ type: "broadcast", event: "m", payload });
    } catch {
      /* the socket will reconnect on its own */
    }
  };
  link.stop = () => {
    stopped = true;
    link.status = "closed";
    window.clearTimeout(timer);
    try {
      if (channel) void supabase().removeChannel(channel);
    } catch {
      /* ignore */
    }
    channel = null;
  };
  return link;
}

export interface LivePeer {
  id: string;
  name: string;
  skin: string;
}

export interface PresenceLink {
  status: LinkStatus;
  peers: () => LivePeer[];
  broadcast: (event: string, payload: unknown) => void;
  /** announce who we are; safe to call again after a reconnect */
  track: (name: string, skin: string) => void;
  stop: () => void;
}

/**
 * A presence channel: everybody who opens the nearby screen tracks themselves
 * here and the list updates the moment a phone joins or leaves. No heartbeat,
 * no polling, no codes.
 */
export function openPresence(
  topic: string,
  self: { id: string; name: string; skin: string },
  onSync: (peers: LivePeer[]) => void,
  onEvent: (event: string, payload: unknown) => void,
  onFail: () => void
): PresenceLink {
  const selfId = self.id;
  const link: PresenceLink = { status: "connecting", peers: () => [], broadcast: () => {}, track: () => {}, stop: () => {} };
  const budget = throttle(6);
  let channel: RealtimeChannel | null = null;
  let stopped = false;
  let list: LivePeer[] = [];

  const timer = window.setTimeout(() => {
    if (!stopped && link.status !== "open") {
      link.status = "closed";
      onFail();
    }
  }, 7000);

  try {
    channel = supabase().channel(`raven-near-${topic}`.toLowerCase(), {
      config: { broadcast: { self: false, ack: false }, presence: { key: selfId } },
    });
    channel.on("presence", { event: "sync" }, () => {
      const state = channel?.presenceState() || {};
      const next: LivePeer[] = [];
      for (const [key, metas] of Object.entries(state)) {
        if (key === selfId) continue;
        const meta = (metas as { name?: string; skin?: string }[])[0];
        if (!meta) continue;
        next.push({ id: key, name: meta.name || "Player", skin: meta.skin || "rookie" });
      }
      list = next.sort((a, b) => a.name.localeCompare(b.name));
      onSync(list);
    });
    channel.on("broadcast", { event: "n" }, (msg) => {
      const p = (msg as { payload?: { e?: string; d?: unknown } })?.payload;
      if (p && typeof p.e === "string") onEvent(p.e, p.d);
    });
    channel.subscribe((state) => {
      if (stopped) return;
      if (state === "SUBSCRIBED") {
        link.status = "open";
        window.clearTimeout(timer);
        // announce ourselves as soon as the channel accepts presence
        try {
          void channel?.track({ name: self.name, skin: self.skin });
        } catch {
          /* ignore */
        }
      } else if (state === "CHANNEL_ERROR" || state === "TIMED_OUT" || state === "CLOSED") {
        if (link.status !== "open") {
          link.status = "closed";
          window.clearTimeout(timer);
          onFail();
        }
      }
    });
  } catch {
    link.status = "closed";
    window.clearTimeout(timer);
    onFail();
    return link;
  }

  link.peers = () => list;
  link.broadcast = (event, payload) => {
    if (!channel || link.status !== "open" || !budget()) return;
    try {
      void channel.send({ type: "broadcast", event: "n", payload: { e: event, d: payload } });
    } catch {
      /* ignore */
    }
  };
  link.stop = () => {
    stopped = true;
    link.status = "closed";
    window.clearTimeout(timer);
    try {
      if (channel) void supabase().removeChannel(channel);
    } catch {
      /* ignore */
    }
    channel = null;
    list = [];
  };
  link.track = (name: string, skin: string) => {
    try {
      void channel?.track({ name, skin });
    } catch {
      /* ignore */
    }
  };
  return link;
}
