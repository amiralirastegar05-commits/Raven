import { useEffect, useRef, useState } from "react";
import { Avatar, Btn, CoinChip, IconCheck, IconPlay, ScreenFrame } from "./common";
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
  return (
  <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-1">
    <Avatar skinId={skin} size={30} ring={RARITY_COLOR[getSkin(skin).rarity]} />
    <span className="flex min-w-0 flex-1 items-center gap-1">
      <span className="truncate text-sm font-extrabold">{name}</span>
      {creators.has((name || "").trim().toLowerCase()) && <CreatorBadge />}
    </span>
    {tag && <span className="rounded bg-[#ffb12e] px-1.5 text-[10px] font-black text-[#3a1d00]">{tag}</span>}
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
    <ScreenFrame title={t("net.title")} onBack={() => { session.reset(); onBack(); }} right={<CoinChip />}>
      {floating}
      <div className="relative mx-auto flex h-full w-full max-w-[720px] flex-col gap-2 pb-2">
        <div className="text-center">
          <div className="font-display text-outline" style={{ fontSize: "clamp(15px,4.4vh,22px)", color: "#7dd3fc" }}>
            {t("net.subtitle")}
          </div>
        </div>

        {!net || net.phase === "idle" || net.phase === "closed" || net.phase === "error" ? (
          <div className="flex min-h-0 flex-1 flex-col justify-center gap-3">
            {errText && (
              <div className="rounded-xl border-2 border-red-500/60 bg-red-500/15 px-3 py-2 text-center text-sm font-bold text-red-200">
                {errText}
              </div>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={startHosting}
                disabled={busy}
                className="btn-3d font-display flex flex-col items-center gap-1 rounded-2xl border-b-[5px] border-[#0f6b2f] bg-gradient-to-b from-[#4ade80] to-[#16a34a] px-3 py-3 text-outline"
                style={{ touchAction: "manipulation" }}
              >
                <span style={{ fontSize: "clamp(17px,5vh,24px)" }}>{t("net.create")}</span>
                <span className="text-[11px] font-bold text-white/80">{t("net.host")}</span>
              </button>
              <div className="rounded-2xl border-2 border-white/15 bg-white/5 p-2">
                <div className="mb-1 text-center text-[11px] font-extrabold uppercase tracking-widest text-white/55">{t("net.join")}</div>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))}
                  placeholder={t("net.enterCode")}
                  dir="ltr"
                  className="font-display w-full rounded-xl border-2 border-white/20 bg-black/50 px-2 py-1.5 text-center tracking-[0.35em] text-white outline-none focus:border-[#ffb12e]"
                  style={{ fontSize: "clamp(15px,4.6vh,20px)" }}
                />
                <Btn variant="blue" className="mt-1.5 w-full py-1.5 text-lg" disabled={busy || code.trim().length < 4} onClick={doJoin}>
                  {busy ? t("net.connecting") : t("net.join")}
                </Btn>
                {errText && (
                  <Btn variant="dark" className="mt-1.5 w-full py-1 text-sm" onClick={(err === "badCode" ? doJoin : err === "network" ? runProbe : startHosting)}>
                    {err === "network" ? t("net.test") : t("net.retry")}
                  </Btn>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-[12px] leading-snug text-sky-100/90">
              {t("net.wifiNote")}
            </div>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={runProbe}
                className="btn-3d rounded-lg border-2 border-white/20 bg-white/5 px-2.5 py-1 text-[12px] font-extrabold text-white/75"
                style={{ touchAction: "manipulation" }}
              >
                <span className="flex items-center gap-1"><Icon name="plug" size={13} /> {probe === "busy" ? t("net.testing") : t("net.test")}</span>
              </button>
              {probe && probe !== "busy" && (
                <span className={`rounded-lg px-2 py-1 text-[12px] font-extrabold ${probe.ok ? "bg-[#22c55e]/20 text-[#86efac]" : "bg-red-500/20 text-red-200"}`}>
                  <span className="flex items-center gap-1">
                    <Icon name={probe.ok ? "check" : "cross"} size={12} stroke={2.8} />
                    {probe.ok ? t("net.testOk", { ms: probe.ms }) : t("net.testFail")}
                  </span>
                </span>
              )}
            </div>
            <div className="text-center text-[11px] font-bold text-white/40">{t("net.viaServer")}</div>
            <div className="text-center text-[11px] font-bold text-white/40">{t("net.botsOff")}</div>
          </div>
        ) : busy ? (
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-white/20 border-t-[#ffb12e]" />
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
                  className="btn-3d rounded-lg border-2 border-[#38bdf8]/60 bg-[#38bdf8]/15 px-2.5 py-1 text-[11px] font-extrabold text-[#bae6fd]"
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
                  className="btn-3d rounded-lg border-2 border-[#a855f7]/70 bg-[#a855f7]/20 px-2.5 py-1 text-[11px] font-extrabold text-[#e9d5ff]"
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
                <div className="rounded-xl border border-dashed border-white/20 px-2 py-3 text-center text-[12px] font-bold text-white/40">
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
                      className="flex-1 rounded-lg border-2 px-1 py-0.5 text-[11px] font-extrabold"
                      style={{
                        borderColor: on ? md?.color ?? "#38bdf8" : "rgba(255,255,255,0.16)",
                        background: on ? `${md?.color ?? "#38bdf8"}22` : "transparent",
                        color: on ? "#fff" : "rgba(255,255,255,0.6)",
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
