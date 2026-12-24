import { useCallback, useEffect, useRef, useState } from "react";
import { Btn, Panel, PanelHead, Pick, TabStrip, copyText } from "./common";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { getSave } from "./storage";
import { MAPS } from "./maps";
import { authUser, friendList, inviteFriend, type FriendRow } from "./cloud";
import { NetSession, probeServer, relayBaseUrl, type GameMsg, type MatchConfig, type NetMsg, type NetPlayerInfo } from "./net";
import { NearbyLobby, createHost, joinHost, nearbyTable, type LanSession, type NearbyPeer } from "./lan";

/** what the game screen picks up when a networked match starts */
export interface PendingMatch {
  map: string;
  duration: number;
  mode: string;
  self: string;
  players: NetPlayerInfo[];
  send: (m: GameMsg) => void;
  on: (cb: (from: string, m: GameMsg) => void) => () => void;
  leave: () => void;
}

let pending: PendingMatch | null = null;
export const setPendingMatch = (m: PendingMatch) => { pending = m; };
/** peek without consuming: a re-render must still see the room it is joining */
export const peekPendingMatch = (): PendingMatch | null => pending;
/** only drop it once the engine has actually taken it */
export const clearPendingMatch = () => { pending = null; };
export const takePendingMatch = (): PendingMatch | null => {
  const p = pending;
  pending = null;
  return p;
};

type Tab = "online" | "wifi";

