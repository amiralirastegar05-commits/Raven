import { MODES, type ModeDef } from "./modes";
import { updateSave, useSave } from "./storage";
import { Btn } from "./common";
import { sfx } from "./audio";
import { useLang, useT } from "./i18n";
import { Icon, IconBadge } from "./icons";

/* ------------------------------------------------------------------ */
/* the twelve modes, six of them playable right now                     */
/* ------------------------------------------------------------------ */
export default function ModePicker({ onClose }: { onClose: () => void }) {
  const t = useT();
  const fa = useLang() === "fa";
  const save = useSave();

  const choose = (m: ModeDef) => {
    if (!m.live) {
      sfx.error();
      return;
    }
    sfx.click();
    // picking a mode also points you at a map that suits it
    updateSave(m.map ? { mode: m.id as never, map: m.map } : { mode: m.id as never });
    onClose();
  };

  return (
    <div className="absolute inset-0 z-50 flex flex-col anim-fade" style={{ background: "linear-gradient(#0b1530, #060a14)" }}>
      <div className="safe-pad flex shrink-0 items-center gap-2 pb-1">
        <div className="font-display text-outline min-w-0 flex-1 truncate" style={{ fontSize: "clamp(16px,5vh,24px)" }}>{t("setup.modes")}</div>
        <Btn variant="dark" silent onClick={() => { sfx.back(); onClose(); }} className="px-3 py-1 text-sm">
          {t("nav.back")}
        </Btn>
      </div>
      <div className="scroll-y safe-pad min-h-0 flex-1 pb-2">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {MODES.map((m) => {
            const on = save.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => choose(m)}
                className="btn-3d relative flex flex-col gap-1 overflow-hidden rounded-2xl border-[3px] p-2 text-start transition-all"
                style={{
                  borderColor: on ? m.color : "rgba(255,255,255,0.12)",
                  background: `linear-gradient(160deg, ${m.color}33, rgba(8,12,22,0.92) 65%)`,
                  boxShadow: on ? `0 0 20px ${m.color}66` : undefined,
                  opacity: m.live ? 1 : 0.55,
                  touchAction: "manipulation",
                }}
              >
                <div className="flex items-center gap-1.5">
                  <IconBadge name={m.icon} color={m.color} size={30} />
                  <span className="font-display min-w-0 flex-1 truncate text-[13px]" style={{ color: on ? m.color : "#fff" }}>{fa ? m.fa : m.name}</span>
                  {on && (
                    <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-black">
                      <Icon name="check" size={10} stroke={3.2} />
                    </span>
                  )}
                </div>
                <div className="line-clamp-2 text-[10px] font-bold leading-tight text-white/60">{fa ? m.faDesc : m.desc}</div>
                <div className="mt-auto flex items-center justify-between gap-1 pt-0.5">
                  <span className="rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide" style={{ color: m.live ? m.color : "#94a3b8" }}>
                    {fa ? m.faRule : m.rule}
                  </span>
                  {!m.live && <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] font-black text-white/60">{fa ? "به‌زودی" : "soon"}</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
