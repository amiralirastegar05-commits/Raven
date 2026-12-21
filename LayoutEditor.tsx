import { Icon } from "./icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CONTROL_BASE, CONTROL_IDS, CONTROL_LABEL, controlLayout, resetLayout, setLayout, useSave, type BtnBox, type ControlId,
} from "./storage";
import { Btn } from "./common";
import { sfx } from "./audio";
import { useLang, useT } from "./i18n";
import SceneBackdrop from "./SceneBackdrop";
import { getMap, mapPreviewURL } from "./maps";

/* ------------------------------------------------------------------ */
/* a hands-on mock of the in-game buttons: drag to move, corner to size */
/* ------------------------------------------------------------------ */

const ICON: Record<ControlId, string> = { fire: "fire", aim: "scope", jump: "jump", nade: "grenade", slide: "slide", prone: "prone", dance: "dance" };
const COLOR: Record<ControlId, string> = { fire: "#f87171", aim: "#7dd3fc", jump: "#e5e7eb", nade: "#fbbf24", slide: "#a3e635", prone: "#c4b5fd", dance: "#f472b6" };
const METAL: Record<string, string> = {
  fire: "linear-gradient(180deg,#ff8b8b 0%,#ef4444 46%,#991b1b 100%)",
  aim: "linear-gradient(180deg,#a5e8ff 0%,#38bdf8 46%,#075985 100%)",
  jump: "linear-gradient(180deg,#f8fafc 0%,#cbd5e1 46%,#64748b 100%)",
  nade: "linear-gradient(180deg,#fde68a 0%,#f59e0b 46%,#92400e 100%)",
  slide: "linear-gradient(180deg,#d9f99d 0%,#84cc16 46%,#3f6212 100%)",
  prone: "linear-gradient(180deg,#ddd6fe 0%,#a78bfa 46%,#5b21b6 100%)",
  dance: "linear-gradient(180deg,#fbcfe8 0%,#ec4899 46%,#9d174d 100%)",
};

type Drag =
  | { kind: "move"; id: ControlId; dx: number; dy: number }
  | { kind: "size"; id: ControlId; startSize: number; startDist: number };

