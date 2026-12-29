import { peekPendingMatch } from "./RoomsScreen";
import {BOARD_MODES,isRoyale,isLastStand} from "./modes";
import {submitRun} from "./cloud";
import {isMelee} from "./weapons";
import {FieldHUD} from "./StormHUD";
import { memo, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type RefObject } from "react";
import { Engine, type DeathInfo, type EngineCallbacks, type FeedEntry, type HudState, type MatchResult } from "./engine";
import { Icon } from "./icons";
import { Results,Tactical,Insertion } from "./MatchViews";
import { getMap, pickMapId } from "./maps";
import { getSkin } from "./skins";
import { CONTROL_BASE, controlHidden, controlLayout, getSave, updateSave, useSave, type ControlId, type Difficulty } from "./storage";
import { sfx } from "./audio";
import { Avatar, Btn, IconPause, IconSkull, IconUp } from "./common";
import { SettingsPanel } from "./MenuScreens";
import { useLang, useT } from "./i18n";
import { ChevronLeft, ChevronRight, Eye, Bomb, Plus, ArrowUp, ArrowDown } from "lucide-react";
import { getMode } from "./modes";
import { getWeapon } from "./weapons";
import { attachmentsOf } from "./attachments";
import WeaponArt from "./WeaponArt";

import { stageRect, toStage, toStageDelta } from "./stage";
import { getLens } from "./lens";
import { InputManager, type InputPhase, type InputStatus } from "./input";
import { runCommand } from "./commands";
import type { InputAction } from "./storage";
import { TEAMS } from "./teams";
import hsArt from "./assets/hs.webp";

