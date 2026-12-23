import { useCallback, useEffect, useRef, useState } from "react";
import { Btn, Panel, PanelHead, TabStrip } from "./common";
import { sfx } from "./audio";
import { getSave } from "./storage";
import { MAPS } from "./maps";
import { NetSession, probeServer, relayBaseUrl, type GameMsg, type MatchConfig, type NetMsg, type NetPlayerInfo } from "./net";
import { createHost, joinHost, type LanSession } from "./lan";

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
export const takePendingMatch = (): PendingMatch | null => {
  const p = pending;
  pending = null;
  return p;
};

type Tab = "online" | "wifi";
const fa = () => (localStorage.getItem("lang") || "fa") !== "en";
const t = (a: string, b: string) => (fa() ? a : b);

export default function RoomsScreen({ back, onPlay }: { back: () => void; onPlay: () => void }) {
  const [tab, setTab] = useState<Tab>("online");
  const [msg, setMsg] = useState("");
  const [code, setCode] = useState("");
  const [players, setPlayers] = useState<NetPlayerInfo[]>([]);
  const [room, setRoom] = useState("");
  const [phase, setPhase] = useState("idle");
  const [ping, setPing] = useState(0);
  const [map, setMap] = useState(getSave().map || "island");
  const [mode, setMode] = useState<"ffa" | "tdm" | "duel">("ffa");
  const sess = useRef<NetSession | null>(null);
  // nearby (Wi-Fi) state
  const [offer, setOffer] = useState("");
  const [answer, setAnswer] = useState("");
  const [paste, setPaste] = useState("");
  const lan = useRef<LanSession | null>(null);
  const hostRef = useRef<{ offerCode: string; session: LanSession; accept: (c: string) => Promise<void> } | null>(null);
  const [lanState, setLanState] = useState("idle");
  const [lanPeers, setLanPeers] = useState<string[]>([]);

  const say = (s: string) => setMsg(s);

  useEffect(() => () => { sess.current?.leave(); lan.current?.close(); }, []);

  /* ---------------- online room (relay / mesh) ---------------- */
  const ssend = (s: NetSession) => { void s; };

  const syncRoom = useCallback(() => {
    const s = sess.current;
    if (!s) return;
    setPhase(s.phase);
    setPlayers(s.players);
    setRoom(s.code);
    setPing(s.ping);
    if (s.error) setMsg(s.error);
  }, []);

  const host = async () => {
    sfx.click();
    sess.current?.leave();
    const s = new NetSession();
    sess.current = s;
    s.subscribe(syncRoom);
    s.onStart = (cfg: MatchConfig) => begin(cfg.players, cfg.map, cfg.duration, cfg.mode);
    s.host(getSave().name, getSave().skin);
    ssend(s);
    setMsg(t("اتاق ساخته شد؛ کد را برای دوستت بفرست", "room created — send the code"));
  };

  const join = async () => {
    if (code.trim().length < 4) { setMsg(t("کد اتاق را بزن", "type the room code")); sfx.error(); return; }
    sfx.click();
    sess.current?.leave();
    const s = new NetSession();
    sess.current = s;
    s.subscribe(syncRoom);
    s.onStart = (cfg: MatchConfig) => begin(cfg.players, cfg.map, cfg.duration, cfg.mode);
    s.join(code.trim(), getSave().name, getSave().skin);
    setMsg(t("در حال اتصال…", "connecting…"));
  };

  /** wire the live socket into the engine and jump into the match */
  const begin = (plist: NetPlayerInfo[], m: string, dur: number, md: string) => {
    const s = sess.current;
    if (!s) return;
    setPendingMatch({
      map: m || map,
      duration: dur || 180,
      mode: md || mode,
      self: s.selfId,
      players: plist.length ? plist : s.players,
      send: (m2) => s.sendGame(m2),
      on: (cb) => {
        s.onGame = (from, m3) => { void from; cb(from, m3); };
        return () => { s.onGame = null; };
      },
      leave: () => s.leave(),
    });
    onPlay();
  };

  const start = () => {
    const s = sess.current;
    if (!s) return;
    sfx.buy();
    s.startMatch(map, 180, mode);
    begin(s.players, map, 180, mode);
  };

  /* ---------------- nearby (Wi-Fi / hotspot) ---------------- */
  const lanBegin = async (session: LanSession) => {
    const me: NetPlayerInfo = { id: session.role, name: getSave().name, skin: getSave().skin };
    const peer: NetPlayerInfo = { id: session.role === "host" ? "guest" : "host", name: t("بازیکن نزدیک", "nearby player"), skin: "rookie" };
    session.send({ t: "hello", info: me, role: session.role });
    session.onMessage((m: NetMsg) => {
      if (m.t === "hello") {
        setLanPeers((p) => Array.from(new Set([...p, m.info.name])));
        session.send({ t: "roster", players: [me, m.info] });
      } else if (m.t === "roster") {
        setLanPeers(m.players.filter((p) => p.id !== me.id).map((p) => p.name));
      } else if (m.t === "start") {
        const others = m.players.filter((p) => p.id !== me.id);
        setPendingMatch({
          map: m.map, duration: m.duration, mode: m.mode || "duel", self: me.id,
          players: [me, ...others],
          send: (x) => session.send(x),
          on: (cb) => session.onMessage((y) => { if (y.t === "st" || y.t === "sh" || y.t === "hit" || y.t === "boom") cb(peer.id, y); }),
          leave: () => session.close(),
        });
        onPlay();
      }
    });
    session.onState(setLanState);
  };

  const startHost = async () => {
    sfx.click();
    try {
      const h = await createHost();
      hostRef.current = h;
      setOffer(h.offerCode);
      await lanBegin(h.session);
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
      setMsg(t("وصل شد", "connected"));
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
      const g = await joinHost(paste.trim());
      lan.current = g.session;
      setAnswer(g.answerCode);
      await lanBegin(g.session);
      setMsg(t("این کد پاسخ را به میزبان بده", "send this answer code back to the host"));
    } catch (e) {
      setMsg(String((e as Error).message || "bad invite code"));
      sfx.error();
    }
  };

  const copy = async (v: string) => {
    try { await navigator.clipboard.writeText(v); say(t("کپی شد", "copied")); }
    catch { say(t("دستی انتخاب و کپی کن", "select and copy manually")); }
    sfx.click();
  };

  const card = "rounded-[10px] border border-white/10 bg-white/[0.04] p-2";

  return (
    <div className="absolute inset-0 z-40 flex flex-col p-2" dir={fa() ? "rtl" : "ltr"} style={{ background: "linear-gradient(180deg,#0a1224,#05070f)" }}>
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
              <div className={card}>
                <div className="mb-1 flex items-center gap-1.5">
                  <select value={mode} onChange={(e) => setMode(e.target.value as "ffa" | "tdm" | "duel")} className="flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[11px] text-white">
                    <option value="ffa">{t("همه با همه", "free for all")}</option>
                    <option value="tdm">{t("تیمی", "team")}</option>
                    <option value="duel">{t("دوئل", "duel")}</option>
                  </select>
                  <select value={map} onChange={(e) => setMap(e.target.value)} className="flex-1 rounded-[8px] border border-white/15 bg-black/40 px-2 py-1 text-[11px] text-white">
                    {MAPS.map((m) => <option key={m.id} value={m.id}>{fa() ? m.name : m.name}</option>)}
                  </select>
                </div>
                <Btn variant="orange" silent onClick={() => void start()} className="w-full py-1.5 text-[12px]">{t("شروع مسابقه", "start match")}</Btn>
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
                {t("اتاق از رلهٔ کلادفلر استفاده می‌کند؛ اگر رله در دسترس نباشد، خودکار روی شبکهٔ عمومی MQTT وصل می‌شود. آدرس رله: ",
                   "the room uses the Cloudflare relay and falls back to a public MQTT mesh. relay: ")}
                <span dir="ltr">{relayBaseUrl() || "auto"}</span>
              </div>
            </>
          )}

          {tab === "wifi" && (
            <>
              <div className={card}>
                <div className="mb-1 font-black text-white/80">{t("هر دو روی یک وای‌فای یا هات‌اسپات", "both on the same Wi-Fi or hotspot")}</div>
                <div className="mb-1 text-[11px] text-white/50">
                  {t("بدون اینترنت و بدون سرور: یک نفر میزبان می‌شود، کد را می‌دهد، دیگری کد پاسخ را برمی‌گرداند.",
                     "no internet, no server: one hosts and shares a code, the other returns an answer code.")}
                </div>
                <Btn variant="green" silent onClick={() => void startHost()} className="w-full py-1.5 text-[12px]">{t("من میزبانم", "I host")}</Btn>
                {offer && (
                  <>
                    <textarea dir="ltr" readOnly value={offer} className="mt-1 h-16 w-full rounded-[8px] border border-white/15 bg-black/50 p-1 text-[9px] text-white/70" />
                    <div className="flex gap-1">
                      <Btn variant="dark" silent onClick={() => void copy(offer)} className="flex-1 py-1 text-[11px]">{t("کپی کد دعوت", "copy invite")}</Btn>
                    </div>
                    <textarea value={paste} onChange={(e) => setPaste(String(e.target.value))} dir="ltr" placeholder={t("کد پاسخ حریف", "opponent answer code")} className="mt-1 h-14 w-full rounded-[8px] border border-white/15 bg-black/40 p-1 text-[9px]" />
                    <Btn variant="orange" silent onClick={() => void acceptAnswer()} className="mt-1 w-full py-1.5 text-[12px]">{t("وصل کن", "connect")}</Btn>
                  </>
                )}
              </div>
              <div className={card}>
                <div className="mb-1 font-black text-white/80">{t("مهمان", "join as guest")}</div>
                <textarea value={paste} onChange={(e) => setPaste(String(e.target.value))} dir="ltr" placeholder={t("کد دعوت میزبان", "host invite code")} className="h-16 w-full rounded-[8px] border border-white/15 bg-black/40 p-1 text-[9px]" />
                <Btn variant="dark" silent onClick={() => void startGuest()} className="mt-1 w-full py-1.5 text-[12px]">{t("ساخت کد پاسخ", "make answer code")}</Btn>
                {answer && (
                  <>
                    <textarea dir="ltr" readOnly value={answer} className="mt-1 h-16 w-full rounded-[8px] border border-white/15 bg-black/50 p-1 text-[9px] text-white/70" />
                    <Btn variant="dark" silent onClick={() => void copy(answer)} className="mt-1 w-full py-1 text-[11px]">{t("کپی کد پاسخ", "copy answer")}</Btn>
                  </>
                )}
              </div>
              <div className="flex items-center justify-between rounded-[8px] border border-white/10 bg-white/5 px-2 py-1 text-[11px]">
                <span>{t("وضعیت اتصال", "link")}: {lanState}</span>
                <span className="text-white/50">{lanPeers.join(" · ") || t("بدون بازیکن", "no peer yet")}</span>
              </div>
              <Btn variant="orange" silent onClick={() => {
                const s = lan.current;
                const h = hostRef.current?.session;
                const sessn = s || h;
                if (!sessn) { say(t("اول وصل شو", "connect first")); return; }
                const me: NetPlayerInfo = { id: sessn.role, name: getSave().name, skin: getSave().skin };
                const other: NetPlayerInfo = { id: sessn.role === "host" ? "guest" : "host", name: lanPeers[0] || "peer", skin: "rookie" };
                sessn.send({ t: "start", map, duration: 180, players: [me, other], mode: "duel" });
                setPendingMatch({
                  map, duration: 180, mode: "duel", self: me.id, players: [me, other],
                  send: (x) => sessn.send(x),
                  on: (cb) => sessn.onMessage((y: NetMsg) => { if (y.t === "st" || y.t === "sh" || y.t === "hit" || y.t === "boom") cb(other.id, y); }),
                  leave: () => sessn.close(),
                });
                onPlay();
              }} className="w-full py-1.5 text-[12px]">{t("شروع دوئل نزدیک", "start nearby duel")}</Btn>
            </>
          )}
          <div className="h-4 text-[11px] font-bold text-[#fde68a]">{msg}</div>
        </div>
      </Panel>
    </div>
  );
}