export default function RoomsScreen({
  back,
  onPlay,
  initialCode = "",
  onClearCode,
}: {
  back: () => void;
  onPlay: () => void;
  initialCode?: string;
  onClearCode?: () => void;
}) {
  const fa = useLang() === "fa";
  const t = (a: string, b: string) => (fa ? a : b);
  const [tab, setTab] = useState<Tab>("online");
  const [msg, setMsg] = useState("");
  const [code, setCode] = useState(initialCode);
  const [players, setPlayers] = useState<NetPlayerInfo[]>([]);
  const [room, setRoom] = useState("");
  const [phase, setPhase] = useState("idle");
  const [role, setRole] = useState<"idle" | "host" | "guest">("idle");
  const [ping, setPing] = useState(0);
  const [map, setMap] = useState(getSave().map || "island");
  const [mode, setMode] = useState<"ffa" | "tdm" | "duel">("ffa");
  const [friends, setFriends] = useState<FriendRow[]>([]);
  const sess = useRef<NetSession | null>(null);
  /** a match is running: leaving this screen must not cut the match line */
  const started = useRef(false);

  /* ---------------- nearby (Wi-Fi / hotspot) ---------------- */
  const lobby = useRef<NearbyLobby | null>(null);
  const [nearby, setNearby] = useState<NearbyPeer[]>([]);
  const [scanning, setScanning] = useState(false);
  const [table, setTable] = useState("");
  const [asking, setAsking] = useState<NearbyPeer | null>(null);
  const replyAsk = useRef<((ok: boolean) => void) | null>(null);
  const [peerName, setPeerName] = useState("");
  const [peerSkin, setPeerSkin] = useState("rookie");
  const [lanState, setLanState] = useState("idle");
  const lan = useRef<LanSession | null>(null);
  const [manual, setManual] = useState(false);
  // manual (no-internet) code path
  const [offer, setOffer] = useState("");
  const [answer, setAnswer] = useState("");
  const [paste, setPaste] = useState("");
  const hostRef = useRef<{ offerCode: string; session: LanSession; accept: (c: string) => Promise<void> } | null>(null);
  /** the accepting phone owns the cloud room, so it starts the duel by itself */
  const autoStart = useRef(false);

  const say = (s: string) => setMsg(s);

  useEffect(() => {
    if (authUser()) void friendList().then(setFriends).catch(() => {});
  }, []);

  useEffect(() => () => {
    // always shut down the discovery lobby so sockets never leak across matches
    lobby.current?.stop();
    lobby.current = null;
    if (started.current) return;
    sess.current?.leave();
    lan.current?.close();
  }, []);

  /* ---------------- online room (relay / mesh) ---------------- */
  const syncRoom = useCallback(() => {
    const s = sess.current;
    if (!s) return;
    setPhase(s.phase);
    setRole(s.phase === "idle" ? "idle" : s.role);
    setPlayers(s.players);
    setRoom(s.code);
    setPing(s.ping);
    if (s.error) setMsg(s.error);
  }, []);

  const joinWithCode = useCallback((raw: string) => {
    const clean = raw.trim().toUpperCase();
    if (clean.length < 4) { setMsg(t("کد اتاق را بزن", "type the room code")); sfx.error(); return; }
    sfx.click();
    sess.current?.leave();
    const s = new NetSession();
    sess.current = s;
    setRole("guest");
    s.subscribe(syncRoom);
    s.onStart = (cfg: MatchConfig) => begin(cfg.players, cfg.map, cfg.duration, cfg.mode);
    s.join(clean, getSave().name, getSave().skin);
    setMsg(t("در حال اتصال…", "connecting…"));
  }, [syncRoom]);

  // auto-join when arriving from an accepted room-invite banner
  useEffect(() => {
    if (!initialCode) return;
    setCode(initialCode);
    onClearCode?.();
    joinWithCode(initialCode);
  }, [initialCode]);

  const host = async () => {
    sfx.click();
    sess.current?.leave();
    const s = new NetSession();
    sess.current = s;
    setRole("host");
    s.subscribe(syncRoom);
    s.onStart = (cfg: MatchConfig) => begin(cfg.players, cfg.map, cfg.duration, cfg.mode);
    s.host(getSave().name, getSave().skin);
    setMsg(t("اتاق ساخته شد؛ کد را برای دوستت بفرست", "room created — send the code"));
  };

  const join = async () => {
    joinWithCode(code);
  };

  /** the waiting side watches the roster and fires the duel itself */
  useEffect(() => {
    if (!autoStart.current || started.current) return;
    const s = sess.current;
    if (!s || s.role !== "host" || s.phase !== "lobby" || s.players.length < 2) return;
    autoStart.current = false;
    const id = window.setTimeout(() => {
      const now = sess.current;
      if (!now || now.role !== "host" || started.current) return;
      sfx.buy();
      now.startMatch(map, 180, "duel");
      begin(now.players, map, 180, "duel");
    }, 700);
    return () => window.clearTimeout(id);
  }, [players, phase, map]);

  /** wire the live socket into the engine and jump into the match */
  const begin = (plist: NetPlayerInfo[], m: string, dur: number, md: string) => {
    const s = sess.current;
    if (!s) return;
    started.current = true;
    lobby.current?.stop();
    lobby.current = null;
    const raw = plist.length ? plist : s.players;
    const roster: NetPlayerInfo[] = raw
      .filter((p) => p && typeof p.id === "string" && p.id)
      .map((p) => ({ ...p, name: String(p.name || "Player").slice(0, 18), skin: String(p.skin || "rookie") }));
    if (!roster.some((p) => p.id === s.selfId)) {
      roster.unshift({ id: s.selfId, name: getSave().name || "Player", skin: getSave().skin || "rookie" });
    }
    setPendingMatch({
      map: m || map,
      duration: dur || 180,
      mode: md || mode,
      self: s.selfId,
      players: roster,
      send: (m2) => s.sendGame(m2),
      on: (cb) => {
        s.onGame = (from, m3) => { cb(from, m3); };
        return () => { s.onGame = null; };
      },
      leave: () => s.leave(),
    });
    onPlay();
  };

  const start = () => {
    const s = sess.current;
    if (!s || s.role !== "host") return;
    sfx.buy();
    s.startMatch(map, 180, mode);
    begin(s.players, map, 180, mode);
  };

  /* ---------------- nearby: live list ---------------- */
  useEffect(() => {
    if (tab !== "wifi") return;
    let stopped = false;
    const l = new NearbyLobby();
    lobby.current = l;
    setScanning(true);
    l.onChange = () => setNearby(l.peers.filter((p) => p.id !== l.selfId));
    l.onAsk = (peer, reply) => {
      setAsking(peer);
      replyAsk.current = reply;
      sfx.tick();
    };
    l.onLink = (session, peer) => link(session, peer.name, peer.skin);
    l.onRoom = (net, peer, r) => adopt(net, peer.name, r === "host");
    l.onError = (reason) => setMsg(t("اتصال نزدیک برقرار نشد: ", "nearby link failed: ") + reason);
    void l.start(getSave().name, getSave().skin).then(() => {
      if (!stopped) {
        setScanning(false);
        setTable(l.table);
      }
    });
    void nearbyTable().then((k) => { if (!stopped) setTable(k); });
    return () => {
      stopped = true;
      l.stop();
      if (lobby.current === l) lobby.current = null;
      setNearby([]);
    };
  }, [tab]);

  /** a nearby pair linked through a cloud room (no WebRTC, no codes) */
  const adopt = (net: NetSession, name: string, hostSide: boolean) => {
    sess.current?.leave();
    sess.current = net;
    setRole(hostSide ? "host" : "guest");
    net.subscribe(syncRoom);
    net.onStart = (cfg: MatchConfig) => begin(cfg.players, cfg.map, cfg.duration, cfg.mode);
    autoStart.current = hostSide;
    setPeerName(name);
    setAsking(null);
    replyAsk.current = null;
    setLanState("connected");
    setMsg(t("به ", "linked to ") + name + t(" وصل شدی — مسابقه شروع می‌شود", " — starting the match"));
    sfx.buy();
  };

  /** both phones end up here with an open channel: no server, direct link */
  const link = (session: LanSession, name: string, skin = "rookie") => {
    lan.current = session;
    setPeerName(name);
    setPeerSkin(skin || "rookie");
    setAsking(null);
    replyAsk.current = null;
    setMsg(t("در انتظار اتصال مستقیم…", "opening direct link…"));
    setLanState(session.state());
    session.onState((st) => {
      setLanState(st);
      if (st === "connected") {
        setMsg(t("اتصال برقرار شد — مسابقه را شروع کن", "linked — start the match"));
        sfx.buy();
      } else if (st === "closed") {
        setMsg(t("اتصال بسته شد", "connection closed"));
      }
    });
    session.onMessage((m: NetMsg) => {
      if (m.t === "start") {
        const opp = Array.isArray(m.players) ? m.players.find((p) => p.id !== session.role) : undefined;
        nearbyStart(m.map, m.duration, m.mode || "duel", opp?.name, opp?.skin);
      }
    });
  };

  const invite = async (peer: NearbyPeer) => {
    const l = lobby.current;
    if (!l) return;
    sfx.click();
    setMsg(t("در انتظار پذیرش ", "waiting for ") + peer.name + " …");
    try {
      const r = await l.invite(peer);
      if (r.net) adopt(r.net, r.peer.name, false);
      else if (r.session) link(r.session, r.peer.name, r.peer.skin);
    } catch (e) {
      const why = String((e as Error).message || "");
      setMsg(why === "declined" ? t("دعوت رد شد", "invite declined") : t("پاسخی نیامد؛ دوباره امتحان کن", "no answer — try again"));
      sfx.error();
    }
  };

  const answerAsk = (ok: boolean) => {
    sfx.click();
    replyAsk.current?.(ok);
    replyAsk.current = null;
    if (!ok) setAsking(null);
    else setMsg(t("در حال ساخت اتصال…", "opening the link…"));
  };

  /** build the match on top of the direct channel */
  const nearbyStart = (m: string, dur: number, md: string, oppName?: string, oppSkin?: string) => {
    const session = lan.current;
    if (!session) return;
    const me: NetPlayerInfo = { id: session.role, name: getSave().name, skin: getSave().skin };
    const other: NetPlayerInfo = {
      id: session.role === "host" ? "guest" : "host",
      name: oppName || peerName || "peer",
      skin: oppSkin || peerSkin || "rookie",
    };
    started.current = true;
    lobby.current?.stop();
    lobby.current = null;
    setPendingMatch({
      map: m,
      duration: dur,
      mode: md,
      self: me.id,
      players: [me, other],
      send: (x) => session.send(x),
      on: (cb) => session.onMessage((y) => {
        if (y.t === "st" || y.t === "sh" || y.t === "hit" || y.t === "kill" || y.t === "nade" || y.t === "boom") cb(other.id, y);
      }),
      leave: () => session.close(),
    });
    onPlay();
  };

  const startNearby = () => {
    if (sess.current && sess.current.role === "host") { start(); return; }
    const session = lan.current;
    if (!session) { say(t("اول به یک بازیکن وصل شو", "link with a player first")); sfx.error(); return; }
    if (session.role !== "host") { say(t("فقط میزبان می‌تواند شروع کند", "only the host can start")); sfx.error(); return; }
    if (session.state() !== "connected") { say(t("اتصال کامل نشده؛ یک لحظه صبر کن", "the link is still opening — one moment")); sfx.error(); return; }
    sfx.buy();
    const me: NetPlayerInfo = { id: "host", name: getSave().name, skin: getSave().skin };
    const other: NetPlayerInfo = { id: "guest", name: peerName || "peer", skin: peerSkin || "rookie" };
    session.send({ t: "start", map, duration: 180, players: [me, other], mode: "duel" });
    nearbyStart(map, 180, "duel", other.name, other.skin);
  };

  /* ---------------- manual codes (no internet at all) ---------------- */
  const startHost = async () => {
    sfx.click();
    try {
      const h = await createHost(true);
      hostRef.current = h;
      link(h.session, t("مهمان نزدیک", "nearby guest"));
      setOffer(h.offerCode);
      setMsg(t("کد را به بازیکن نزدیک بده، سپس کد پاسخ را اینجا بچسبان", "give the invite code, then paste the answer code here"));
    } catch (e) {
      setMsg(String((e as Error).message || "webrtc failed"));
      sfx.error();
    }
  };

  const acceptAnswer = async () => {
    if (!hostRef.current || !paste.trim()) return;
    try {
      await hostRef.current.accept(paste.trim());
      setAnswer(paste.trim());
      setMsg(t("در حال برقراری اتصال…", "connecting…"));
      sfx.buy();
    } catch (e) {
      setMsg(String((e as Error).message || "bad code"));
      sfx.error();
    }
  };

  const startGuest = async () => {
    if (!paste.trim()) { setMsg(t("کد دعوت میزبان را بچسبان", "paste the host invite code")); sfx.error(); return; }
    sfx.click();
    try {
      const g = await joinHost(paste.trim(), true);
      link(g.session, t("میزبان نزدیک", "nearby host"));
      setAnswer(g.answerCode);
      setMsg(t("این کد پاسخ را به میزبان بده", "send this answer code back to the host"));
    } catch (e) {
      setMsg(String((e as Error).message || "bad invite code"));
      sfx.error();
    }
  };

  const copy = async (v: string) => {
    const ok = await copyText(v);
    say(ok ? t("کپی شد", "copied") : t("دستی انتخاب و کپی کن", "select and copy manually"));
    sfx.click();
  };

  const refreshTable = async () => {
    setScanning(true);
    const k = await nearbyTable(true);
    setTable(k);
    setScanning(false);
    say(t("شبکه تازه شد", "network refreshed"));
  };

  const card = "rounded-[10px] border border-white/10 bg-white/[0.04] p-2";
  const linked = !!lan.current;

  return (
    <div className="absolute inset-0 z-40 flex flex-col p-2" dir={fa ? "rtl" : "ltr"} style={{ background: "linear-gradient(180deg,#0a1224,#05070f)" }}>
      <Panel className="flex min-h-0 flex-1 flex-col p-2">
        <PanelHead icon="globe" color="#22d3ee" title={t("بازی گروهی", "Play together")} right={
          <button type="button" onClick={() => { sfx.back(); back(); }} className="rounded-full border border-white/20 px-2 py-1 text-[11px] font-black text-white/70">
            {t("بازگشت", "back")}
          </button>
        } />
        <TabStrip<Tab>
          value={tab}
          onChange={(v) => { sfx.click(); setTab(v); setMsg(""); }}
          options={[
            { v: "online", label: t("آنلاین (کد اتاق)", "online room") },
            { v: "wifi", label: t("وای‌فای / نزدیک", "nearby Wi-Fi") },
          ]}
        />
        <div className="scroll-y mt-2 min-h-0 flex-1 space-y-2 text-[12px] text-white/80">
          {tab === "online" && (
            <>
              <div className={card}>
                <div className="mb-1 flex items-center gap-1.5">
                  <Btn variant="green" silent onClick={() => void host()} className="flex-1 py-1.5 text-[12px]">{t("ساختن اتاق", "create room")}</Btn>
                  <span className="text-[10px] text-white/40">/</span>
                  <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} dir="ltr" placeholder={t("کد اتاق", "room code")} className="w-24 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[12px]" />
                  <Btn variant="dark" silent onClick={() => void join()} className="px-2 py-1.5 text-[12px]">{t("ورود", "join")}</Btn>
                </div>
                <div className="flex items-center justify-between text-[10px] text-white/45">
                  <span>{t("وضعیت", "state")}: {phase} · {players.length} {t("نفر", "players")} {ping ? `· ${ping}ms` : ""}</span>
                  <button type="button" className="underline" onClick={async () => { const p = await probeServer(); setMsg(`${p.ok ? "ok" : "mesh"} · ${p.ms}ms · ${p.via}`); }}>{t("تست سرور", "test server")}</button>
                </div>
                {room && (
                  <div className="mt-1 flex items-center gap-1">
                    <span className="text-[11px] text-white/50">{t("کد اتاق", "code")}:</span>
                    <b dir="ltr" className="text-cyan-300">{room}</b>
                    <button type="button" onClick={() => void copy(room)} className="rounded-[6px] border border-white/15 px-1.5 text-[10px]">{t("کپی", "copy")}</button>
                  </div>
                )}
              </div>
              {room && role === "host" && friends.length > 0 && (
                <div className={card}>
                  <div className="mb-1 text-[10px] text-white/55">{t("دعوت مستقیم دوستان", "invite friends")}</div>
                  <div className="flex flex-wrap gap-1">
                    {friends.map((f) => (
                      <button key={f.name} type="button" onClick={async () => {
                        const r = await inviteFriend(room, map, mode, f.name);
                        say(r.ok ? t(`دعوت برای ${f.name} رفت`, `invited ${f.name}`) : (r.reason || "error"));
                      }} className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-2 py-0.5 text-[10px] font-bold text-cyan-100">
                        + {f.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className={card}>
                <div className="mb-1 flex items-center gap-1.5">
                  <Pick value={mode} className="flex-1" onChange={(v) => setMode(v)}
                    options={[
                      { v: "ffa", label: t("همه با همه", "free for all") },
                      { v: "tdm", label: t("تیمی", "team") },
                      { v: "duel", label: t("دوئل", "duel") },
                    ]} />
                  <Pick value={map} className="flex-1" onChange={(v) => setMap(v)}
                    options={MAPS.map((m) => ({ v: m.id, label: m.name }))} />
                </div>
                <Btn variant="orange" silent disabled={role !== "host"} onClick={() => void start()} className="w-full py-1.5 text-[12px] disabled:opacity-45">
                  {role === "guest" ? t("منتظر شروع توسط میزبان…", "waiting for host…") : t("شروع مسابقه", "start match")}
                </Btn>
              </div>
              <div className="space-y-1">
                {players.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-[8px] border border-white/10 bg-white/5 px-2 py-[4px] text-[11px]">
                    <span>{p.name}{p.id === sess.current?.selfId ? ` · ${t("تو", "you")}` : ""}</span>
                    <span className="text-[10px] text-white/40">{p.team === 1 ? t("قرمز", "red") : p.team === 0 ? t("آبی", "blue") : ""}</span>
                  </div>
                ))}
              </div>
              <div className="text-[10px] leading-relaxed text-white/40">
                {t("اتاق روی سوکت زندهٔ ابری Supabase وصل می‌شود و اگر در دسترس نباشد، خودکار روی رلهٔ کلادفلر و سپس شبکهٔ MQTT می‌رود. لینک فعلی: ",
                   "the room runs on the Supabase Realtime socket and falls back to the Cloudflare relay, then the MQTT mesh. link: ")}
                <span dir="ltr">{sess.current?.transport ?? (relayBaseUrl() ? "relay" : "auto")}</span>
              </div>
            </>
          )}

          {tab === "wifi" && (
            <>
              <div className={card}>
                <div className="mb-1 flex items-center justify-between">
                  <b className="font-black text-white/85">{t("بازیکن‌های این شبکه", "players on this network")}</b>
                  <span className="rounded-full bg-white/10 px-1.5 py-[1px] text-[10px] text-white/60">
                    {scanning ? t("جست‌وجو…", "scanning…") : (nearby.length ? `${nearby.length} ${t("نفر", "found")}` : t("خالی", "empty"))}
                  </span>
                </div>
                <div className="mb-1 text-[10px] leading-relaxed text-white/45">
                  {t("گوشی میزبان هات‌اسپات را روشن کن، بقیه به همان هات‌اسپات وصل شوند و همین صفحه را باز کنند. اسم‌ها خودشان این‌جا می‌آیند؛ روی اسم بزن تا وصل شوی.",
                     "turn the hotspot on, let the others join it and open this screen. names show up here on their own — tap a name to link.")}
                </div>
                <div className="space-y-1">
                  {nearby.map((p) => (
                    <div key={p.id} className="flex items-center justify-between rounded-[8px] border border-white/10 bg-white/5 px-2 py-[5px]">
                      <span className="flex items-center gap-1.5 text-[12px] font-bold text-white/85">
                        <i className="inline-block h-2 w-2 rounded-full bg-[#4ade80]" />
                        {p.name}
                      </span>
                      <Btn variant="green" silent onClick={() => void invite(p)} className="px-2 py-[3px] text-[11px]">{t("دعوت", "invite")}</Btn>
                    </div>
                  ))}
                  {!nearby.length && (
                    <div className="rounded-[8px] border border-dashed border-white/15 px-2 py-3 text-center text-[11px] text-white/40">
                      {scanning ? t("در حال گشتن روی شبکه…", "looking around the network…") : t("هنوز کسی پیدا نشد — هر دو گوشی باید روی یک هات‌اسپات باشند و اینترنت داشته باشند", "nobody yet — both phones must be on the same hotspot and online")}
                    </div>
                  )}
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] text-white/35">
                  <button type="button" onClick={() => void refreshTable()} className="underline">
                    {t("میز شبکه", "table")}: <bdi dir="ltr">{table || "…"}</bdi> ↻
                  </button>
                  <span>{t("وضعیت", "link")}: {lanState}</span>
                </div>
              </div>

              {asking && (
                <div className="rounded-[10px] border border-[#f59e0b]/50 bg-[#f59e0b]/10 p-2">
                  <div className="mb-1 text-[12px] font-black text-[#fde68a]">
                    {asking.name} {t("می‌خواهد وصل شود", "wants to link")}
                  </div>
                  <div className="flex gap-1">
                    <Btn variant="green" silent onClick={() => answerAsk(true)} className="flex-1 py-1.5 text-[12px]">{t("قبول", "accept")}</Btn>
                    <Btn variant="dark" silent onClick={() => answerAsk(false)} className="flex-1 py-1.5 text-[12px]">{t("رد", "reject")}</Btn>
                  </div>
                </div>
              )}

              {linked && (
                <div className="rounded-[10px] border border-[#22c55e]/50 bg-[#22c55e]/10 p-2">
                  <div className="mb-1 text-[12px] font-black text-[#bbf7d0]">
                    {t("وصل شدی به ", "linked to ")}{peerName || t("بازیکن نزدیک", "nearby player")} ({lanState})
                  </div>
                  <div className="flex gap-1">
                    <Btn variant="orange" silent disabled={lan.current?.role !== "host" && sess.current?.role !== "host"} onClick={startNearby} className="flex-1 py-1.5 text-[12px] disabled:opacity-45">
                      {lan.current?.role === "guest" ? t("منتظر میزبان…", "waiting for host…") : t("شروع دوئل", "start duel")}
                    </Btn>
                    <Btn variant="dark" silent onClick={() => {
                      lan.current?.close();
                      lan.current = null;
                      setPeerName("");
                      setLanState("idle");
                      setMsg(t("قطع شد", "unlinked"));
                    }} className="px-2 py-1.5 text-[12px]">{t("قطع", "drop")}</Btn>
                  </div>
                  <div className="mt-1 flex items-center gap-1 text-[11px] text-white/60">
                    <span>{t("نقشه", "map")}</span>
                    <Pick value={map} className="flex-1" onChange={(v) => setMap(v)}
                      options={MAPS.map((m) => ({ v: m.id, label: m.name }))} />
                  </div>
                </div>
              )}

              <button type="button" onClick={() => { sfx.click(); setManual((v) => !v); }}
                className="w-full rounded-[8px] border border-white/10 bg-white/5 px-2 py-1 text-[11px] text-white/50">
                {manual ? t("بستن کد دستی", "hide manual codes") : t("بدون اینترنت؟ اتصال با کد دستی", "no internet? use manual codes")}
              </button>
              {manual && (
                <>
                  <div className={card}>
                    <div className="mb-1 font-black text-white/80">{t("میزبان (بدون اینترنت)", "host (offline)")}</div>
                    <Btn variant="green" silent onClick={() => void startHost()} className="w-full py-1.5 text-[12px]">{t("ساخت کد دعوت", "make invite code")}</Btn>
                    {offer && (
                      <>
                        <textarea dir="ltr" readOnly value={offer} onClick={(e) => e.currentTarget.select()} className="mt-1 h-16 w-full rounded-[8px] border border-white/15 bg-black/50 p-1 text-[9px] text-white/70" />
                        <Btn variant="dark" silent onClick={() => void copy(offer)} className="mt-1 w-full py-1 text-[11px]">{t("کپی کد دعوت", "copy invite")}</Btn>
                        <textarea value={paste} onChange={(e) => setPaste(String(e.target.value))} dir="ltr" placeholder={t("کد پاسخ حریف", "opponent answer code")} className="mt-1 h-14 w-full rounded-[8px] border border-white/15 bg-black/40 p-1 text-[9px]" />
                        <Btn variant="orange" silent onClick={() => void acceptAnswer()} className="mt-1 w-full py-1.5 text-[12px]">{t("وصل کن", "connect")}</Btn>
                      </>
                    )}
                  </div>
                  <div className={card}>
                    <div className="mb-1 font-black text-white/80">{t("مهمان", "guest")}</div>
                    <textarea value={paste} onChange={(e) => setPaste(String(e.target.value))} dir="ltr" placeholder={t("کد دعوت میزبان", "host invite code")} className="h-16 w-full rounded-[8px] border border-white/15 bg-black/40 p-1 text-[9px]" />
                    <Btn variant="dark" silent onClick={() => void startGuest()} className="mt-1 w-full py-1.5 text-[12px]">{t("ساخت کد پاسخ", "make answer code")}</Btn>
                    {answer && (
                      <>
                        <textarea dir="ltr" readOnly value={answer} onClick={(e) => e.currentTarget.select()} className="mt-1 h-16 w-full rounded-[8px] border border-white/15 bg-black/50 p-1 text-[9px] text-white/70" />
                        <Btn variant="dark" silent onClick={() => void copy(answer)} className="mt-1 w-full py-1 text-[11px]">{t("کپی کد پاسخ", "copy answer")}</Btn>
                      </>
                    )}
                  </div>
                </>
              )}
            </>
          )}
          <div className="h-4 text-[11px] font-bold text-[#fde68a]">{msg}</div>
        </div>
      </Panel>
    </div>
  );
}