type EngineRef = RefObject<Engine | null>;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ================================================================== */
/* touch controls                                                      */
/* ================================================================== */
function Joystick({ engineRef, scale, opacity = 1 }: { engineRef: EngineRef; scale: number; opacity?: number }) {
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
        className="nf-stick pointer-events-none absolute rounded-full border-[3px] border-white/35 bg-white/10 backdrop-blur-[1px]"
        style={{
          width: R * 2,
          height: R * 2,
          ...(pos ? { left: pos.x - R, top: pos.y - R } : { left: `max(24px, env(safe-area-inset-left))`, bottom: 22 }),
          opacity: (pos ? 1 : 0.7) * opacity,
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
  blade, disguised, engineRef,
  cooldown,
  grenades,
  mode,
}: {
  engineRef: EngineRef;
  blade: boolean;
  disguised: boolean;
  cooldown: number;
  grenades: number;
  mode: string;
}) {
  const save = useSave();
  const s = save.settings;
  const tt = useT();
  // free-form layout: every button has its own centre (fraction of the screen)
  // and its own size, both set by the player in the layout editor
  const L = controlLayout(s);
  const size = (id: ControlId) => CONTROL_BASE[id] * L[id].size * (s.controlScale || 1);
  const alpha = s.hudOpacity ?? 1;
  const box = (id: ControlId, on = false): React.CSSProperties => ({
    left: `${L[id].x * 100}%`,
    top: `${L[id].y * 100}%`,
    width: size(id),
    height: size(id),
    opacity: alpha,
    touchAction: "none",
    transform: `translate(-50%, -50%) scale(${on ? 0.93 : 1})`,
    transition: "transform 0.08s",
  });
  /* the vehicle pad must appear the instant the wheels are under you, not on
     the next unrelated re-render: the engine is polled here (100 ms, memo-safe)
     because this component's props ignore the field state */
  const [riding, setRiding] = useState(false);
  useEffect(() => {
    const tick = () => {
      const now = !!engineRef.current?.field.ride;
      setRiding((prev) => (prev === now ? prev : now));
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [engineRef]);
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
        className="nf-action nf-trigger pointer-events-auto absolute z-20 select-none"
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
        <div className="font-display text-outline pointer-events-none absolute inset-0 flex items-center justify-center text-white" style={{ fontSize: fireSize * 0.21 }}>{blade?(save.lang==="fa"?"ضربه":"Slash"):tt("game.fire")}</div>
      </div>
      {/* SCOPE */}
      <div
        hidden={blade||disguised||riding} {...aimProps}
        className="nf-action pointer-events-auto absolute z-20 select-none"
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
      <div className="nf-action pointer-events-auto absolute z-20 select-none"
        hidden={["gungame","melee","oneshot"].includes(mode)||(mode==="infection"&&engineRef.current?.player.team===1)} style={{ ...box("nade"), opacity: grenades > 0 ? 1 : 0.45 }}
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
        hidden={riding}
        className="nf-action pointer-events-auto absolute z-20 select-none"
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
        hidden={riding}
        className="nf-action pointer-events-auto absolute z-20 select-none"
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
      {/* GEAR — lean, inspect, grenade type and the heal kit. These are ordinary
          controls now: the layout editor can move, resize or hide each one. */}
      {(["leanL", "leanR", "inspect", "nadeType", "heal"] as const).map((id) => {
        const on =
          id === "leanL" ? engineRef.current?.field.lean === -1
          : id === "leanR" ? engineRef.current?.field.lean === 1
          : id === "inspect" ? (engineRef.current?.field.inspect ?? 0) > 0
          : id === "nadeType" ? (engineRef.current?.field.grenade ?? 0) > 0
          : true;
        const label = tt(`gear.${id}` as "gear.leanL" | "gear.leanR" | "gear.inspect" | "gear.nadeType" | "gear.heal");
        return (
          <div
            key={id}
            hidden={controlHidden(s, id) || !!engineRef.current?.field.ride}
            className="nf-action pointer-events-auto absolute z-20 select-none"
            style={box(id, on)}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              sfx.resume();
              const action = id === "leanL" ? "left" : id === "leanR" ? "right" : id === "inspect" ? "inspect" : id === "nadeType" ? "nade" : "heal";
              engineRef.current?.field.action(action);
            }}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className={`absolute inset-0 rounded-full border-[3px] ${on ? "border-[#5eead4] bg-[#0f766e]/55" : "border-white/40 bg-black/45"}`} />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white/90">
              {id === "leanL" ? <ChevronLeft size={size(id) * 0.5} strokeWidth={2.4} />
                : id === "leanR" ? <ChevronRight size={size(id) * 0.5} strokeWidth={2.4} />
                : id === "inspect" ? <Eye size={size(id) * 0.44} strokeWidth={2.2} />
                : id === "nadeType" ? <Bomb size={size(id) * 0.44} strokeWidth={2.1} />
                : <Plus size={size(id) * 0.5} strokeWidth={2.8} />}
            </div>
            <div className="font-display text-outline pointer-events-none absolute inset-x-0 -bottom-3.5 text-center text-[9px] text-white/85">{label}</div>
          </div>
        );
      })}
      {/* DRIVE PAD — gas, brake and lock-to-lock steering. It only exists while
          a vehicle is under the player, and each key can be moved, resized or
          hidden from the layout editor like any other control. */}
      {riding && (["steerL", "steerR", "gas", "brake"] as const).map((id) => {
        const key = id === "steerL" ? "left" : id === "steerR" ? "right" : id === "gas" ? "gas" : "brake";
        const label = tt(`gear.${id}` as "gear.gas" | "gear.brake" | "gear.steerL" | "gear.steerR");
        const set = (v: boolean) => {
          const eng = engineRef.current;
          if (!eng) return;
          (eng.drivePad as Record<string, boolean>)[key] = v;
        };
        return (
          <div
            key={id}
            hidden={controlHidden(s, id)}
            className="nf-action pointer-events-auto absolute z-20 select-none"
            style={box(id)}
            onPointerDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              sfx.resume();
              set(true);
            }}
            onPointerUp={() => set(false)}
            onPointerCancel={() => set(false)}
            onLostPointerCapture={() => set(false)}
            onContextMenu={(e) => e.preventDefault()}
          >
            <div className={`absolute inset-0 border-[3px] ${id === "gas" ? "border-[#ffd272]/80 bg-[#7c4a06]/60" : id === "brake" ? "border-[#ff8f76]/70 bg-[#5e1c12]/55" : "border-white/45 bg-black/45"}`} />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white/90">
              {id === "steerL" ? <ChevronLeft size={size(id) * 0.56} strokeWidth={2.6} />
                : id === "steerR" ? <ChevronRight size={size(id) * 0.56} strokeWidth={2.6} />
                : id === "gas" ? <ArrowUp size={size(id) * 0.52} strokeWidth={2.8} />
                : <ArrowDown size={size(id) * 0.5} strokeWidth={2.8} />}
            </div>
            <div className="font-display text-outline pointer-events-none absolute inset-x-0 -bottom-3.5 text-center text-[9px] text-white/85">{label}</div>
          </div>
        );
      })}
      {/* DANCE — signature emote for the selected character */}
      <div
        hidden={riding}
        className="nf-action pointer-events-auto absolute z-20 select-none"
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

