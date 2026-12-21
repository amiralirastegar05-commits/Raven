import { memo, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from "react";
import { Engine, type DeathInfo, type EngineCallbacks, type FeedEntry, type HudState, type MatchResult } from "./engine";
import { Icon } from "./icons";
import { CreatorBadge, useCreatorSet } from "./badges";
import { getMap, pickMapId } from "./maps";
import { faceURL, getSkin } from "./skins";
import { CONTROL_BASE, controlLayout, getSave, levelInfo, updateSave, useSave, type ControlId, type Difficulty } from "./storage";
import { sfx } from "./audio";
import { Avatar, Btn, Coin, IconFlame, IconPause, IconSkull, IconUp, fmtTime } from "./common";
import { SettingsPanel } from "./MenuScreens";
import { useLang, useT } from "./i18n";
import { getMode } from "./modes";
import { getWeapon } from "./weapons";
import { attachmentsOf } from "./attachments";
import WeaponArt from "./WeaponArt";
import type { MatchConfig, NetSession } from "./net";
import { stageRect, toStage, toStageDelta } from "./stage";
import { getLens } from "./lens";
import { TEAMS, teamOf } from "./teams";

type EngineRef = RefObject<Engine | null>;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ================================================================== */
/* touch controls                                                      */
/* ================================================================== */
function Joystick({ engineRef, scale }: { engineRef: EngineRef; scale: number }) {
  const zone = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const st = useRef({ id: -1, cx: 0, cy: 0 });
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const R = 58 * scale;
  useEffect(
    () => () => {
      engineRef.current?.setMove(0, 0);
    },
    [engineRef]
  );

  const update = (e: RPointerEvent) => {
    const rect = stageRect(zone.current!);
    const p = toStage(e.clientX, e.clientY);
    let dx = p.x - rect.left - st.current.cx;
    let dy = p.y - rect.top - st.current.cy;
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    if (knob.current) knob.current.style.transform = `translate(${dx}px, ${dy}px)`;
    engineRef.current?.setMove(dx / R, -dy / R);
  };
  const end = (e: RPointerEvent) => {
    if (e.pointerId !== st.current.id) return;
    st.current.id = -1;
    setPos(null);
    if (knob.current) knob.current.style.transform = "translate(0px, 0px)";
    engineRef.current?.setMove(0, 0);
  };

  return (
    <div
      ref={zone}
      className="absolute bottom-0 left-0 z-10"
      style={{ width: "46%", height: "70%", touchAction: "none" }}
      onPointerDown={(e) => {
        if (st.current.id !== -1) return;
        e.preventDefault();
        const rect = stageRect(zone.current!);
        const p = toStage(e.clientX, e.clientY);
        st.current.id = e.pointerId;
        st.current.cx = clamp(p.x - rect.left, R + 10, rect.width - R - 10);
        st.current.cy = clamp(p.y - rect.top, R + 10, rect.height - R - 10);
        setPos({ x: st.current.cx, y: st.current.cy });
        zone.current!.setPointerCapture(e.pointerId);
        requestAnimationFrame(() => update(e));
      }}
      onPointerMove={(e) => {
        if (e.pointerId === st.current.id) update(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      <div
        className="pointer-events-none absolute rounded-full border-[3px] border-white/35 bg-white/10 backdrop-blur-[1px]"
        style={{
          width: R * 2,
          height: R * 2,
          ...(pos ? { left: pos.x - R, top: pos.y - R } : { left: `max(24px, env(safe-area-inset-left))`, bottom: 22 }),
          opacity: pos ? 1 : 0.7,
        }}
      >
        <div
          ref={knob}
          className="absolute rounded-full border-2 border-white/70 bg-gradient-to-b from-white/60 to-white/25 shadow-lg"
          style={{ width: R * 0.82, height: R * 0.82, left: R - R * 0.41, top: R - R * 0.41 }}
        />
      </div>
    </div>
  );
}

function LookZone({ engineRef }: { engineRef: EngineRef }) {
  const st = useRef({ id: -1, x: 0, y: 0 });
  const end = (e: RPointerEvent) => {
    if (e.pointerId === st.current.id) st.current.id = -1;
  };
  return (
    <div
      className="absolute right-0 top-0 z-[5]"
      style={{ width: "62%", height: "100%", touchAction: "none" }}
      onPointerDown={(e) => {
        if (st.current.id !== -1) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        st.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== st.current.id) return;
        const d = toStageDelta(e.clientX - st.current.x, e.clientY - st.current.y);
        engineRef.current?.addLook(d.x, d.y);
        st.current.x = e.clientX;
        st.current.y = e.clientY;
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
    />
  );
}

/** pointer handlers for hold-buttons that also allow dragging to look around */
function useHold(engineRef: EngineRef, down: () => void, up: () => void, setPressed: (b: boolean) => void) {
  const st = useRef({ id: -1, x: 0, y: 0 });
  const end = (e: RPointerEvent) => {
    if (st.current.id !== e.pointerId) return;
    st.current.id = -1;
    setPressed(false);
    up();
  };
  return {
    onPointerDown: (e: RPointerEvent) => {
      if (st.current.id !== -1) return;
      e.preventDefault();
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      st.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      setPressed(true);
      down();
    },
    onPointerMove: (e: RPointerEvent) => {
      if (e.pointerId !== st.current.id) return;
      const d = toStageDelta(e.clientX - st.current.x, e.clientY - st.current.y);
      engineRef.current?.addLook(d.x, d.y);
      st.current.x = e.clientX;
      st.current.y = e.clientY;
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}

const ActionButtons = memo(function ActionButtons({
  engineRef,
  cooldown,
  grenades,
}: {
  engineRef: EngineRef;
  cooldown: number;
  grenades: number;
}) {
  const save = useSave();
  const s = save.settings;
  const tt = useT();
  // free-form layout: every button has its own centre (fraction of the screen)
  // and its own size, both set by the player in the layout editor
  const L = controlLayout(s);
  const size = (id: ControlId) => CONTROL_BASE[id] * L[id].size * (s.controlScale || 1);
  const box = (id: ControlId, on = false): React.CSSProperties => ({
    left: `${L[id].x * 100}%`,
    top: `${L[id].y * 100}%`,
    width: size(id),
    height: size(id),
    touchAction: "none",
    transform: `translate(-50%, -50%) scale(${on ? 0.93 : 1})`,
    transition: "transform 0.08s",
  });
  const [firePressed, setFirePressed] = useState(false);
  const [aimPressed, setAimPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [slidePressed, setSlidePressed] = useState(false);
  useEffect(
    () => () => {
      engineRef.current?.aimUp();
    },
    [engineRef]
  );
  const fireH = useHold(engineRef, () => { sfx.resume(); engineRef.current?.fireDown(); }, () => engineRef.current?.fireUp(), setFirePressed);
  const aimH = useHold(engineRef, () => engineRef.current?.aimDown(), () => engineRef.current?.aimUp(), setAimPressed);
  // "tap to stay scoped": the second tap lowers the scope again
  const [aimOn, setAimOn] = useState(false);
  const aimProps = s.aimToggle
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          e.preventDefault();
          e.stopPropagation();
          const next = !aimOn;
          setAimOn(next);
          setAimPressed(next);
          if (next) engineRef.current?.aimDown();
          else engineRef.current?.aimUp();
        },
        onPointerUp: () => {},
        onPointerCancel: () => {},
        onLostPointerCapture: () => {},
      }
    : aimH;
  const fireSize = size("fire");
  return (
    <div className="pointer-events-none absolute inset-0">
      {/* FIRE */}
      <div
        {...fireH}
        className="pointer-events-auto absolute z-20 select-none"
        style={box("fire", firePressed)}
      >
        <div className="absolute inset-0 overflow-hidden rounded-full border-[4px] border-[#ff8a8a]/70 shadow-[0_6px_0_#6b0f0f,0_0_26px_rgba(255,40,40,0.5)]" style={{ background: "radial-gradient(circle at 35% 30%, #ff5a5a, #c01818 60%, #7a0b0b)" }}>
          <div className="absolute inset-x-0 bottom-0 bg-black/55 transition-[height] duration-100" style={{ height: `${clamp(cooldown, 0, 1) * 100}%` }} />
        </div>
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0">
          <circle cx="50" cy="50" r="33" fill="none" stroke="#fff" strokeWidth="3" opacity="0.9" />
          <path d="M50 8v18M50 74v18M8 50h18M74 50h18" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity="0.9" />
          {firePressed && (
            <circle cx="50" cy="50" r="45" fill="none" stroke="#ffe27a" strokeWidth="5" strokeLinecap="round" strokeDasharray="283" transform="rotate(-90 50 50)" style={{ animation: "chargeRing 0.25s linear forwards" }} />
          )}
        </svg>
        <div className="font-display text-outline pointer-events-none absolute inset-0 flex items-center justify-center text-white" style={{ fontSize: fireSize * 0.21 }}>{tt("game.fire")}</div>
      </div>
      {/* SCOPE */}
      <div
        {...aimProps}
        className="pointer-events-auto absolute z-20 select-none"
        style={box("aim", aimPressed)}
      >
        <div className={`absolute inset-0 rounded-full border-[3px] backdrop-blur-[1px] ${aimPressed ? "border-[#7dd3fc] bg-[#0ea5e9]/55" : "border-white/55 bg-black/40"}`} />
        <svg viewBox="0 0 48 48" className="pointer-events-none absolute inset-0">
          <circle cx="24" cy="24" r="12" fill="none" stroke="#fff" strokeWidth="2.6" />
          <path d="M24 6v10M24 32v10M6 24h10M32 24h10" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="24" cy="24" r="1.8" fill="#ff4545" />
        </svg>
        <div className="font-display text-outline pointer-events-none absolute inset-x-0 -bottom-4 text-center text-[11px] text-white/90">{tt("game.aim")}</div>
      </div>
      {/* GRENADE */}
      <div
        className="pointer-events-auto absolute z-20 select-none"
        style={{ ...box("nade"), opacity: grenades > 0 ? 1 : 0.45 }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          sfx.resume();
          engineRef.current?.throwGrenade();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="absolute inset-0 rounded-full border-[3px] border-[#f59e0b]/70 bg-black/50" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[#fbbf24]">
          <Icon name="grenade" size={size("nade") * 0.46} stroke={1.9} />
        </div>
        <div className="font-display text-outline pointer-events-none absolute -right-0.5 -top-1 rounded-full bg-black/70 px-1 text-[10px] leading-tight text-[#fde68a]">{grenades}</div>
      </div>
      {/* JUMP */}
      <div
        className="pointer-events-auto absolute z-20 select-none"
        style={box("jump", jumpPressed)}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          setJumpPressed(true);
          engineRef.current?.jump();
        }}
        onPointerUp={() => setJumpPressed(false)}
        onPointerCancel={() => setJumpPressed(false)}
        onLostPointerCapture={() => setJumpPressed(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className={`absolute inset-0 rounded-full border-[3px] ${jumpPressed ? "border-white bg-white/35" : "border-white/45 bg-black/40"}`} />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white/90"><IconUp size={size("jump") * 0.47} /></div>
      </div>
      {/* SLIDE */}
      <div
        className="pointer-events-auto absolute z-20 select-none"
        style={box("slide", slidePressed)}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setSlidePressed(true);
          engineRef.current?.slide();
        }}
        onPointerUp={() => setSlidePressed(false)}
        onPointerCancel={() => setSlidePressed(false)}
        onLostPointerCapture={() => setSlidePressed(false)}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className={`absolute inset-0 rounded-full border-[3px] ${slidePressed ? "border-[#a3e635] bg-[#65a30d]/60" : "border-[#a3e635]/60 bg-black/45"}`} />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[#d9f99d]">
          <Icon name="slide" size={size("slide") * 0.5} fill color="#d9f99d" />
        </div>
      </div>
      {/* DANCE — signature emote for the selected character */}
      <div
        className="pointer-events-auto absolute z-20 select-none"
        style={box("dance")}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          sfx.resume();
          engineRef.current?.dance(getSave().dance);
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="absolute inset-0 rounded-full border-[3px] border-[#f472b6]/60 bg-black/45" />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[#f9a8d4]">
          <Icon name="dance" size={size("dance") * 0.52} stroke={1.9} />
        </div>
      </div>
    </div>
  );
});

/* ================================================================== */
/* HUD                                                                 */
/* ================================================================== */
function Chip({ border, children, className = "" }: { border: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`font-display text-outline flex items-center gap-1 rounded-md border-2 bg-black/60 px-1.5 leading-none ${className}`} style={{ borderColor: border, fontSize: "clamp(11px,3.5vh,17px)", height: "clamp(22px,6.4vh,32px)" }}>
      {children}
    </div>
  );
}

function Hud({ hud, feed }: { hud: HudState; feed: FeedEntry[] }) {
  const t = useT();
  const mdColor = getMode(hud.mode)?.color ?? "#38bdf8";
  const save = useSave();
  const lv = levelInfo(save.xp);
  const aw = "clamp(30px, 9.2vh, 46px)";
  const low = hud.timeLeft <= 10 && hud.phase === "playing";
  return (
    <div className="pointer-events-none absolute inset-0 z-[8]">
      {/* top center */}
      <div className="absolute left-1/2 top-[max(4px,env(safe-area-inset-top))] flex -translate-x-1/2 flex-col items-center gap-1">
        {hud.mode === "br" && (
          <div className="flex items-center gap-1">
            <Chip border={hud.meta.safe ? "#38bdf8" : "#ef4444"} className={hud.meta.safe ? "text-[#bae6fd]" : "animate-pulse text-[#fecaca]"}>
              <Icon name={hud.meta.safe ? "shield" : "warn"} size={14} color={hud.meta.safe ? "#7dd3fc" : "#fca5a5"} /> {hud.meta.alive} · {hud.meta.mine}m
            </Chip>
          </div>
        )}
        {(hud.mode === "zombie" || hud.mode === "build") && (
          <Chip border="#84cc16" className="text-[#d9f99d]"><Icon name="virus" size={14} color="#bef264" /> {t("mode.wave")} {hud.meta.wave}</Chip>
        )}
        {hud.mode === "point" && (
          <div className="flex items-center gap-1">
            <Chip border="#38bdf8" className="text-[#bae6fd]"><span className="h-2.5 w-2.5 rounded-full bg-[#38bdf8]" /> {hud.meta.mine}</Chip>
            <Chip border="#f87171" className="text-[#fecaca]"><span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" /> {hud.meta.theirs}</Chip>
          </div>
        )}
        {hud.meta.obj !== "" && (
          <div
            className="flex items-center gap-1.5 rounded-full border-2 px-2 py-0.5 text-[12px] font-extrabold"
            style={{ borderColor: mdColor, background: `${mdColor}22`, color: "#fff" }}
          >
            <Icon name={getMode(hud.mode)?.icon ?? "target"} size={13} color={mdColor} />
            <span className="truncate">{hud.meta.obj}</span>
            <span className="h-1.5 w-9 overflow-hidden rounded-full bg-black/50">
              <span className="block h-full rounded-full transition-[width] duration-200" style={{ width: `${Math.round(Math.max(0, Math.min(1, hud.meta.pct)) * 100)}%`, background: mdColor }} />
            </span>
          </div>
        )}
        {hud.mode === "bounty" && (
          <Chip border="#facc15" className="text-[#fde68a]"><Icon name="star" size={13} fill color="#facc15" /> {hud.meta.bountyKills} · {hud.meta.bounty || "—"}</Chip>
        )}
        {hud.mode === "tdm" && (
          <div className="flex items-center gap-1">
            {TEAMS.map((tm) => (
              <div
                key={tm.id}
                className="font-display text-outline flex items-center gap-1.5 rounded-lg border-2 px-2 leading-none"
                style={{
                  borderColor: tm.color,
                  background: tm.soft,
                  color: tm.color,
                  height: "clamp(20px,5.6vh,28px)",
                  outline: hud.myTeam === tm.id ? `2px solid ${tm.color}` : "none",
                  fontSize: "clamp(11px,3.4vh,16px)",
                  order: hud.myTeam === 1 ? (tm.id === 1 ? 0 : 2) : tm.id,
                }}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: tm.color }} />
                {tm.id === hud.myTeam ? "YOU" : ""} {hud.teamKills[tm.id]}
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <Chip border="#f59e0b" className="text-[#ffd9a0]"><IconFlame size={16} />{t("game.streak")}:{hud.streak}</Chip>
          <Chip border="#facc15" className={low ? "animate-pulse text-[#ff8a8a]" : "text-white"}>
            {t("game.timeLeft")}: {fmtTime(hud.timeLeft)}
          </Chip>
          <Chip border="#22c55e" className="text-[#b7ffcf]"><Coin size={15} />{save.coins.toLocaleString()}</Chip>
        </div>
        <div className="flex items-start gap-[3px]">
          {hud.rows.slice(0, 9).map((r, i) => (
            <div key={r.id} className="flex flex-col items-center" style={{ width: aw }}>
              <div className="w-full truncate text-center font-extrabold leading-none text-outline" style={{ fontSize: "clamp(6px,1.9vh,9px)", color: r.isPlayer ? "#4ade80" : "#fff", marginBottom: 1 }}>{r.name}</div>
              <div
                className="relative rounded-full"
                style={{ width: aw, height: aw, boxShadow: r.team >= 0 ? `0 0 0 2px ${TEAMS[r.team].color}` : undefined }}
              >
                <img
                  src={avatarSrc(r.skinId)}
                  alt=""
                  draggable={false}
                  className={`pixel h-full w-full rounded-[3px] ${r.alive ? "" : "opacity-40 grayscale"}`}
                  style={{ boxShadow: r.isPlayer ? "0 0 0 2px #22e07a, 0 0 10px #22e07a88" : "0 0 0 1.5px rgba(255,255,255,0.55)" }}
                />
                <span className="font-display text-outline absolute bottom-[-1px] left-[3px] leading-none text-white" style={{ fontSize: "clamp(10px,3vh,14px)" }}>{r.kills}</span>
                {i === 0 && r.kills > 0 && (
                  <span className="absolute -left-1.5 -top-2.5 text-[#ffd34d] drop-shadow">
                    <Icon name="crown" size={14} fill />
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* kill feed */}
      <div className="absolute right-[max(8px,env(safe-area-inset-right))] top-[max(52px,calc(env(safe-area-inset-top)+46px))] flex w-[34%] flex-col items-end gap-1">
        {feed.map((f) => (
          <div
            key={f.id}
            className="flex max-w-full items-center gap-1 rounded-md border-2 bg-black/65 px-1.5 py-0.5 text-[11px] font-extrabold"
            style={{ borderColor: f.mine ? "#22c55e" : f.died ? "#ef4444" : "rgba(255,255,255,0.25)", animation: "feedIn 0.25s ease both" }}
          >
            <span className="truncate" style={{ color: f.mine ? "#86efac" : "#fff" }}>{f.killer}</span>
            <span className={f.head ? "text-yellow-300" : "text-red-400"}>{f.head ? <Icon name="scope" size={12} /> : <Icon name="arrow" size={12} />}</span>
            <span className="truncate" style={{ color: f.died ? "#fca5a5" : "#fff" }}>{f.victim}</span>
          </div>
        ))}
        {save.settings.showFps && <div className="rounded bg-black/50 px-1.5 text-[10px] font-bold text-green-300">{hud.fps} FPS</div>}
        {hud.ping > 0 && (
          <div
            className="rounded bg-black/50 px-1.5 text-[10px] font-bold"
            style={{ color: hud.ping < 90 ? "#86efac" : hud.ping < 200 ? "#fde68a" : "#fca5a5" }}
          >
            {hud.ping} ms
          </div>
        )}
      </div>

      {/* magazine: rounds loaded / spares, with the reload ring */}
      <div className="absolute bottom-[calc(max(6px,env(safe-area-inset-bottom))+clamp(52px,15vh,74px))] left-1/2 flex -translate-x-1/2 items-end gap-1">
        <div
          className="font-display text-outline flex items-baseline gap-1 rounded-md border-2 bg-black/65 px-1.5 leading-none"
          style={{ borderColor: hud.mag === 0 ? "#ef4444" : hud.mag <= Math.max(1, Math.round(hud.magSize * 0.34)) ? "#f59e0b" : "#22c55e", height: "clamp(20px,5.6vh,28px)", fontSize: "clamp(11px,3.4vh,17px)" }}
        >
          <span style={{ color: hud.mag === 0 ? "#fca5a5" : "#eafff2" }}>{hud.mag}</span>
          <span className="text-white/45" style={{ fontSize: "0.7em" }}>/ {hud.magSize}</span>
          <span className="ms-1 text-[#ffe9a8]" style={{ fontSize: "0.66em" }}>▮ {hud.reserve}</span>
        </div>
        {hud.reload > 0 && (
          <div className="h-1.5 w-12 overflow-hidden rounded-full border border-black/70 bg-black/70">
            <div className="h-full bg-[#f59e0b]" style={{ width: `${Math.round(hud.reload * 100)}%` }} />
          </div>
        )}
      </div>

      {/* battle royale: the plane door, the freefall meter */}
      {hud.meta.drop !== "ground" && (
        <div className="absolute left-1/2 top-[26%] flex -translate-x-1/2 flex-col items-center gap-1">
          <div className="font-display text-outline rounded-lg border-2 border-[#fbbf24] bg-black/60 px-3 py-1 text-[clamp(12px,3.6vh,20px)] text-[#fde68a]">
            {hud.meta.drop === "plane" ? t("br.plane") : hud.meta.drop === "fall" ? t("br.freefall") : t("br.chute")} · {hud.meta.alt}m
          </div>
        </div>
      )}

      {/* health + xp */}
      <div className="absolute bottom-[max(6px,env(safe-area-inset-bottom))] left-1/2 flex w-[30%] min-w-[170px] max-w-[300px] -translate-x-1/2 flex-col gap-0.5">
        <div className="relative h-[clamp(9px,2.8vh,14px)] overflow-hidden rounded-full border-2 border-black/70 bg-black/60">
          <div className="h-full rounded-full transition-[width] duration-150" style={{ width: `${hud.health}%`, background: hud.health > 50 ? "linear-gradient(#6ee7a0,#16a34a)" : hud.health > 25 ? "linear-gradient(#fde68a,#f59e0b)" : "linear-gradient(#fca5a5,#dc2626)" }} />
          <span className="absolute inset-0 flex items-center justify-center text-[9px] font-black leading-none text-white text-outline">{Math.ceil(hud.health)}</span>
        </div>
        {hud.armor > 0 && (
          <div className="relative h-[clamp(6px,2vh,10px)] overflow-hidden rounded-full border-2 border-black/70 bg-black/60">
            <div className="h-full rounded-full transition-[width] duration-150" style={{ width: `${hud.armor}%`, background: "linear-gradient(#bae6fd,#0284c7)" }} />
            <span className="absolute inset-0 flex items-center justify-center gap-0.5 text-[8px] font-black leading-none text-white text-outline">
              <Icon name="shield" size={9} color="#e0f2fe" /> {Math.ceil(hud.armor)}
            </span>
          </div>
        )}
        <div className="flex items-end justify-between px-0.5 text-[9px] font-extrabold leading-none text-[#ffe9a0] text-outline">
          <span>{t("menu.level")} {lv.level}</span>
          <span>{lv.cur} / {lv.need} XP</span>
        </div>
        <div className="h-[5px] overflow-hidden rounded-full border border-black/60 bg-black/60">
          <div className="h-full bg-gradient-to-r from-[#38bdf8] to-[#22d3ee]" style={{ width: `${(lv.cur / lv.need) * 100}%` }} />
        </div>
      </div>

      {hud.protect && (
        <div className="font-display text-outline absolute left-1/2 top-[58%] flex -translate-x-1/2 items-center gap-1 rounded-full bg-sky-500/30 px-3 py-0.5 text-xs text-sky-100">
          <Icon name="shield" size={12} color="#e0f2fe" /> {t("game.spawnShield")}
        </div>
      )}
      {hud.health < 35 && hud.alive && <div className="absolute inset-0 animate-pulse" style={{ boxShadow: "inset 0 0 110px 20px rgba(255,0,0,0.45)" }} />}
    </div>
  );
}

const avatarCache = new Map<string, string>();
function avatarSrc(id: string) {
  let u = avatarCache.get(id);
  if (!u) {
    u = faceURL(getSkin(id));
    avatarCache.set(id, u);
  }
  return u;
}

/* ================================================================== */
/* overlays                                                            */
/* ================================================================== */
function ScopeOverlay({ scopeRef, hipRef }: { scopeRef: RefObject<HTMLDivElement | null>; hipRef: RefObject<HTMLDivElement | null> }) {
  const save = useSave();
  const lens = getLens(save.settings.lens);
  const D = "min(90vh, 90vw)";
  return (
    <>
      <div ref={scopeRef} className="pointer-events-none absolute inset-0 z-[7] overflow-hidden" style={{ opacity: 0, visibility: "hidden" }}>
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: D,
            height: D,
            background: `radial-gradient(circle at 50% 46%, ${lens.glass} 0%, ${lens.glass} 55%, transparent 78%)`,
            boxShadow: `0 0 0 100vmax ${lens.rim}, inset 0 0 60px 14px ${lens.rim}`,
          }}
        >
          {/* crosshair — tinted with the chosen lens */}
          <div className="absolute left-0 top-1/2 h-[2px] w-full -translate-y-1/2" style={{ background: lens.ink, opacity: 0.92 }} />
          <div className="absolute left-1/2 top-0 h-full w-[2px] -translate-x-1/2" style={{ background: lens.ink, opacity: 0.92 }} />
          <div className="absolute left-1/2 top-1/2 h-[26%] w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-full border" style={{ borderColor: lens.ink, opacity: 0.5 }} />
          {[-3, -2, -1, 1, 2, 3].map((k) => (
            <div key={"h" + k}>
              <div className="absolute top-1/2 h-[9px] w-[2px] -translate-y-1/2" style={{ left: `${50 + k * 4.2}%`, background: lens.ink }} />
              <div className="absolute left-1/2 h-[2px] w-[9px] -translate-x-1/2" style={{ top: `${50 + k * 4.2}%`, background: lens.ink }} />
            </div>
          ))}
          <div className="absolute left-1/2 top-1/2 h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rotate-45 border border-red-500 bg-red-500/70" />
          {/* thick posts */}
          <div className="absolute left-0 top-1/2 h-[5px] w-[24%] -translate-y-1/2" style={{ background: lens.ink }} />
          <div className="absolute right-0 top-1/2 h-[5px] w-[24%] -translate-y-1/2" style={{ background: lens.ink }} />
          <div className="absolute left-1/2 top-0 h-[24%] w-[5px] -translate-x-1/2" style={{ background: lens.ink }} />
          <div className="absolute bottom-0 left-1/2 h-[24%] w-[5px] -translate-x-1/2" style={{ background: lens.ink }} />
        </div>
      </div>
      <div ref={hipRef} className="pointer-events-none absolute left-1/2 top-1/2 z-[7] -translate-x-1/2 -translate-y-1/2">
        <div className="absolute left-1/2 top-1/2 h-[5px] w-[5px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.75)]" />
        {[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, y], i) => (
          <div key={i} className="absolute bg-white/90 shadow-[0_0_0_1px_rgba(0,0,0,0.6)]" style={{ width: x ? 7 : 2, height: y ? 7 : 2, left: x * 13 - (x ? 3.5 : 1), top: y * 13 - (y ? 3.5 : 1) }} />
        ))}
      </div>
    </>
  );
}

function DeathScreen({ info, onRespawn, score }: { info: DeathInfo; onRespawn: () => void; score: number }) {
  const t = useT();
  const tiles: [string, string | number, string][] = [
    [t("game.score"), score, "#fde68a"],
    [t("game.deaths"), info.deaths, "#fca5a5"],
    [t("game.streakLost"), info.lostStreak, "#fdba74"],
    [t("game.coinsEarned"), `$${info.earned}`, "#86efac"],
  ];
  return (
    <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-[1.6vh] anim-fade" style={{ background: "radial-gradient(ellipse at center, rgba(110,0,0,0.5) 0%, rgba(0,0,0,0.88) 75%)" }}>
      <div className="flex items-center gap-3 font-display text-[#ff3b3b]" style={{ fontSize: "clamp(38px,17vh,96px)", animation: "diedIn 0.7s ease both", textShadow: "0 0 34px #ff0000aa, 0 6px 0 #4a0000" }}>
        <IconSkull size={56} className="hidden sm:block" /> {t("game.died")}
      </div>
      <div className="flex items-center gap-2 rounded-full bg-black/55 px-3 py-1 text-sm font-bold text-white/85 anim-slide-up">
        <span className="text-white/60">{t("game.eliminatedBy")}</span>
        <Avatar skinId={info.killerSkin} size={26} />
        <span className="font-display text-base text-white">{info.killer}</span>
        {info.head && <span className="rounded bg-yellow-400/20 px-1.5 text-[11px] font-black text-yellow-300">{t("game.headshot")}</span>}
      </div>
      <div className="flex gap-2 anim-slide-up">
        {tiles.map(([l, v, c]) => (
          <div key={l} className="min-w-[74px] rounded-xl border border-white/15 bg-black/55 px-3 py-1 text-center">
            <div className="text-[9px] font-extrabold tracking-widest text-white/55">{l}</div>
            <div className="font-display leading-tight" style={{ color: c, fontSize: "clamp(18px,6vh,30px)" }}>{v}</div>
          </div>
        ))}
      </div>
      <Btn
        variant="red"
        onClick={onRespawn}
        className="animate-[pulseGlow_1.4s_ease-in-out_infinite] px-10"
        style={{ height: "clamp(52px,16vh,80px)", fontSize: "clamp(24px,8.5vh,42px)", minWidth: "min(360px, 70vw)" }}
      >
        {t("game.respawn")}
      </Btn>
    </div>
  );
}

function Results({ r, mapName, onReplay, onExit }: { r: MatchResult; mapName: string; onReplay: (() => void) | null; onExit: () => void }) {
  const creators = useCreatorSet();
  const t = useT();
  const fa = useLang() === "fa";
  const md = getMode(r.mode);
  const mdColor = md?.color ?? "#38bdf8";
  const title = r.won ? t("game.victory") : r.rank <= 3 ? t("game.wellPlayed") : t("game.over");
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center gap-4 px-4 anim-fade safe-pad" style={{ background: "radial-gradient(ellipse at center, rgba(15,30,80,0.92), rgba(0,0,0,0.96))" }}>
      <div className="flex w-[40%] max-w-[360px] flex-col items-center gap-[1.4vh] text-center">
        <div className="font-display" style={{ fontSize: "clamp(28px,11vh,56px)", color: r.won ? "#ffd34d" : "#fff", textShadow: r.won ? "0 0 30px #ffb800aa, 0 4px 0 #7a4a00" : "0 4px 0 #000" }}>{title}</div>
        <div className="flex flex-wrap items-center justify-center gap-x-1.5 text-sm font-bold text-white/70">
          {md && (
            <span className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-black" style={{ background: `${md.color}2e`, color: md.color }}>
              <Icon name={md.icon} size={12} /> {fa ? md.fa : md.name}
            </span>
          )}
          <span>{mapName} · {t("game.placed")} <span className="font-display text-lg text-[#ffd34d]">#{r.rank}</span></span>
        </div>
        {r.mode === "br" && (
          <div className="font-display rounded-lg border-2 border-[#38bdf8] bg-[#38bdf8]/15 px-3 py-0.5 text-lg text-[#bae6fd]">
            <span className="flex items-center gap-1">
              <Icon name="crown" size={16} fill color="#7dd3fc" /> {r.meta.alive > 0 ? `${r.meta.alive} ${t("mode.alive")}` : t("mode.lastOne")}
            </span>
          </div>
        )}
        {r.mode === "zombie" && (
          <div className="font-display flex items-center gap-1 rounded-lg border-2 border-[#84cc16] bg-[#84cc16]/15 px-3 py-0.5 text-lg text-[#d9f99d]">
            <Icon name="virus" size={16} color="#bef264" /> {t("mode.wave")} {r.meta.wave}
          </div>
        )}
        {r.mode === "point" && (
          <div className="flex items-center gap-2">
            <div className="font-display flex items-center gap-1 rounded-lg border-2 border-[#38bdf8] bg-[#38bdf8]/15 px-3 py-0.5 text-lg text-[#bae6fd]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#38bdf8]" /> {r.meta.mine}
            </div>
            <div className="font-display flex items-center gap-1 rounded-lg border-2 border-[#f87171] bg-[#f87171]/15 px-3 py-0.5 text-lg text-[#fecaca]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" /> {r.meta.theirs}
            </div>
          </div>
        )}
        {r.meta.obj !== "" && (
          <div className="font-display flex items-center gap-1.5 rounded-lg border-2 px-3 py-0.5 text-lg" style={{ borderColor: mdColor, background: `${mdColor}22`, color: "#fff" }}>
            <Icon name={md?.icon ?? "target"} size={16} color={mdColor} />
            {r.meta.obj}
          </div>
        )}
        {r.mode === "bounty" && (
          <div className="font-display rounded-lg border-2 border-[#facc15] bg-[#facc15]/15 px-3 py-0.5 text-lg text-[#fde68a]">
            <span className="flex items-center gap-1">
              <Icon name="star" size={16} fill color="#facc15" /> {r.meta.bountyKills} {t("mode.bounties")}
            </span>
          </div>
        )}
        {r.mode === "tdm" && (
          <div className="flex items-center gap-2">
            {TEAMS.map((tm) => (
              <div
                key={tm.id}
                className="font-display flex items-center gap-1 rounded-lg border-2 px-2 py-0.5 text-lg"
                style={{ borderColor: tm.color, background: tm.soft, color: tm.color }}
              >
                {tm.id === r.myTeam ? "YOU" : ""} {r.teamKills[tm.id]}
              </div>
            ))}
          </div>
        )}
        <div className="grid w-full grid-cols-3 gap-1.5">
          {[[t("menu.kills"), r.kills], [t("game.deaths"), r.deaths], [t("game.bestStreak"), r.bestStreak]].map(([l, v]) => (
            <div key={String(l)} className="rounded-lg bg-white/10 py-1">
              <div className="text-[8px] font-extrabold tracking-widest text-white/55">{l}</div>
              <div className="font-display text-xl leading-tight">{v}</div>
            </div>
          ))}
        </div>
        <div className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#22c55e]/50 bg-[#22c55e]/15 py-1.5 font-display text-lg">
          <span className="flex items-center gap-1 text-[#b7ffcf]"><Coin size={20} /> +{r.coins}</span>
          <span className="text-[#7dd3fc]">+{r.xp} XP</span>
        </div>
        <div className="flex w-full gap-2">
          {onReplay !== null && <Btn variant="green" className="flex-1 py-2 text-xl" onClick={onReplay}>{t("game.playAgain")}</Btn>}
          <Btn variant="dark" className="flex-1 py-2 text-xl" onClick={onExit}>{t("game.menu")}</Btn>
        </div>
      </div>
      <div className="scroll-y max-h-[86%] w-[48%] max-w-[420px] rounded-2xl border border-white/15 bg-black/45 p-1.5">
        {r.rows.map((p, i) => (
          <div key={p.id} className={`flex items-center gap-2 rounded-lg px-2 py-1 ${p.isPlayer ? "bg-[#22c55e]/25 ring-1 ring-[#22e07a]" : i % 2 ? "bg-white/5" : ""}`}>
            <span className="font-display flex w-6 items-center justify-center text-lg text-white/80">
              {i === 0 ? <Icon name="trophy" size={16} color="#ffd34d" /> : i + 1}
            </span>
            <Avatar skinId={p.skinId} size={30} />
            <span className="flex min-w-0 flex-1 items-center gap-1">
              <span className="truncate text-sm font-extrabold" style={{ color: p.team >= 0 ? teamOf(p.team).color : undefined }}>{p.name}</span>
              {creators.has((p.name || "").trim().toLowerCase()) && <CreatorBadge />}
            </span>
            <span className="font-display w-8 text-right text-lg text-[#ffd34d]">{p.kills}</span>
            <span className="w-8 text-right text-xs font-bold text-white/50">{p.deaths}D</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* live difficulty selector — works mid-match, also from the pause menu */
function DifficultyPicker({ engineRef, online = false }: { engineRef: EngineRef; online?: boolean }) {
  const t = useT();
  const save = useSave();
  const opts: { v: Difficulty; key: "setup.diff.easy" | "setup.diff.normal" | "setup.diff.hard"; color: string }[] = [
    { v: "easy", key: "setup.diff.easy", color: "#22c55e" },
    { v: "normal", key: "setup.diff.normal", color: "#f59e0b" },
    { v: "hard", key: "setup.diff.hard", color: "#ef4444" },
  ];
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-1.5">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-extrabold">{t("game.difficulty")}</span>
        <span className="text-[10px] font-bold text-white/45">{online ? t("diff.online") : t("game.difficultyHint")}</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {opts.map((o) => {
          const on = save.difficulty === o.v;
          return (
            <button
              key={o.v}
              type="button"
              disabled={online}
              onClick={() => {
                if (online) return;
                sfx.click();
                updateSave({ difficulty: o.v });
                engineRef.current?.setDifficulty(o.v);
              }}
              className={`btn-3d rounded-lg border-2 py-1 text-xs font-extrabold transition-all ${on ? "text-[#3a1d00]" : "border-white/15 bg-white/5 text-white/80"} ${online ? "opacity-50" : ""}`}
              style={{
                touchAction: "manipulation",
                borderColor: on ? o.color : undefined,
                background: on ? o.color : undefined,
                boxShadow: on ? `0 0 14px ${o.color}66` : undefined,
              }}
            >
              {t(o.key)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PauseMenu({ onResume, onQuit, engineRef, online }: { onResume: () => void; onQuit: () => void; engineRef: EngineRef; online?: boolean }) {
  const t = useT();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm anim-fade">
      <div className="anim-pop w-[min(460px,92vw)] rounded-2xl border-2 border-white/20 bg-[#12193a] p-3 shadow-2xl">
        <div className="mb-2 text-center font-display text-2xl">{t("game.paused")}</div>
        <div className="scroll-y max-h-[54vh] pr-1">
          <div className="flex flex-col gap-2">
            <DifficultyPicker engineRef={engineRef} online={online} />
            <SettingsPanel compact onVolume={() => {}} />
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Btn variant="green" className="flex-1 py-2 text-xl" onClick={onResume}>{t("game.resume")}</Btn>
          {confirm ? (
            <Btn variant="red" className="flex-1 py-2 text-xl" onClick={onQuit}>{t("game.quitQ")}</Btn>
          ) : (
            <Btn variant="dark" className="flex-1 py-2 text-xl" onClick={() => setConfirm(true)}>{t("game.quit")}</Btn>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================================================================== */
/* game screen                                                         */
/* ================================================================== */
export default function GameScreen({
  onExit,
  onReplay,
  net = null,
  match = null,
}: {
  onExit: () => void;
  onReplay: () => void;
  net?: NetSession | null;
  match?: MatchConfig | null;
}) {
  const t = useT();
  const save = useSave();
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const scopeRef = useRef<HTMLDivElement>(null);
  const hipRef = useRef<HTMLDivElement>(null);
  const ids = useRef({ hit: 0, dmg: 0, pop: 0, count: 0 });
  const deathTimer = useRef<number | undefined>(undefined);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [popups, setPopups] = useState<{ id: number; text: string; kind: string }[]>([]);
  const [hit, setHit] = useState<{ id: number; head: boolean; kill: boolean } | null>(null);
  const [dmg, setDmg] = useState<{ id: number; angle: number } | null>(null);
  const [count, setCount] = useState<{ id: number; text: string } | null>(null);
  const [death, setDeath] = useState<DeathInfo | null>(null);
  const [showDeath, setShowDeath] = useState(false);
  /** two rifles carried into the match; the HUD flicks between them */
  const [gun, setGun] = useState(() => {
    const s = getSave();
    return getSkin(s.skin).gun ?? s.weapon;
  });
  const otherGun = (() => {
    const s = getSave();
    const first = getSkin(s.skin).gun ?? s.weapon;
    const owned = [s.secondary, ...s.weapons, "sidearm", "awm"].filter((x) => x && x !== first);
    return owned[0] ?? first;
  })();
  const [result, setResult] = useState<MatchResult | null>(null);
  const [paused, setPaused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  // "random" is resolved once per match so the arena never changes mid-game
  const mapIdRef = useRef(pickMapId(match?.map ?? save.map));
  const map = getMap(mapIdRef.current);

  // networking: route packets into the live engine
  useEffect(() => {
    if (!net) return;
    net.onGame = (from, msg) => engineRef.current?.netIncoming(from, msg);
    net.onPeerGone = (id) => {
      engineRef.current?.removeRemote(id);
      setNotice(t("net.opponentLeft"));
      window.setTimeout(() => setNotice(null), 4200);
    };
    // the relay may blink mid-round; the net layer repairs it, we just say so
    const watch = window.setInterval(() => setReconnecting(!!net.reconnecting), 600);
    return () => {
      window.clearInterval(watch);
      if (net) {
        net.onGame = null;
        net.onPeerGone = null;
      }
    };
  }, [net, t]);

  useEffect(() => {
    let engine: Engine | null = null;
    let cancelled = false;
    const cb: EngineCallbacks = {
      onHud: setHud,
      onFeed: (f) => {
        setFeed((l) => [...l.slice(-3), f]);
        window.setTimeout(() => setFeed((l) => l.filter((x) => x.id !== f.id)), 5500);
      },
      onDeath: (d) => {
        setDeath(d);
        window.clearTimeout(deathTimer.current);
        deathTimer.current = window.setTimeout(() => setShowDeath(true), 1000);
      },
      onEnd: (r) => {
        setShowDeath(false);
        setResult(r);
      },
      onPopup: (text, kind) => {
        const id = ++ids.current.pop;
        setPopups((p) => [...p.slice(-2), { id, text, kind }]);
        window.setTimeout(() => setPopups((p) => p.filter((x) => x.id !== id)), 1400);
      },
      onHitMarker: (head, kill) => setHit({ id: ++ids.current.hit, head, kill }),
      onDamage: (angle) => setDmg({ id: ++ids.current.dmg, angle }),
      onCountdown: (text) => {
        const id = ++ids.current.count;
        setCount({ id, text });
        window.setTimeout(() => setCount((c) => (c && c.id === id && text !== "TIME UP!" ? null : c)), 1000);
      },
      onRespawn: () => {
        window.clearTimeout(deathTimer.current);
        setShowDeath(false);
        setDeath(null);
      },
    };
    const t = window.setTimeout(() => {
      if (cancelled || !hostRef.current) return;
      try {
        const s = getSave();
        const cos = getSkin(s.skin);
        // guest characters always carry their signature weapon
        const ownGun = cos.gun ?? s.weapon;
        engine = new Engine({
          container: hostRef.current,
          map: getMap(mapIdRef.current),
          duration: match?.duration ?? s.duration,
          skin: getSkin(s.skin),
          cos: s.cos,
          name: s.name,
          difficulty: s.difficulty,
          botCount: s.botCount,
          settings: s.settings,
          weapon: ownGun,
          finish: s.finishes?.[ownGun],
          weaponLevel: s.weaponLevels?.[ownGun] ?? 1,
          attachments: attachmentsOf(s.attachments, ownGun),
          thirdPerson: s.thirdPerson === true,
          mode: match?.mode ?? s.mode,
          team: match ? Math.max(0, match.players.findIndex((p) => p.id === net?.selfId)) % 2 : 0,
          cb,
          net: net
            ? {
                selfId: net.selfId,
                others: net.others,
                send: (msg) => net.sendGame(msg),
                ping: () => {
                  let worst = 0;
                  net.pings.forEach((ms) => (worst = Math.max(worst, ms)));
                  return worst || net.ping;
                },
              }
            : undefined,
        });
        engine.setOverlayEls(scopeRef.current, hipRef.current);
        (window as unknown as { __bs?: Engine }).__bs = engine; // debug handle
        engineRef.current = engine;
        setLoading(false);
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : String(e));
        setLoading(false);
      }
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
      window.clearTimeout(deathTimer.current);
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // the arena is always landscape (the whole app is rotated by <Stage/> when needed),
  // so the engine only pauses for the pause menu
  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused, loading]);

  // keep engine settings in sync with live edits (pause menu)
  useEffect(() => {
    const e = engineRef.current;
    if (e) e.cfg.settings = save.settings;
  }, [save.settings]);


  const scale = save.settings.controlScale;
  const playing = !!hud && hud.phase !== "ended" && !result;
  useEffect(() => {
    if (!playing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "KeyQ" && e.code !== "Digit2") return;
      e.preventDefault();
      const s = getSave();
      const first = getSkin(s.skin).gun ?? s.weapon;
      const other = [s.secondary, ...s.weapons].find((x) => x && x !== gun) ?? "sidearm";
      const next = gun === first ? other : first;
      engineRef.current?.setWeapon(next);
      setGun(next);
      updateSave({ secondary: gun });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, gun]);


  return (
    <div className="absolute inset-0 overflow-hidden bg-black" onContextMenu={(e) => e.preventDefault()}>
      <div ref={hostRef} className="absolute inset-0" />
      <ScopeOverlay scopeRef={scopeRef} hipRef={hipRef} />

      {hud && <Hud hud={hud} feed={feed} />}

      {/* two-rifle loadout: tap to flick, or press Q */}
      {playing && (
        <div className="pointer-events-auto absolute left-[max(6px,env(safe-area-inset-left))] top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1">
          {[
            { id: gun, active: true },
            { id: otherGun, active: false },
          ].map((slot, i) => {
            const def = getWeapon(slot.id);
            return (
              <button
                key={`${slot.id}-${i}`}
                type="button"
                onClick={() => {
                  if (slot.active) return;
                  engineRef.current?.setWeapon(slot.id);
                  setGun(slot.id);
                  updateSave({ secondary: gun });
                }}
                className="grid h-[clamp(30px,9vh,44px)] w-[clamp(34px,10.5vh,54px)] place-items-center rounded-lg border-2"
                style={{
                  touchAction: "manipulation",
                  borderColor: slot.active ? def.accent : "rgba(255,255,255,.22)",
                  background: slot.active ? `${def.accent}2e` : "rgba(0,0,0,.5)",
                  boxShadow: slot.active ? `0 0 12px ${def.accent}66` : "none",
                  opacity: slot.active ? 1 : 0.72,
                }}
                aria-label={def.name}
              >
                <WeaponArt id={def.id} className="h-[70%] w-[86%]" />
              </button>
            );
          })}
        </div>
      )}

      {/* effects */}
      {hit && (
        <div key={hit.id} className="pointer-events-none absolute left-1/2 top-1/2 z-[9]" style={{ animation: "hitMarker 0.35s ease-out forwards" }}>
          <svg width="46" height="46" viewBox="0 0 46 46" style={{ transform: "translate(-50%,-50%)", position: "absolute" }}>
            <path d="M10 10l9 9M36 10l-9 9M10 36l9-9M36 36l-9-9" stroke={hit.kill ? "#ff3b3b" : hit.head ? "#ffd34d" : "#fff"} strokeWidth={hit.kill ? 5 : 4} strokeLinecap="round" />
          </svg>
        </div>
      )}
      {dmg && (
        <div key={dmg.id} className="pointer-events-none absolute inset-0 z-[9]">
          <div className="absolute inset-0" style={{ boxShadow: "inset 0 0 90px 10px rgba(255,0,0,0.5)", animation: "dmgFlash 0.6s ease-out forwards" }} />
          <div className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${dmg.angle}rad)`, animation: "dmgArrow 1.1s ease-out forwards" }}>
            <div className="absolute h-[26px] w-[110px] rounded-full bg-gradient-to-b from-red-500 to-transparent" style={{ transform: "translate(-50%, calc(-1 * min(26vh, 30vw)))", filter: "blur(1px)" }} />
          </div>
        </div>
      )}
      <div className="pointer-events-none absolute left-1/2 top-[26%] z-[9] flex -translate-x-1/2 flex-col items-center gap-0.5">
        {popups.map((p) => (
          <div
            key={p.id}
            className="font-display text-outline absolute whitespace-nowrap"
            style={{
              left: 0, top: 0, fontSize: p.kind === "coin" ? "clamp(18px,6vh,28px)" : "clamp(20px,7vh,34px)",
              color: p.kind === "coin" ? "#ffd34d" : p.kind === "head" ? "#ff5a5a" : p.kind === "armor" ? "#7dd3fc" : "#ff9a3a",
              marginTop: p.kind === "coin" ? 0 : p.kind === "head" ? -34 : -68,
              animation: "popup 1.3s ease-out forwards",
            }}
          >
            {p.text}
          </div>
        ))}
      </div>
      {count && (
        <div className="pointer-events-none absolute inset-0 z-[9] flex flex-col items-center justify-center">
          {count.text === "3" && <div className="font-display text-outline mb-1 text-lg text-white/80">{t("game.getReady")}</div>}
          {count.text === "FIGHT!" && null}
          <div
            key={count.id}
            className="font-display"
            style={{
              fontSize: count.text.length > 2 ? "clamp(44px,20vh,110px)" : "clamp(70px,32vh,170px)",
              color: count.text === "FIGHT!" ? "#ffb12e" : count.text === "TIME UP!" ? "#ff4d4d" : "#fff",
              textShadow: "0 6px 0 rgba(0,0,0,0.55), 0 0 40px rgba(255,255,255,0.35)",
              animation: count.text === "TIME UP!" ? "popIn 0.5s ease both" : "countPop 1s ease-out forwards",
              lineHeight: 1,
            }}
          >
            {count.text === "FIGHT!" ? t("game.fight") : count.text === "TIME UP!" ? t("game.timeUp") : count.text}
          </div>
        </div>
      )}

      {/* controls */}
      {playing && !showDeath && (
        <>
          <Joystick engineRef={engineRef} scale={scale} />
          <LookZone engineRef={engineRef} />
          <ActionButtons engineRef={engineRef} cooldown={hud?.cooldown ?? 0} grenades={hud?.grenades ?? 0} />
          {/* reload */}
          <button
            type="button"
            onClick={() => { sfx.click(); engineRef.current?.reload(); }}
            className="btn-3d absolute z-30 flex flex-col items-center justify-center rounded-full border-2 bg-black/60 text-white"
            style={{
              right: "max(8px, env(safe-area-inset-right))",
              top: "46%",
              width: "clamp(40px,12vh,56px)",
              height: "clamp(40px,12vh,56px)",
              borderColor: hud && hud.reload > 0 ? "#f59e0b" : "rgba(255,255,255,.3)",
              boxShadow: hud && hud.mag === 0 ? "0 0 14px rgba(239,68,68,.7)" : "none",
              touchAction: "manipulation",
            }}
            aria-label="reload"
          >
            <span className="font-display text-outline leading-none" style={{ fontSize: "clamp(12px,3.4vh,18px)" }}>{hud?.mag ?? 0}</span>
            <span className="mt-0.5 text-[8px] font-black tracking-wider text-white/60">R</span>
            {hud && hud.reload > 0 && (
              <span className="pointer-events-none absolute inset-0 rounded-full" style={{ background: `conic-gradient(#f59e0b ${hud.reload * 360}deg, transparent 0)` , opacity: 0.28 }} />
            )}
          </button>
          {/* first person / third person */}
          <button
            type="button"
            onClick={() => {
              sfx.click();
              const e = engineRef.current;
              if (!e) return;
              e.toggleThirdPerson();
              updateSave({ thirdPerson: e.thirdPerson });
            }}
            className="btn-3d absolute z-30 flex items-center justify-center rounded-full border-2 border-white/25 bg-black/55 text-white"
            style={{ left: "calc(max(8px, env(safe-area-inset-left)) + clamp(40px,11vh,52px))", top: "max(6px,env(safe-area-inset-top))", width: "clamp(34px,10vh,46px)", height: "clamp(34px,10vh,46px)", touchAction: "manipulation" }}
            aria-label="camera"
          >
            <Icon name={hud?.thirdPerson ? "camera" : "eye"} size={18} color={hud?.thirdPerson ? "#7dd3fc" : "#fff"} />
            <span className="absolute -bottom-1 rounded bg-black/70 px-1 text-[8px] font-black tracking-wider text-white/70">{(hud?.thirdPerson ? "TPS" : "FPS")}</span>
          </button>
          {/* battle royale jump */}
          {hud?.meta.drop === "plane" && (
            <button
              type="button"
              onClick={() => { sfx.click(); engineRef.current?.jumpFromPlane(); }}
              className="font-display absolute left-1/2 top-[62%] z-30 -translate-x-1/2 animate-pulse rounded-xl border-[3px] border-[#fbbf24] bg-[#b45309]/85 px-6 py-2 text-[clamp(18px,5vh,30px)] tracking-wider text-white"
              style={{ touchAction: "manipulation", boxShadow: "0 6px 0 #6b3410, 0 0 26px rgba(251,191,36,.5)" }}
            >
              {t("br.jump")}
            </button>
          )}
        </>
      )}
      {!result && (
        <button
          type="button"
          onClick={() => { sfx.click(); setPaused(true); }}
          className="btn-3d absolute left-[max(8px,env(safe-area-inset-left))] top-[max(6px,env(safe-area-inset-top))] z-30 flex items-center justify-center rounded-full border-2 border-white/25 bg-black/55 text-white"
          style={{ width: "clamp(34px,10vh,46px)", height: "clamp(34px,10vh,46px)", touchAction: "manipulation" }}
        >
          <IconPause size={20} />
        </button>
      )}

      {showDeath && death && !result && (
        <DeathScreen info={death} score={hud?.kills ?? death.kills} onRespawn={() => engineRef.current?.respawn()} />
      )}
      {net && !result && (
        <div className="pointer-events-none absolute right-[max(8px,env(safe-area-inset-right))] top-[max(6px,env(safe-area-inset-top))] z-30 rounded-full border border-sky-400/50 bg-black/60 px-2 py-0.5 text-[10px] font-black tracking-widest text-sky-200">
          {t("net.inGame")} · {net.players.length}/4
        </div>
      )}
      {reconnecting && !result && (
        <div className="pointer-events-none absolute left-1/2 top-[10%] z-30 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-amber-300/60 bg-black/75 px-3 py-1.5 text-sm font-extrabold text-amber-200">
          <Icon name="reload" size={14} /> {t("net.reconnecting")}
        </div>
      )}
      {notice && (
        <div className="pointer-events-none absolute left-1/2 top-[16%] z-30 -translate-x-1/2 rounded-xl border border-red-400/60 bg-black/75 px-3 py-1.5 text-sm font-extrabold text-red-200 anim-fade">
          {notice}
        </div>
      )}
      {result && <Results r={result} mapName={map.name} onReplay={net ? null : onReplay} onExit={onExit} />}
      {paused && !result && (
        <PauseMenu onResume={() => setPaused(false)} onQuit={onExit} engineRef={engineRef} online={!!net} />
      )}

      {(loading || error) && (
        <div className="absolute inset-0 z-[70] flex flex-col items-center justify-center gap-3" style={{ background: `linear-gradient(160deg, ${map.sky[0]}, #070b16)` }}>
          {error ? (
            <>
              <div className="font-display text-2xl text-red-300">{t("game.engineError")}</div>
              <div className="max-w-[80%] text-center text-xs text-white/60">{error}</div>
              <Btn variant="dark" className="px-6 py-2" onClick={onExit}>BACK</Btn>
            </>
          ) : (
            <>
              <Icon name={map.icon} size={54} color={map.accent} />
              <div className="font-display text-3xl" style={{ color: map.accent }}>{map.name}</div>
              <div className="h-1.5 w-52 overflow-hidden rounded-full bg-white/15">
                <div className="h-full w-1/3 rounded-full bg-white" style={{ animation: "shine 1s linear infinite" }} />
              </div>
              <div className="text-xs font-bold tracking-widest text-white/60">{t("game.building")}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
