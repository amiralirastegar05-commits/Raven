import { useEffect, useRef, useState } from "react";
import showcaseBg from "./assets/showcase-bg.webp";
import { Avatar, Btn, IconCheck, IconPlay, Panel, ScreenFrame } from "./common";
import { getMap, isRandomMap, pickMapId } from "./maps";
import { Icon } from "./icons";
import { getSkin, RARITY_COLOR } from "./skins";
import { CreatorBadge, useCreatorSet } from "./badges";
import { updateSave, useSave } from "./storage";
import { useLang, useT } from "./i18n";
import { getMode } from "./modes";
import { sfx } from "./audio";
import { probeServer, useNetSession, type MatchConfig, type NetSession } from "./net";
import { InviteSheet } from "./Rooms";

const CodeBox = ({ code, label, copyText }: { code: string; label: string; copyText: string }) => {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="text-[11px] font-extrabold uppercase tracking-widest text-white/50">{label}</div>
      <div className="flex items-center gap-2">
        <div
          className="font-display rounded-xl border-[3px] border-[#ffb12e] bg-black/50 px-4 py-1 tracking-[0.35em] text-[#ffe9a0]"
          style={{ fontSize: "clamp(22px,7vh,38px)", textShadow: "0 0 18px #ffb12e88" }}
        >
          {code}
        </div>
        <Btn
          variant={copied ? "green" : "dark"}
          className="px-3 py-1.5 text-sm"
          onClick={() => {
            navigator.clipboard?.writeText(code).catch(() => {});
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1400);
          }}
        >
          {copied ? <Icon name="check" size={13} stroke={3} /> : copyText}
        </Btn>
      </div>
    </div>
  );
};

const PlayerRow = ({ name, skin, tag }: { name: string; skin: string; tag?: string }) => {
  const creators = useCreatorSet();
  const def = getSkin(skin);
  const accent = def.theme?.[0] ?? "#38bdf8";
  return (
    <div
      className="relative flex items-center gap-2 overflow-hidden rounded-[11px] px-2 py-1.5"
      style={{
        border: `1.5px solid ${accent}66`,
        background: `linear-gradient(90deg, ${accent}22, rgba(8,13,28,.94) 66%)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,.12), 0 0 16px ${accent}22`,
      }}
    >
      <Avatar skinId={skin} size={30} ring={RARITY_COLOR[def.rarity]} className="rounded-[7px]" />
      <span className="flex min-w-0 flex-1 items-center gap-1">
        <span className="truncate text-sm font-extrabold text-white">{name}</span>
        {creators.has((name || "").trim().toLowerCase()) && <CreatorBadge compact />}
      </span>
      {tag && <span className="pill pill-gold shrink-0 px-1.5 py-[1px] text-[9px]">{tag}</span>}
    </div>
  );
};

