import { Icon } from "./icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CONTROL_BASE, CONTROL_IDS, CONTROL_LABEL, controlLayout, resetLayout, setLayout, useSave, type BtnBox, type ControlId,
} from "./storage";
import { Btn } from "./common";
import { sfx } from "./audio";
import { useLang, useT } from "./i18n";

/* ------------------------------------------------------------------ */
/* a hands-on mock of the in-game buttons: drag to move, corner to size */
/* ------------------------------------------------------------------ */

const ICON: Record<ControlId, string> = { fire: "fire", aim: "scope", jump: "jump", nade: "grenade", slide: "slide", prone: "prone", dance: "dance" };
const COLOR: Record<ControlId, string> = { fire: "#f87171", aim: "#7dd3fc", jump: "#e5e7eb", nade: "#fbbf24", slide: "#a3e635", prone: "#c4b5fd", dance: "#f472b6" };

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

      {/* stage: looks like a match, nothing here shoots */}
      <div
        ref={stage}
        className="relative mx-2 mb-1 min-h-0 flex-1 overflow-hidden rounded-2xl border border-white/10"
        style={{ background: "radial-gradient(circle at 50% 35%, #1d3a63 0%, #0c1b33 55%, #060b16 100%)", touchAction: "none" }}
        onPointerMove={onMove}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
      >
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/20" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-[1px] w-8 -translate-x-1/2 -translate-y-1/2 bg-white/20" />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-8 w-[1px] -translate-x-1/2 -translate-y-1/2 bg-white/20" />
        <div className="pointer-events-none absolute bottom-[8%] left-1/2 -translate-x-1/2 text-[10px] font-bold uppercase tracking-widest text-white/25">
          {fa ? "پیش‌نمایش صفحهٔ بازی" : "match preview"}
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
                className="absolute inset-0 flex items-center justify-center rounded-full border-[3px] backdrop-blur-[1px]"
                style={{
                  borderColor: on ? "#ffffff" : `${COLOR[id]}cc`,
                  background: `radial-gradient(circle at 35% 30%, ${COLOR[id]}66, #000000cc)`,
                  boxShadow: on ? `0 0 18px ${COLOR[id]}` : "0 4px 10px rgba(0,0,0,0.5)",
                }}
              >
                <span style={{ fontSize: Math.max(14, px * 0.34) }}>{ICON[id]}</span>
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