/** small live badge for a nearby / online match: peers, and how stale the wire is */
function PeerChip({ engineRef }: { engineRef: EngineRef }) {
  const fa = useLang() === "fa";
  const [st, setSt] = useState({ peers: 0, seen: 0 });
  useEffect(() => {
    const id = window.setInterval(() => {
      const s = engineRef.current?.netStatus?.();
      if (s) setSt((p) => (p.peers === s.peers && p.seen === s.seen ? p : s));
    }, 700);
    return () => window.clearInterval(id);
  }, [engineRef]);
  const lost = st.peers === 0 || st.seen > 6;
  return (
    <div className={`nf-peer${lost ? " is-lost" : ""}`} dir={fa ? "rtl" : "ltr"} role="status">
      <i />
      <bdi>
        {st.peers === 0
          ? fa ? "بازیکن آنلاین نداری" : "no other player"
          : lost
            ? fa ? `اتصال بازیکن قطع شده (${st.seen}s)` : `peer link lost (${st.seen}s)`
            : fa ? `${st.peers} بازیکن وصل` : `${st.peers} player linked`}
      </bdi>
    </div>
  );
}

function Hud({ hud, feed,engine }: { engine?:Engine;hud: HudState; feed: FeedEntry[] }) {
  const t = useT();
  const mdColor = getMode(hud.mode)?.color ?? "#38bdf8";
  const save = useSave();

  return (
    <div className="nf-hud pointer-events-none absolute inset-0 z-[8]">
      <Tactical hud={hud} engine={engine}/>
      <div className="nf-objective">
        {(hud.mode === "zombie" || hud.mode === "build") && (
          <Chip border="#84cc16" className="text-[#d9f99d]"><Icon name="virus" size={14} color="#bef264" /> {t("mode.wave")} {hud.meta.wave}</Chip>
        )}
        {hud.mode === "point" && (
          <div className="flex items-center gap-1">
            <Chip border="#38bdf8" className="text-[#bae6fd]"><span className="h-2.5 w-2.5 rounded-full bg-[#38bdf8]" /> {hud.meta.mine}</Chip>
            <Chip border="#f87171" className="text-[#fecaca]"><span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" /> {hud.meta.theirs}</Chip>
          </div>
        )}
        {hud.mode!=="range"&&hud.meta.obj !== "" && (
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
      </div>
      {/* kill feed */}
      <div className="nf-feed" dir="ltr">
        {feed.slice(-3).map((f) => (
          <div
            key={f.id}
            className="hud-feed flex max-w-full items-center gap-1 rounded-md border-2 bg-black/65 px-1.5 py-0.5 text-[11px] font-extrabold"
            style={{ borderColor: f.mine ? "#22c55e" : f.died ? "#ef4444" : "rgba(255,255,255,0.25)", boxShadow: f.mine ? "0 0 14px rgba(34,197,94,.35)" : f.died ? "0 0 14px rgba(239,68,68,.35)" : "none" }}
          >
            <span className="truncate" style={{ color: f.mine ? "#86efac" : "#fff" }}>{f.killer}</span>
            <span className={f.head ? "text-yellow-300" : "text-red-400"}>{f.head ? <Icon name="scope" size={12} /> : <Icon name="arrow" size={12} />}</span>
            <span className="truncate" style={{ color: f.died ? "#fca5a5" : "#fff" }}>{f.victim}</span>
          </div>
        ))}
        {save.settings.showFps && <div className="rounded bg-black/50 px-1.5 text-[10px] font-bold text-green-300">{hud.fps} FPS</div>}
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

function DeathScreen({ info, onRespawn, score, oneLife = false }: { info: DeathInfo; onRespawn: () => void; score: number; oneLife?: boolean }) {
  const t = useT();
  const tiles: [string, string | number, string][] = [
    [t("game.score"), score, "#fde68a"],
    [t("game.deaths"), info.deaths, "#fca5a5"],
    [t("game.streakLost"), info.lostStreak, "#fdba74"],
    [t("game.coinsEarned"), `$${info.earned}`, "#86efac"],
  ];
  return (
    <div className="nf-death absolute inset-0 z-40 flex flex-col items-center justify-center gap-[1.6vh] anim-fade" style={{ background: "radial-gradient(ellipse at center, rgba(110,0,0,0.5) 0%, rgba(0,0,0,0.88) 75%)" }}>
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
      {oneLife ? (
        <div className="flex flex-col items-center gap-1 anim-slide-up">
          <div className="rounded-full bg-black/60 px-4 py-1 text-[13px] font-black text-amber-200">{t("game.matchOver")}</div>
          <div className="text-[11px] font-bold text-white/45">{t("game.calculating")}</div>
        </div>
      ) : (
        <Btn
          variant="red"
          onClick={onRespawn}
          className="animate-[pulseGlow_1.4s_ease-in-out_infinite] px-10"
          style={{ height: "clamp(52px,16vh,80px)", fontSize: "clamp(24px,8.5vh,42px)", minWidth: "min(360px, 70vw)" }}
        >
          {t("game.respawn")}
        </Btn>
      )}
    </div>
  );
}

function DifficultyPicker({ engineRef }: { engineRef: EngineRef; }) {
  const t = useT();
  const save = useSave();
  const opts: { v: Difficulty; key: "setup.diff.nightmare" | "setup.diff.easy" | "setup.diff.normal" | "setup.diff.hard"; color: string }[] = [
    { v: "easy", key: "setup.diff.easy", color: "#22c55e" },
    { v: "normal", key: "setup.diff.normal", color: "#f59e0b" },
    { v: "nightmare", key:"setup.diff.nightmare",color:"#c17aff"},
    { v: "hard", key: "setup.diff.hard", color: "#ef4444" },
  ];
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 px-2 py-1.5">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-extrabold">{t("game.difficulty")}</span>
        <span className="text-[10px] font-bold text-white/45">{t("game.difficultyHint")}</span>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {opts.map((o) => {
          const on = save.difficulty === o.v;
          return (
            <button
              key={o.v}
              type="button"
              
              onClick={() => {
                
                sfx.click();
                updateSave({ difficulty: o.v });
                engineRef.current?.setDifficulty(o.v);
              }}
              className={`btn-3d rounded-lg border-2 py-1 text-xs font-extrabold transition-all ${on ? "text-[#3a1d00]" : "border-white/15 bg-white/5 text-white/80"}`}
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

function PauseMenu({ onResume, onQuit, engineRef }: { onResume: () => void; onQuit: () => void; engineRef: EngineRef; }) {
  const t = useT();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="nf-pause absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm anim-fade">
      <div className="anim-pop w-[min(460px,92vw)] rounded-2xl border-2 border-white/20 bg-[#12193a] p-3 shadow-2xl">
        <div className="mb-2 text-center font-display text-2xl">{t("game.paused")}</div>
        <div className="scroll-y max-h-[54vh] pr-1">
          <div className="flex flex-col gap-2">
            <DifficultyPicker engineRef={engineRef} />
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

}: {
  onExit: () => void;
  onReplay: () => void;

}) {
  const t = useT();
  const save = useSave();
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const scopeRef = useRef<HTMLDivElement>(null);
  const hipRef = useRef<HTMLDivElement>(null);
  const ids = useRef({ hit: 0, dmg: 0, pop: 0, count: 0, hs: 0 });
  const deathTimer = useRef<number | undefined>(undefined);
  const timers = useRef(new Set<number>());
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
    return id;
  };

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [feed, setFeed] = useState<FeedEntry[]>([]);
  const [popups, setPopups] = useState<{ id: number; text: string; kind: string }[]>([]);
  const [hit, setHit] = useState<{ id: number; head: boolean; kill: boolean } | null>(null);
  /* the tiny skull that flashes up when a shot lands on a head */
  const [hs, setHs] = useState<number | null>(null);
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
    const owned = [s.secondary, first, "knife", ...s.weapons].filter((x, i, a) => x && x !== gun && a.indexOf(x) === i);
    return gun === first ? (owned[0] ?? "knife") : first;
  })();
  const [result, setResult] = useState<MatchResult | null>(null);
  const [paused, setPaused] = useState(false);
  // "random" is resolved once per match so the arena never changes mid-game
  // peek (not take): StrictMode and any re-render must find the same room again
  const netMatch = useRef(peekPendingMatch());
  const activeMode = (netMatch.current?.mode ?? save.mode) as typeof save.mode;
  const mapIdRef = useRef(netMatch.current?.map ?? (isRoyale(activeMode) ? "island" : pickMapId(save.map)));
  const map = getMap(mapIdRef.current);

  useEffect(() => {
    let engine: Engine | null = null;
    let cancelled = false;
    const cb: EngineCallbacks = {
      onHud: setHud,
      onFeed: (f) => {
        setFeed((l) => [...l.slice(-3), f]);
        later(() => setFeed((l) => l.filter((x) => x.id !== f.id)), 5500);
      },
      onDeath: (d) => {
        setDeath(d);
        window.clearTimeout(deathTimer.current);
        const oneLife = isLastStand(engine?.mode ?? activeMode);
        deathTimer.current = window.setTimeout(() => setShowDeath(true), oneLife ? 520 : 2070);
      },
      onEnd: (r) => {
        window.clearTimeout(deathTimer.current);
        setShowDeath(false);
        setResult(r);
        if ((BOARD_MODES as readonly string[]).includes(r.mode)) {
          const s2 = getSave();
          void submitRun(
            {
              mode: r.mode,
              value: r.kills * 100 + (r.won ? 30 : 0) + Math.min(99, r.bestStreak),
              kills: r.kills,
              headshots: r.headshots,
              coins: r.coins,
              online: !!netMatch.current,
            },
            s2.name || "Player",
            s2.skin || "rookie"
          ).catch(() => {});
        }
      },
      onPopup: (text, kind) => {
        if (kind === "head") {
          const hsId = ++ids.current.hs;
          setHs(hsId);
          later(() => setHs((v) => (v === hsId ? null : v)), 1180);
          return;
        }
        const id = ++ids.current.pop;
        setPopups((p) => [...p.slice(-2), { id, text, kind }]);
        later(() => setPopups((p) => p.filter((x) => x.id !== id)), 1400);
      },
      onHitMarker: (head, kill) => setHit({ id: ++ids.current.hit, head, kill }),
      onDamage: (angle) => setDmg({ id: ++ids.current.dmg, angle }),
      onCountdown: (text) => {
        const id = ++ids.current.count;
        setCount({ id, text });
        later(() => setCount((c) => (c && c.id === id && text !== "TIME UP!" ? null : c)), 1000);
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
        const runMode = (netMatch.current?.mode ?? s.mode) as typeof s.mode;
        // guest characters always carry their signature weapon
        const ownGun = runMode === "gungame" ? "lynx" : runMode === "melee" ? s.secondary : cos.gun ?? s.weapon;
        engine = new Engine({
          container: hostRef.current,
          map: getMap(mapIdRef.current),
          duration: netMatch.current?.duration ?? (isRoyale(runMode) ? 240 : s.duration),
          skin: getSkin(s.skin),
          name: s.name,
          difficulty: s.difficulty,
          botCount: s.botCount,
          settings: s.settings,
          weapon: ownGun,
          finish: s.finishes?.[ownGun],
          weaponLevel: s.weaponLevels?.[ownGun] ?? 1,
          attachments: attachmentsOf(s.attachments, ownGun),
          thirdPerson: s.thirdPerson === true,
          mode: runMode,
          team: 0,
          net: netMatch.current
            ? { self: netMatch.current.self, players: netMatch.current.players, send: netMatch.current.send, on: netMatch.current.on }
            : undefined,
          cb,
        });
        engine.setOverlayEls(scopeRef.current, hipRef.current);
        /* the room stays reachable until the match is over: a remount must not
           turn a networked match into an offline one */
        engineRef.current = engine;
        setLoading(false);
      } catch (e) {
        console.error(e);
        const msg = e instanceof Error ? e.message : String(e);
        const at = e instanceof Error && e.stack ? (e.stack.split("\n")[1] || "").trim().slice(0, 90) : "";
        setError((msg || "unknown error") + (at ? " · " + at : ""));
        setLoading(false);
      }
    }, 680);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
      window.clearTimeout(deathTimer.current);
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current.clear();
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  // the arena is always landscape (the whole app is rotated by <Stage/> when needed),
  // so the engine only pauses for the pause menu
  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused, loading]);

  /* ---------------- shared input layer ---------------- */
  /* every device answers with the same commands, so the match code below never
     has to know whether the player is on thumbs, a pad or a keyboard */
  const [ctl, setCtl] = useState<InputStatus>({ mode: "touch", pad: null, padId: "", locked: false });
  const inputRef = useRef<InputManager | null>(null);
  const uiRef = useRef({ playing: false, air: false, paused: false, dead: false, ended: false, gun: "", other: "" });
  const cmdRef = useRef<(a: InputAction, p: InputPhase) => void>(() => {});

  cmdRef.current = (a, phase) => {
    /* shell-level commands: they need React state, so they stay here */
    if (a === "pause") {
      if (phase !== "down" || uiRef.current.ended || uiRef.current.dead) return;
      sfx.click();
      setPaused((p) => {
        const next = !p;
        if (!next) requestAnimationFrame(() => inputRef.current?.requestLock());
        return next;
      });
      return;
    }
    if (a === "map") {
      if (phase !== "down" || uiRef.current.paused) return;
      sfx.click();
      window.dispatchEvent(new CustomEvent("raven:tactical-map"));
      return;
    }
    if (a === "swap") {
      if (phase !== "down") return;
      const e = engineRef.current;
      if (!e || !uiRef.current.playing || uiRef.current.air || e.after.locked) return;
      if (activeMode === "gungame" || activeMode === "melee") return;
      if (activeMode === "infection" && e.player.team === 1) return;
      const next = uiRef.current.other;
      if (!next) return;
      e.setWeapon(next);
      setGun(e.weapon.id || next);
      sfx.click();
      return;
    }
    runCommand(engineRef.current, a, phase, getSave().settings);
  };

  useEffect(() => {
    const m = new InputManager({
      settings: () => getSave().settings,
      target: () => engineRef.current,
      command: (a, p) => cmdRef.current(a, p),
      wantLock: () => m.requestLock(),
      status: (st) => setCtl((prev) => (prev.mode === st.mode && prev.pad === st.pad && prev.locked === st.locked ? prev : st)),
    });
    inputRef.current = m;
    (window as unknown as { __input?: InputManager }).__input = m;
    m.attach(hostRef.current);
    m.start();
    return () => {
      m.stop();
      inputRef.current = null;
    };
  }, []);

  // keep engine settings in sync with live edits (pause menu)
  useEffect(() => {
    const e = engineRef.current;
    if (e) e.cfg.settings = save.settings;
  }, [save.settings]);


  const fa=useLang()==="fa";
  const scale = save.settings.controlScale;
  const air=!!hud&&hud.meta.drop!=="ground";
  useEffect(()=>{if(hud?.weaponId)setGun(hud.weaponId)},[hud?.weaponId]);
  const playing = !!hud && hud.phase !== "ended" && !result;
  /* thumb controls only exist in the touch method; menus stay live in every mode */
  const touchMode = (save.settings.controlMode ?? "touch") === "touch";
  uiRef.current = { playing, air, paused, dead: showDeath, ended: !!result, gun, other: otherGun };

  /* the input layer is live only while the arena is actually playable */
  useEffect(() => {
    const live = playing && !paused && !result && !showDeath;
    inputRef.current?.setActive(live);
    /* back from a menu with the mouse method: capture the pointer again */
    if (live && (save.settings.controlMode ?? "touch") === "kbm") inputRef.current?.requestLock();
  }, [playing, paused, result, showDeath, save.settings.controlMode]);

  /* switching method mid-match takes effect at once: lock is dropped, pad re-read */
  useEffect(() => {
    inputRef.current?.refresh();
  }, [save.settings.controlMode]);


  return (
    <div className={`nf-game absolute inset-0 overflow-hidden bg-black${save.settings.vignette === false ? " no-vignette" : ""}`} onContextMenu={(e) => e.preventDefault()}>
      <div ref={hostRef} className="absolute inset-0" />
      <ScopeOverlay scopeRef={scopeRef} hipRef={hipRef} />

      {hud&&!result && <Hud hud={hud} feed={feed} engine={engineRef.current||undefined}/>}

      {hud&&!paused&&!result&&engineRef.current&&<FieldHUD e={engineRef.current}/>}
      {/* two-rifle loadout: tap to flick, or press Q */}
      {playing && !air && activeMode!=="gungame"&&activeMode!=="melee"&&!(activeMode==="infection"&&engineRef.current?.player.team===1)&& !engineRef.current?.after.locked && (
        <div className="nf-slings pointer-events-auto absolute left-[max(6px,env(safe-area-inset-left))] top-1/2 z-20 flex -translate-y-1/2 flex-col gap-1">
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
                  setGun(engineRef.current?.weapon.id||slot.id);
                  
                }}
                className="grid h-[clamp(34px,9.6vh,48px)] w-[clamp(58px,15.5cqw,86px)] place-items-center rounded-lg border-2 px-1"
                style={{
                  touchAction: "manipulation",
                  borderColor: slot.active ? def.accent : "rgba(255,255,255,.22)",
                  background: slot.active ? `${def.accent}2e` : "rgba(0,0,0,.5)",
                  boxShadow: slot.active ? `0 0 12px ${def.accent}66` : "none",
                  opacity: slot.active ? 1 : 0.72,
                }}
                aria-label={def.name}
              >
                <WeaponArt id={def.id} className="h-auto w-[92%] drop-shadow-[0_1px_2px_rgba(0,0,0,.6)]" />
              </button>
            );
          })}
        </div>
      )}

      {/* the wire itself: only shown in a networked match, so a broken Wi-Fi
          link reads as "link lost", not as "the other player is invisible" */}
      {!!netMatch.current && <PeerChip engineRef={engineRef} />}

      {/* headshot skull — small, fast, gone */}
      {hs !== null && (
        <div key={hs} className="rv-hs" aria-hidden>
          <img src={hsArt} alt="" draggable={false} />
          <span className="rv-hs-cap" dir={save.lang === "fa" ? "rtl" : "ltr"}>{save.lang === "fa" ? "هدشات" : "HEADSHOT"}</span>
        </div>
      )}

      {/* low-health warning ring */}
      {!!hud && hud.alive && hud.health > 0 && hud.health <= 35 && !result && <div className="hud-lowhp" />}

      {/* effects */}
      {hit && (
        <div key={hit.id} className={`pointer-events-none absolute left-1/2 top-1/2 z-[9] ${hit.kill ? "hud-hit-kill" : "hud-hit"}`} style={{ animation: "hitPop 0.34s cubic-bezier(.2,.9,.3,1.1) forwards" }}>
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
        {(!engineRef.current?.field.replay&&!result)&&popups.slice(-1).map((p) => (
          <div
            key={p.id}
            className="font-display text-outline absolute whitespace-nowrap"
            style={{
              left:0, top:"1cqh", fontSize:"clamp(11px,3.15cqh,20px)",padding:".22em .85em",background:"#071221c7",borderRadius:".3em",
              color: p.kind === "coin" ? "#ffd34d" : p.kind === "head" ? "#ff5a5a" : p.kind === "armor" ? "#7dd3fc" : "#ff9a3a",
              marginTop:0,
              animation: "popup 1.3s ease-out forwards",
            }}
          >
            {p.text}
          </div>
        ))}
      </div>
      {!engineRef.current?.field.replay&&count && !result && (
        <div className="pointer-events-none absolute inset-0 z-[9] flex flex-col items-center justify-center">
          {count.text === "3" && <div className="font-display text-outline mb-1 text-lg text-white/80">{t("game.getReady")}</div>}
          {count.text === "FIGHT!" && null}
          <div
            key={count.id}
            className="font-display nf-count"
            style={{
              fontSize: count.text.length > 2 ? "min(9cqw,14cqh)" : "clamp(70px,32vh,170px)",
              color: count.text === "FIGHT!" ? "#ffb12e" : count.text === "TIME UP!" ? "#ff4d4d" : "#fff",
              textShadow: "0 6px 0 rgba(0,0,0,0.55), 0 0 40px rgba(255,255,255,0.35)",
              animation: count.text === "TIME UP!" ? "popIn 0.5s ease both" : "countPop 1s ease-out forwards",
              lineHeight: 1,
            }}
          >
            {count.text==="ELIMINATED"?t("game.over"):count.text==="VICTORY ROYALE!"?t("game.victory"):count.text === "FIGHT!" ? t("game.fight") : count.text === "TIME UP!" ? t("game.timeUp") : count.text}
          </div>
        </div>
      )}

      {/* controls */}
      {playing && !showDeath && !engineRef.current?.field.replay && (
        <>
          {touchMode && <Joystick engineRef={engineRef} scale={scale} opacity={save.settings.hudOpacity ?? 1} />}
          {touchMode && <LookZone engineRef={engineRef} />}
          {touchMode && !air && !engineRef.current?.after.locked && <>
          <ActionButtons blade={isMelee(hud?.weaponId??gun)} disguised={!!engineRef.current?.field.prop} engineRef={engineRef} cooldown={hud?.cooldown ?? 0} grenades={hud?.grenades ?? 0} mode={activeMode} />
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
            hidden={isMelee(gun)} aria-label="reload"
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
          </>}
          {/* battle royale jump */}
          {hud?.phase==="playing"&&(hud.meta.drop==="plane"||hud.meta.drop==="fall") && (
            <button
              type="button"
              onClick={() => { sfx.click(); engineRef.current?.jumpFromPlane(); }}
              className="nf-go nf-jump">
              {hud.meta.drop==="plane"?t("br.jump"):fa?"باز کردن چتر":"Deploy chute"} <small>F</small>
            </button>
          )}
        </>
      )}
      {!result && hud?.phase!=="ended" && (
        <button
          aria-label="pause" type="button"
          onClick={() => { sfx.click(); setPaused(true); }}
          className="btn-3d absolute left-[max(8px,env(safe-area-inset-left))] top-[max(6px,env(safe-area-inset-top))] z-30 flex items-center justify-center rounded-full border-2 border-white/25 bg-black/55 text-white"
          style={{ width: "clamp(34px,10vh,46px)", height: "clamp(34px,10vh,46px)", touchAction: "manipulation" }}
        >
          <IconPause size={20} />
        </button>
      )}

      {/* which device is driving, and whether the mouse is captured yet */}
      {!touchMode && !result && (
        <div className="rv-ctl-hint" dir={fa ? "rtl" : "ltr"} data-pad={ctl.mode}>
          <Icon name={ctl.mode === "gamepad" ? "pad" : "keyboard"} size={14} color="#9fd6ff" />
          <b>{ctl.mode === "gamepad" ? t("ctl.gamepadMode") : t("ctl.kbmMode")}</b>
          {ctl.mode === "gamepad" ? (
            <span className={ctl.pad ? "on" : "off"}>{ctl.pad ? t("ctl.padOn") : t("ctl.padOff")}</span>
          ) : (
            <span className={ctl.locked ? "on" : "off"}>{ctl.locked ? t("ctl.locked") : t("ctl.click")}</span>
          )}
        </div>
      )}
      {showDeath && death && !result && hud?.phase!=="ended" && hud?.spectate===undefined && (
        <DeathScreen info={death} score={hud?.kills ?? death.kills} oneLife={isLastStand(hud?.mode ?? activeMode)}
          onRespawn={() => engineRef.current?.respawn()} />
      )}
      {result && <Results r={result} mapId={map.id}
        onReplay={() => {
          const wasOnline = !!netMatch.current;
          netMatch.current?.leave();
          if (wasOnline) onExit();
          else onReplay();
        }}
        onExit={() => { netMatch.current?.leave(); onExit(); }} />}
      {paused && !result && (
        <PauseMenu onResume={() => setPaused(false)} onQuit={() => { netMatch.current?.leave(); onExit(); }} engineRef={engineRef} />
      )}

      {loading&&!error&&<Insertion mapId={map.id}/>}
      {error&&<div className="absolute inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-[#090f19]">
          <div className="font-display text-2xl text-red-300">{t("game.engineError")}</div>
              <div className="max-w-[80%] text-center text-xs text-white/60">{error}</div>
          <Btn variant="dark" className="px-6 py-2" onClick={onExit}>{fa?"بازگشت":"Back"}</Btn>
      </div>}
    </div>
  );
}
