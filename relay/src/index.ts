/**
 * Raven Arena relay — Cloudflare Worker + Durable Object.
 *
 * One Durable Object instance per room code. It simply fans every incoming
 * websocket message out to the other sockets of the same room:
 *
 *   ws  →  wss://<worker>.workers.dev/room/<CODE>
 *
 * The game talks plain JSON over that socket (heartbeats, roster, start and
 * gameplay packets), so the worker stays tiny and cheap.
 */

export interface Env {
  ROOMS: DurableObjectNamespace;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    // tiny health endpoint used by the in-game "test connection" button
    if (url.pathname === "/" || url.pathname === "/health") {
      return new Response(JSON.stringify({ ok: true, service: "raven-relay", rooms: "durable-object" }), {
        headers: { "content-type": "application/json", ...CORS },
      });
    }

    const m = /^\/room\/([A-Za-z0-9]{3,12})$/.exec(url.pathname);
    if (!m) return new Response("not found", { status: 404, headers: CORS });

    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("expected a websocket upgrade", { status: 426, headers: CORS });
    }

    const id = env.ROOMS.idFromName(m[1].toUpperCase());
    return env.ROOMS.get(id).fetch(request);
  },
};

/** pulls the sender id out of a hello / heartbeat / bye packet */
function peerId(data: string): string {
  try {
    const msg = JSON.parse(data) as { id?: unknown; info?: { id?: unknown } };
    const id = msg.info?.id ?? msg.id;
    return typeof id === "string" ? id : "";
  } catch {
    return "";
  }
}

/** one instance per room code – holds the live sockets of that room */
export class Room {
  private sockets = new Set<WebSocket>();
  /** last seen participant id per socket, so a drop can be announced at once */
  private ids = new Map<WebSocket, string>();

  constructor(private state: DurableObjectState) {
    void this.state;
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade") !== "websocket") {
      return new Response("expected a websocket upgrade", { status: 426 });
    }
    // the room code is the object name, so clients always land together
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    server.accept();

    // a loaded room is capped so a leaked code cannot be flooded
    if (this.sockets.size >= 8) {
      try {
        server.send(JSON.stringify({ t: "full" }));
        server.close(1013, "room full");
      } catch {
        /* ignore */
      }
      return new Response(null, { status: 101, webSocket: client });
    }

    this.sockets.add(server);

    let dropped = false;
    const drop = () => {
      if (dropped) return;
      dropped = true;
      const gone = this.ids.get(server);
      this.ids.delete(server);
      this.sockets.delete(server);
      // the game already understands "bye", so a silent drop looks like a leave
      this.broadcast(JSON.stringify(gone ? { t: "bye", id: gone } : { t: "peer-left" }), server);
    };

    server.addEventListener("message", (event) => {
      const data = typeof event.data === "string" ? event.data : "";
      if (!data) return;
      if (!this.ids.has(server)) {
        const id = peerId(data);
        if (id) this.ids.set(server, id);
      }
      this.broadcast(data, server);
    });
    server.addEventListener("close", drop);
    server.addEventListener("error", drop);

    return new Response(null, { status: 101, webSocket: client });
  }

  private broadcast(data: string, except?: WebSocket) {
    for (const s of this.sockets) {
      if (s === except) continue;
      try {
        s.send(data);
      } catch {
        this.sockets.delete(s);
      }
    }
  }
}