export default function OnlineScreen({
  session,
  onBack,
  onLeave,
  onStarted,
  initialCode,
  autoJoin,
}: {
  session: NetSession;
  onBack: () => void;
  onLeave: () => void;
  onStarted: (cfg: MatchConfig) => void;
  /** code handed over by an invite banner */
  initialCode?: string;
  /** join `initialCode` as soon as the screen mounts */
  autoJoin?: boolean;
}) {
  const t = useT();
  const fa = useLang() === "fa";
  const save = useSave();
  const net = useNetSession(session);
  const [code, setCode] = useState(() => {
    if (initialCode) return initialCode.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    try {
      const q = new URLSearchParams(window.location.search).get("room");
      return q ? q.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6) : "";
    } catch {
      return "";
    }
  });
  const [inviteOpen, setInviteOpen] = useState(false);
  const autoDone = useRef(false);
  const [probe, setProbe] = useState<null | { ok: boolean; ms: number; via?: string } | "busy">(null);
  const [shared, setShared] = useState(false);

  const runProbe = async () => {
    sfx.click();
    setProbe("busy");
    const res = await probeServer();
    setProbe(res);
  };

  const shareLink = () => {
    const url = `${window.location.origin}${window.location.pathname}?room=${session.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setShared(true);
    window.setTimeout(() => setShared(false), 1600);
  };
  const map = getMap(save.map);
  const randomMap = isRandomMap(save.map);

  // the session lives in App, so re-attach the match callback on every mount
  useEffect(() => {
    session.onStart = (cfg: MatchConfig) => onStarted(cfg);
    return () => {
      session.onStart = null;
    };
  }, [session, onStarted]);

  const startHosting = () => {
    sfx.click();
    session.host(save.name, save.skin);
  };

  useEffect(() => {
    if (!autoJoin || autoDone.current) return;
    const c = (initialCode || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    if (c.length < 4) return;
    if (session.phase !== "idle") return;
    autoDone.current = true;
    session.join(c, save.name, save.skin);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoJoin, initialCode]);

  const doJoin = () => {
    const c = code.trim().toUpperCase();
    if (c.length < 4) {
      sfx.error();
      return;
    }
    sfx.click();
    session.join(c, save.name, save.skin);
  };

  const leave = () => {
    session.leave();
    onLeave();
  };

  const err = net?.phase === "error" ? net.error : "";
  const errText =
    err === "badCode"
      ? t("net.badCode")
      : err === "hostGone"
        ? t("net.hostGone")
        : err === "full"
          ? t("net.full")
          : err === "network"
            ? t("net.serverDown")
            : err === "disconnected"
              ? t("net.disconnected")
              : err
                ? `${t("net.error")} (${err})`
                : "";

  const busy = net?.phase === "creating" || net?.phase === "connecting";
  const floating = (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 10 }).map((_, i) => (
        <span
          key={i}
          className="absolute h-2.5 w-2.5 rounded-sm opacity-40"
          style={{
            left: `${(i * 41) % 96}%`,
            top: `${(i * 67) % 92}%`,
            background: ["#38bdf8", "#f472b6", "#fbbf24", "#34d399"][i % 4],
            animation: `floaty ${3 + (i % 4)}s ease-in-out ${i * 0.25}s infinite`,
          }}
        />
      ))}
    </div>
  );

  return (
    <ScreenFrame title={t("net.title")} onBack={() => { session.reset(); onBack(); }} >
      {floating}
      <div className="relative mx-auto flex h-full w-full max-w-[720px] flex-col gap-2 pb-2">
        <div className="text-center">
          <div className="font-display text-outline" style={{ fontSize: "clamp(15px,4.4vh,22px)", color: "#7dd3fc" }}>
            {t("net.subtitle")}
          </div>
        </div>

        {!net || net.phase === "idle" || net.phase === "closed" || net.phase === "error" ? (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {errText && (
              <div className="pill mx-auto px-3 py-1 text-[11px] text-[#fecaca]" style={{ borderColor: "rgba(248,113,113,.7)", background: "rgba(80,16,20,.85)" }}>
                {errText}
              </div>
            )}

            <div className="grid min-h-0 flex-1 items-stretch gap-2 md:grid-cols-[1fr_auto_1fr]">
              {/* join a room */}
              <Panel className="flex min-h-0 flex-col p-2" style={{ borderColor: "rgba(167,139,250,.45)" }}>
                <div className="relative min-h-[clamp(52px,15vh,110px)] flex-1 overflow-hidden rounded-[10px]">
                  <img src={showcaseBg} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 62%" }} />
                  <span className="absolute inset-0" style={{ background: "radial-gradient(circle at 50% 62%, rgba(139,92,246,.42), rgba(6,10,22,.86) 72%)" }} />
                  <div className="absolute inset-0 grid place-items-center px-3">
                    <span className="pn pn-edge relative flex w-full max-w-[240px] items-center justify-center gap-1.5 rounded-[10px] px-2 py-1.5" style={{ borderColor: "rgba(196,181,253,.6)" }}>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span
                          key={i}
                          className="grid h-[clamp(18px,5.2vh,30px)] flex-1 place-items-center rounded-[6px] font-display text-[clamp(11px,3.4vh,18px)] text-[#e9d5ff]"
                          style={{ background: "rgba(4,8,18,.75)", border: "1px solid rgba(167,139,250,.55)", boxShadow: "inset 0 1px 0 rgba(255,255,255,.14)" }}
                        >
                          {code[i] ?? "·"}
                        </span>
                      ))}
                    </span>
                  </div>
                </div>
                <div className="mt-2 text-center">
                  <div className="font-display text-outline text-[clamp(14px,4.2vh,22px)] text-[#ddd6fe]">{t("net.join")}</div>
                  <div className="mt-0.5 text-[10px] font-bold leading-tight text-white/55">{t("net.joinHint")}</div>
                  <input
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
                    placeholder={t("net.enterCode")}
                    dir="ltr"
                    className="mt-1.5 w-full rounded-[9px] px-2 py-1.5 text-center font-display tracking-[0.4em] text-white outline-none"
                    style={{ background: "rgba(4,8,18,.7)", border: "1px solid rgba(167,139,250,.5)", fontSize: "clamp(13px,3.8vh,18px)" }}
                  />
                  <button
                    type="button"
                    disabled={busy || code.trim().length < 4}
                    onClick={doJoin}
                    className="cta-green mt-1.5 w-full rounded-[10px] py-1.5 font-display tracking-wide text-white"
                    style={{ touchAction: "manipulation", fontSize: "clamp(13px,3.9vh,19px)", opacity: busy || code.trim().length < 4 ? 0.6 : 1 }}
                  >
                    {busy ? t("net.connecting") : t("net.join")}
                  </button>
                  {errText && (
                    <button
                      type="button"
                      onClick={(err === "badCode" ? doJoin : err === "network" ? runProbe : startHosting)}
                      className="pill mt-1.5 w-full py-1 text-[10px] font-black text-white/80"
                      style={{ touchAction: "manipulation" }}
                    >
                      {err === "network" ? t("net.test") : t("net.retry")}
                    </button>
                  )}
                </div>
              </Panel>

              {/* the versus mark between the two doors */}
              <div className="hidden items-center justify-center md:flex">
                <span
                  className="font-display grid h-11 w-11 -skew-x-12 place-items-center rounded-[10px] text-[18px] text-white"
                  style={{
                    background: "linear-gradient(160deg, #a855f7, #6d28d9 60%, #3b0764)",
                    border: "1.5px solid rgba(233,213,255,.7)",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), 0 0 22px rgba(168,85,247,.75)",
                    textShadow: "0 2px 0 rgba(40,10,80,.8)",
                  }}
                >
                  <span className="skew-x-12">VS</span>
                </span>
              </div>

              {/* host a room */}
              <Panel className="flex min-h-0 flex-col p-2" style={{ borderColor: "rgba(74,222,128,.45)" }}>
                <div className="relative min-h-[clamp(52px,15vh,110px)] flex-1 overflow-hidden rounded-[10px]">
                  <img src={showcaseBg} alt="" draggable={false} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: "50% 58%" }} />
                  <span className="absolute inset-0" style={{ background: "radial-gradient(circle at 50% 58%, rgba(52,211,153,.32), rgba(6,10,22,.88) 72%)" }} />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-1.5 px-2 pb-1">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="grid h-[clamp(16px,4.6vh,26px)] w-[clamp(14px,4vh,22px)] place-items-center rounded-t-[6px]"
                        style={{ background: "rgba(56,189,248,.28)", border: "1px solid rgba(103,232,249,.6)", boxShadow: "0 0 12px rgba(34,211,238,.45)" }}
                      >
                        <Icon name="user" size={11} color="#a5f3fc" />
                      </span>
                    ))}
                    <span
                      className="grid h-[clamp(16px,4.6vh,26px)] w-[clamp(16px,4.6vh,26px)] place-items-center rounded-[6px]"
                      style={{ background: "linear-gradient(180deg,#4ade80,#15803d)", border: "1px solid #bbf7d0", boxShadow: "0 0 14px rgba(74,222,128,.7)" }}
                    >
                      <Icon name="plus" size={11} color="#04220f" />
                    </span>
                  </div>
                </div>
                <div className="mt-2 text-center">
                  <div className="font-display text-outline text-[clamp(14px,4.2vh,22px)] text-[#bbf7d0]">{t("net.create")}</div>
                  <div className="mt-0.5 text-[10px] font-bold leading-tight text-white/55">{t("net.createHint")}</div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={startHosting}
                    className="cta-green mt-1.5 w-full rounded-[10px] py-1.5 font-display tracking-wide text-white"
                    style={{ touchAction: "manipulation", fontSize: "clamp(13px,3.9vh,19px)", opacity: busy ? 0.6 : 1 }}
                  >
                    {t("net.create")}
                  </button>
                </div>
              </Panel>
            </div>

            {/* footer strip: the code, the connection test, the rules */}
            <Panel className="shrink-0 px-2 py-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-white/60">
                <span className="flex min-w-0 flex-1 items-center gap-1"><Icon name="link" size={11} color="#7dd3fc" /> <span className="truncate">{t("net.wifiNote")}</span></span>
                <span className="hidden h-4 w-px shrink-0 bg-white/15 sm:block" />
                <button
                  type="button"
                  onClick={runProbe}
                  className="pill shrink-0 px-1.5 py-[2px] text-[9px] text-[#a5f3fc]"
                  style={{ touchAction: "manipulation", borderColor: "rgba(34,211,238,.6)" }}
                >
                  <span className="flex items-center gap-[3px]"><Icon name="plug" size={9} color="#67e8f9" /> {probe === "busy" ? t("net.testing") : t("net.test")}</span>
                </button>
                {probe && probe !== "busy" && (
                  <span className={`pill shrink-0 px-1.5 py-[2px] text-[9px] ${probe.ok ? "pill-green" : ""}`}>
                    <span className="flex items-center gap-[3px]">
                      <Icon name={probe.ok ? "check" : "cross"} size={9} stroke={2.8} />
                      {probe.ok ? t("net.testOk", { ms: probe.ms }) : t("net.testFail")}
                    </span>
                  </span>
                )}
                <span className="hidden h-4 w-px shrink-0 bg-white/15 sm:block" />
                <span className="hidden shrink-0 items-center gap-1 text-white/45 sm:flex"><Icon name="users" size={10} color="#9fc0ff" /> {t("net.botsOff")}</span>
              </div>
            </Panel>

            <div className="shrink-0 text-center text-[9px] font-bold text-white/30">{t("net.viaServer")}</div>
          </div>
        ) : busy ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 anim-fade">
            <div className="h-11 w-11 animate-spin rounded-full border-4 border-white/15" style={{ borderTopColor: "#ffd34d", boxShadow: "0 0 26px rgba(255,211,77,.45)" }} />
            <div className="font-display text-lg text-white/80">{t("net.connecting")}</div>
            <div className="max-w-[320px] text-center text-[12px] font-bold leading-snug text-white/50">{t("net.slow")}</div>
            <Btn variant="dark" className="px-4 py-1 text-sm" onClick={leave}>
              {t("net.cancel")}
            </Btn>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-2">
            {net.isHost ? (
              <div className="flex flex-col items-center gap-1">
                <CodeBox code={net.code} label={t("net.code")} copyText={t("net.copy")} />
                <button
                  type="button"
                  onClick={shareLink}
                  className="pill px-2.5 py-1 text-[11px] font-extrabold text-[#bae6fd]"
                  style={{ touchAction: "manipulation" }}
                >
                  <span className="flex items-center gap-1"><Icon name="link" size={12} /> {shared ? t("net.shared") : t("net.share")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setInviteOpen(true);
                  }}
                  className="pill px-2.5 py-1 text-[11px] font-extrabold text-[#e9d5ff]"
                  style={{ touchAction: "manipulation" }}
                >
                  <span className="flex items-center gap-1"><Icon name="friends" size={12} /> {fa ? "دعوت دوستان" : "invite friends"}</span>
                </button>
              </div>
            ) : (
              <div className="text-center text-[12px] font-bold text-[#ffe9a0]">
                {t("net.code")}: <span className="font-display tracking-[0.3em]">{net.code}</span>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-widest text-white/50">
              <span>
                {t("net.players")} · {net.players.length}/4
              </span>
              {net.isHost && <span className="text-[#86efac]">{t("net.waiting")}</span>}
            </div>

            <div className="scroll-y flex min-h-0 flex-1 flex-col gap-1.5 pr-1">
              {net.players.map((p) => (
                <PlayerRow
                  key={p.id}
                  name={p.name}
                  skin={p.skin}
                  tag={p.id === net.selfId ? t("net.you") : p.id === "host" ? t("net.host") : undefined}
                />
              ))}
              {net.players.length < 2 && (
                <div className="rounded-[11px] px-2 py-3 text-center text-[12px] font-bold text-white/40" style={{ border: "1.5px dashed rgba(255,255,255,.18)", background: "rgba(8,13,28,.5)" }}>
                  {t("net.waitingHint")}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-widest text-white/45">{t("net.rules")}</span>
              <div className="flex min-w-0 flex-1 gap-1">
                {(["ffa", "tdm", "duel"] as const).map((id) => {
                  const md = getMode(id);
                  const on = (save.mode === id) || (id === "ffa" && save.mode !== "tdm" && save.mode !== "duel");
                  const locked = id === "duel" && net.players.length !== 2;
                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={!net.isHost || locked}
                      onClick={() => {
                        sfx.click();
                        updateSave({ mode: id });
                      }}
                      className={`flex-1 rounded-[8px] px-1 py-[3px] text-[11px] font-extrabold ${on ? "pill-on" : "pill"}`}
                      style={{
                        borderColor: on ? md?.color ?? "#38bdf8" : "rgba(255,255,255,0.16)",
                        opacity: net.isHost ? (locked ? 0.4 : 1) : 0.7,
                        touchAction: "manipulation",
                      }}
                    >
                      <span className="flex items-center justify-center gap-1">
                        <Icon name={md?.icon ?? "swords"} size={12} color={on ? "#fff" : "rgba(255,255,255,0.6)"} />
                        {fa ? md?.fa : md?.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-center gap-2 rounded-xl bg-black/40 px-2 py-1.5 text-[12px] font-bold text-white/70">
              <span className="flex items-center gap-1">
                <Icon name={randomMap ? "dice" : map.icon} size={14} color={randomMap ? "#a3e635" : map.accent} />
                {randomMap ? t("maps.random") : map.name}
              </span>
              <span className="text-white/30">•</span>
              <span>{save.duration / 60} {t("menu.minutes")}</span>
            </div>

            {net.isHost ? (
              <Btn
                variant="green"
                disabled={net.players.length < 2}
                className={`w-full ${net.players.length >= 2 ? "animate-[pulsePlay_1.6s_ease-in-out_infinite]" : "opacity-60"}`}
                style={{ height: "clamp(44px,13vh,64px)", fontSize: "clamp(18px,5.6vh,28px)" }}
                onClick={() => {
                  sfx.click();
                  updateSave({ map: save.map, duration: save.duration });
                  // online rooms host team fight, free for all or a straight 1v1 duel
                  net.startMatch(pickMapId(save.map), save.duration, save.mode === "tdm" ? "tdm" : save.mode === "duel" ? "duel" : "ffa");
                }}
              >
                <span className="flex items-center justify-center gap-2"><IconPlay size={22} /> {t("net.start")}</span>
              </Btn>
            ) : (
              <div className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 py-2 text-sm font-extrabold text-white/70">
                <IconCheck size={16} /> {t("net.hostStarts")}
              </div>
            )}
            {net.isHost && net.players.length < 2 && (
              <div className="text-center text-[11px] font-bold text-white/45">{t("net.needPlayers")}</div>
            )}
            <Btn variant="dark" className="w-full py-1.5 text-base" onClick={leave}>
              {t("net.leave")}
            </Btn>
          </div>
        )}
      </div>
      <InviteSheet open={inviteOpen} code={net?.code || session.code || ""} map={save.map} mode={save.mode} onClose={() => setInviteOpen(false)} />
    </ScreenFrame>
  );
}