export default function LayoutEditor({ onClose }: { onClose: () => void }) {
  const t = useT();
  const fa = useLang() === "fa";
  const save = useSave();
  const s = save.settings;
  const scale = s.controlScale || 1;

  const stage = useRef<HTMLDivElement>(null);
  /** which map the frozen backdrop shows */
  const stageMap = useMemo(() => {
    const want = save.map;
    return want && want !== "random" && want !== "sky" ? want : "city";
  }, [save.map]);
  const [draft, setDraft] = useState<Record<ControlId, BtnBox>>(() => controlLayout(s));
  const [sel, setSel] = useState<ControlId>("fire");
  const drag = useRef<Drag | null>(null);

  // keep the draft honest if the saved layout changes underneath us
  useEffect(() => setDraft(controlLayout(s)), [s]);

  const rect = () => stage.current?.getBoundingClientRect() ?? new DOMRect(0, 0, 1, 1);

  const moveTo = useCallback((id: ControlId, clientX: number, clientY: number, d: { dx: number; dy: number }) => {
    const r = rect();
    if (!r.width || !r.height) return;
    const x = (clientX - d.dx - r.left) / r.width;
    const y = (clientY - d.dy - r.top) / r.height;
    setDraft((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        x: Math.max(0.06, Math.min(0.94, x)),
        y: Math.max(0.08, Math.min(0.92, y)),
      },
    }));
  }, []);

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === "move") {
      moveTo(d.id, e.clientX, e.clientY, d);
      return;
    }
    const r = rect();
    const box = draft[d.id];
    const cx = r.left + box.x * r.width;
    const cy = r.top + box.y * r.height;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    const size = d.startSize * (dist / Math.max(12, d.startDist));
    setDraft((prev) => ({ ...prev, [d.id]: { ...prev[d.id], size: Math.max(0.55, Math.min(1.9, size)) } }));
  };

  const startMove = (e: React.PointerEvent, id: ControlId) => {
    e.preventDefault();
    e.stopPropagation();
    sfx.click();
    setSel(id);
    const r = rect();
    const box = draft[id];
    drag.current = { kind: "move", id, dx: e.clientX - (r.left + box.x * r.width), dy: e.clientY - (r.top + box.y * r.height) };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const startSize = (e: React.PointerEvent, id: ControlId) => {
    e.preventDefault();
    e.stopPropagation();
    setSel(id);
    const r = rect();
    const box = draft[id];
    const cx = r.left + box.x * r.width;
    const cy = r.top + box.y * r.height;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    drag.current = { kind: "size", id, startSize: box.size, startDist: dist || 40 };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const end = () => {
    drag.current = null;
  };

  const bump = (id: ControlId, d: number) =>
    setDraft((prev) => ({ ...prev, [id]: { ...prev[id], size: Math.max(0.55, Math.min(1.9, +(prev[id].size + d).toFixed(2))) } }));

  const close = (saveIt: boolean) => {
    sfx.click();
    if (saveIt) setLayout(draft);
    onClose();
  };

  const hint = useMemo(
    () => (fa ? "دکمه را با انگشت بکش تا جابه‌جا شود · نقطهٔ گوشه را بکش تا اندازه‌اش عوض شود" : "Drag a button to move it · drag its corner dot to resize"),
    [fa]
  );

  return (
    <div className="absolute inset-0 z-50 flex flex-col" style={{ background: "linear-gradient(#0d1730, #070b16)" }}>
      {/* toolbar */}
      <div className="safe-pad flex shrink-0 items-center gap-2 pb-1">
        <div className="font-display text-outline min-w-0 flex-1 truncate" style={{ fontSize: "clamp(16px,5vh,24px)" }}>{t("layout.title")}</div>
        <Btn variant="dark" silent onClick={() => { sfx.click(); resetLayout(); setDraft(controlLayout({ ...s, layout: {} })); }} className="px-2 py-1 text-xs">
          {t("layout.reset")}
        </Btn>
        <Btn variant="green" silent onClick={() => close(true)} className="px-3 py-1 text-sm">
          {t("layout.save")}
        </Btn>
      </div>
      <div className="safe-pad shrink-0 pb-1 text-center text-[11px] font-bold text-white/55">{hint}</div>

      {/* stage: a real frozen gameplay frame, nothing here shoots */}
      <div
        ref={stage}
        className="relative mx-2 mb-1 min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/10"
        style={{ background: "radial-gradient(circle at 50% 35%, #1d3a63 0%, #0c1b33 55%, #060b16 100%)", touchAction: "none" }}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      >
        {/* the frozen match itself */}
        <SceneBackdrop mapId={stageMap} skinId={save.skin} className="absolute inset-0 h-full w-full" />
        <div className="pointer-events-none absolute inset-0" style={{ background: "linear-gradient(180deg, rgba(4,8,18,.34) 0%, rgba(4,8,18,0) 26%, rgba(4,8,18,0) 62%, rgba(4,8,18,.62) 100%)" }} />

        {/* hud chrome so it reads as the real game */}
        <div className="pointer-events-none absolute left-2 top-2 flex items-center gap-1.5">
          <span className="grid h-6 w-6 place-items-center rounded-[6px] text-[10px] font-black" style={{ background: "#0f172aCC", border: "1px solid #ffffff22", color: "#7dd3fc" }}>YOU</span>
          <span className="h-1.5 w-24 overflow-hidden rounded-full" style={{ background: "#0b1220CC", border: "1px solid #ffffff22" }}>
            <span className="block h-full w-full" style={{ background: "linear-gradient(90deg,#22c55e,#84cc16)" }} />
          </span>
          <span className="text-[10px] font-black text-white/80">100</span>
        </div>
        <div className="pointer-events-none absolute right-2 top-2 flex flex-col items-end gap-1">
          <span className="rounded-[6px] px-1.5 py-[2px] text-[9px] font-black text-white/85" style={{ background: "#0b1220CC", border: "1px solid #ffffff22" }}>
            {fa ? "کلاغ ۲۴ · حریف ۱۹" : "RAVENS 24 · FOES 19"}
          </span>
          <img src={mapPreviewURL(getMap(stageMap))} alt="" className="h-14 w-14 rounded-[8px] object-cover opacity-80" style={{ border: "1px solid #ffffff33" }} />
        </div>
        <div className="pointer-events-none absolute bottom-2 right-2 text-right leading-none">
          <div className="font-display text-lg text-white/90" style={{ textShadow: "0 2px 6px #000" }}>5 <span className="text-white/45">/ 25</span></div>
          <div className="text-[9px] font-black uppercase tracking-widest text-cyan-300/80">AWM</div>
        </div>
        <div className="pointer-events-none absolute left-2 top-1/2 flex flex-col gap-1">
          {[{ n: "BOT K1LLER", w: true }, { n: "nova", w: false }].map((k) => (
            <span key={k.n} className="rounded-[4px] px-1.5 py-[2px] text-[9px] font-extrabold" style={{ background: k.w ? "#16a34aCC" : "#dc2626CC", color: "#fff" }}>
              {k.n}
            </span>
          ))}
        </div>
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <span className="absolute left-1/2 top-1/2 h-[2px] w-2 -translate-x-1/2 -translate-y-1/2 bg-white/70" />
          <span className="absolute left-1/2 top-1/2 h-2 w-[2px] -translate-x-1/2 -translate-y-1/2 bg-white/70" />
        </div>

        {CONTROL_IDS.map((id) => {
          const b = draft[id];
          const px = CONTROL_BASE[id] * b.size * scale;
          const on = sel === id;
          return (
            <div
              key={id}
              className="absolute z-10 select-none"
              style={{
                left: `${b.x * 100}%`,
                top: `${b.y * 100}%`,
                width: px,
                height: px,
                transform: "translate(-50%, -50%)",
                touchAction: "none",
              }}
              onPointerDown={(e) => startMove(e, id)}
            >
              <div
                className="absolute inset-0 flex items-center justify-center rounded-full"
                style={{
                  border: on ? "3px solid #ffffff" : `2px solid ${COLOR[id]}d0`,
                  background: METAL[id],
                  boxShadow: on
                    ? `0 0 20px ${COLOR[id]}, inset 0 -6px 12px rgba(0,0,0,.45), inset 0 3px 0 rgba(255,255,255,.55)`
                    : `0 5px 12px rgba(0,0,0,.55), inset 0 -6px 12px rgba(0,0,0,.45), inset 0 3px 0 rgba(255,255,255,.4)`,
                }}
              >
                <span className="grid place-items-center rounded-full" style={{ width: px * 0.62, height: px * 0.62, background: "rgba(6,10,20,.35)", boxShadow: "inset 0 1px 4px rgba(0,0,0,.5)" }}>
                  <Icon name={ICON[id]} size={Math.max(13, px * 0.3)} color="#ffffff" stroke={2.4} />
                </span>
                <span className="pointer-events-none absolute inset-x-0 -bottom-4 text-center text-[9px] font-extrabold uppercase tracking-wide text-white/70">
                  {CONTROL_LABEL[id][fa ? "fa" : "en"]}
                </span>
              </div>
              {on && (
                <div
                  className="absolute flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#22c55e] text-[10px] font-black text-black"
                  style={{ right: -6, bottom: -6, cursor: "nwse-resize", touchAction: "none" }}
                  onPointerDown={(e) => startSize(e, id)}
                >
                  <Icon name="move" size={11} color="#000" stroke={2.6} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* size row for the selected button */}
      <div className="safe-pad flex shrink-0 items-center gap-2 pb-2 pt-1">
        <div className="min-w-0 flex-1 truncate text-[11px] font-extrabold uppercase tracking-wider text-white/50">
          {t("layout.size")}: {CONTROL_LABEL[sel][fa ? "fa" : "en"]} · {Math.round(draft[sel].size * 100)}%
        </div>
        <button
          type="button"
          onClick={() => { sfx.click(); bump(sel, -0.1); }}
          className="btn-3d h-9 w-9 rounded-xl border-2 border-white/20 bg-white/10 text-lg font-black"
          style={{ touchAction: "manipulation" }}
        >
          −
        </button>
        <button
          type="button"
          onClick={() => { sfx.click(); bump(sel, 0.1); }}
          className="btn-3d h-9 w-9 rounded-xl border-2 border-white/20 bg-white/10 text-lg font-black"
          style={{ touchAction: "manipulation" }}
        >
          +
        </button>
      </div>
    </div>
  );
}
