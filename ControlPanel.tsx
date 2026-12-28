import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sfx } from "./audio";
import { Icon } from "./icons";
import { useLang, useT } from "./i18n";
import { captureKey, displayCodes, keyLabel, padLabel, PAD_DEFAULTS } from "./input";
import {
  getSave, INPUT_ACTIONS, MOVE_ACTIONS, setControlMode, updateSettings,
  type ControlMode, type InputAction, type Settings,
} from "./storage";
import { useSave } from "./storage";

/* ------------------------------------------------------------------ */
/* pad detection                                                       */
/* ------------------------------------------------------------------ */
function readPads(): Gamepad[] {
  const nav = navigator as Navigator & { getGamepads?: () => (Gamepad | null)[] };
  if (!nav.getGamepads) return [];
  return Array.from(nav.getGamepads()).filter((p): p is Gamepad => !!p && p.connected);
}

/** live pad presence: the panel shows the name, the match shows a chip */
export function usePads(): Gamepad[] {
  const [pads, setPads] = useState<Gamepad[]>(() => readPads());
  useEffect(() => {
    const on = () => setPads(readPads());
    window.addEventListener("gamepadconnected", on);
    window.addEventListener("gamepaddisconnected", on);
    const id = window.setInterval(on, 1200);
    return () => {
      window.removeEventListener("gamepadconnected", on);
      window.removeEventListener("gamepaddisconnected", on);
      window.clearInterval(id);
    };
  }, []);
  return pads;
}

/* ------------------------------------------------------------------ */
/* the three methods                                                   */
/* ------------------------------------------------------------------ */
const MODES: { id: ControlMode; icon: string; accent: string }[] = [
  { id: "touch", icon: "touch", accent: "#ffb12e" },
  { id: "gamepad", icon: "pad", accent: "#7dd3fc" },
  { id: "kbm", icon: "keyboard", accent: "#a78bfa" },
];

export function ControlPanel({ compact = false }: { compact?: boolean }) {
  const t = useT();
  const lang = useLang();
  const save = useSave();
  const s = save.settings;
  const mode = s.controlMode ?? "touch";
  const pads = usePads();
  const fa = lang === "fa";

  const pick = (id: ControlMode) => {
    sfx.click();
    setControlMode(id);
  };

  const cards = (
    <div className="rv-ctl-modes">
      {MODES.map((m) => {
        const on = mode === m.id;
        return (
          <button
            key={m.id}
            type="button"
            aria-pressed={on}
            data-mode={m.id}
            className="rv-ctl-card"
            style={{ ["--accent" as string]: m.accent }}
            onClick={() => pick(m.id)}
          >
            <span className="rv-ctl-glyph"><Icon name={m.icon} size={20} color={m.accent} /></span>
            <b>{t(("ctl." + m.id + "Mode") as "ctl.touchMode" | "ctl.gamepadMode" | "ctl.kbmMode")}</b>
            <i>{t(("ctl." + m.id + "Body") as "ctl.touchBody" | "ctl.gamepadBody" | "ctl.kbmBody")}</i>
            <em>{on ? t("ctl.active") : t("ctl.pick")}</em>
          </button>
        );
      })}
    </div>
  );

  if (compact) return <div className="rv-ctl-panel is-compact">{cards}</div>;

  const padName = pads[0]?.id ?? "";
  const shortPad = padName.replace(/\s*\(.*?\)\s*/g, " ").trim();

  return (
    <div className="rv-ctl-panel">
      {cards}

      {mode === "touch" && <p className="rv-ctl-note">{t("ctl.touchOnly")}</p>}

      {mode === "gamepad" && (
        <div className={"rv-ctl-pad" + (pads.length ? " on" : "")}>
          <span className="rv-ctl-dot" />
          <b>{pads.length ? shortPad || t("ctl.padOn") : t("ctl.padOff")}</b>
          <small>{pads.length ? t("ctl.padOn") : t("ctl.padNone")}</small>
        </div>
      )}
      {mode === "gamepad" && <p className="rv-ctl-note">{t("ctl.padHint")}</p>}
      {mode === "kbm" && <p className="rv-ctl-note">{t("ctl.lockHint")}</p>}

      {mode === "gamepad" && (
        <label className="rv-ctl-slider">
          <span>{t("ctl.padLook")}</span>
          <input
            type="range" min={0.4} max={2.5} step={0.05}
            value={s.padLook ?? 1}
            onChange={(e) => updateSettings({ padLook: Number(e.target.value) })}
          />
          <b>{(s.padLook ?? 1).toFixed(2)}×</b>
        </label>
      )}
      {mode === "kbm" && (
        <label className="rv-ctl-slider">
          <span>{t("ctl.mouseSens")}</span>
          <input
            type="range" min={0.3} max={3} step={0.05}
            value={s.mouseSense ?? 1}
            onChange={(e) => updateSettings({ mouseSense: Number(e.target.value) })}
          />
          <b>{(s.mouseSense ?? 1).toFixed(2)}×</b>
        </label>
      )}

      {mode !== "touch" && <Remap s={s} pad={mode === "gamepad"} fa={fa} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* remapping                                                           */
/* ------------------------------------------------------------------ */
function Remap({ s, pad, fa }: { s: Settings; pad: boolean; fa: boolean }) {
  const t = useT();
  const [listening, setListening] = useState<InputAction | null>(null);
  const [padListening, setPadListening] = useState<InputAction | null>(null);
  const stop = useRef<(() => void) | null>(null);

  /* the sticks can never be rebound, so the four walk rows only exist on a keyboard */
  const offer = useMemo(() => (pad ? INPUT_ACTIONS.filter((a) => !MOVE_ACTIONS.includes(a)) : INPUT_ACTIONS), [pad]);

  /* keyboard capture: the next key or mouse button wins */
  useEffect(() => {
    if (!listening) return;
    stop.current = captureKey((code) => {
      const cur = { ...(getSave().settings.keyBind || {}) };
      /* a key can only drive one command: take it from whoever had it */
      for (const a of INPUT_ACTIONS) if (a !== listening && cur[a] === code) delete cur[a];
      cur[listening] = code;
      updateSettings({ keyBind: cur });
      sfx.click();
      setListening(null);
    });
    return () => {
      stop.current?.();
      stop.current = null;
    };
  }, [listening]);

  /* pad capture: the next button press wins, polled from the same Gamepad API */
  useEffect(() => {
    if (!padListening) return;
    let raf = 0;
    let armed = false;
    const started = performance.now();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const p = readPads()[0];
      if (!p) return;
      if (!armed) {
        /* let go of whatever opened the row before listening */
        armed = performance.now() - started > 260;
        return;
      }
      const idx = p.buttons.findIndex((b) => b.pressed);
      if (idx < 0) return;
      const cur = { ...(getSave().settings.padBind || {}) };
      for (const a of INPUT_ACTIONS) if (a !== padListening && cur[a] === idx) delete cur[a];
      cur[padListening] = idx;
      updateSettings({ padBind: cur });
      sfx.click();
      setPadListening(null);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [padListening]);

  const reset = useCallback(() => {
    sfx.click();
    updateSettings({ keyBind: {}, padBind: {} });
    setListening(null);
    setPadListening(null);
  }, []);

  return (
    <div className="rv-ctl-remap">
      <header>
        <b>{t("ctl.remap")}</b>
        <button type="button" onClick={reset}>{t("ctl.resetBinds")}</button>
      </header>
      <div className="rv-ctl-rows">
        {offer.map((a) => {
          const codes = displayCodes(s, a);
          const padIdx = s.padBind?.[a] ?? PAD_DEFAULTS[a];
          const custom = !!s.padBind?.[a] && s.padBind?.[a] !== PAD_DEFAULTS[a];
          return (
            <div className="rv-ctl-row" key={a} data-action={a}>
              <span>{t(("act." + a) as "act.fire")}</span>
              <div>
                {!pad && (
                  <button
                    type="button"
                    className={"rv-ctl-key" + (listening === a ? " is-listening" : "")}
                    onClick={() => { sfx.click(); setPadListening(null); setListening(listening === a ? null : a); }}
                  >
                    {listening === a ? t("ctl.pressKey") : labels(codes)}
                  </button>
                )}
                {pad && (
                  <button
                    type="button"
                    className={"rv-ctl-key" + (padListening === a ? " is-listening" : "") + (custom ? " is-custom" : "")}
                    onClick={() => { sfx.click(); setListening(null); setPadListening(padListening === a ? null : a); }}
                  >
                    {padListening === a ? t("ctl.pressPad") : padIdx === undefined ? "—" : padLabel(padIdx)}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {pad && <p className="rv-ctl-note">{fa ? "استیک چپ راه می‌رود و استیک راست دید را می‌چرخاند؛ این دو قابل تغییر نیستند." : "The left stick walks and the right stick turns the camera; those two cannot be rebound."}</p>}
      {!pad && <p className="rv-ctl-note">{fa ? "کلیک چپ شلیک، کلیک راست نشانه‌گیری — هر دو قابل تغییرند." : "Left click fires, right click aims — both can be rebound."}</p>}
    </div>
  );
}

/** two codes can share a label (Shift left/right, arrow aliases): show it once */
function labels(codes: string[]): string {
  const out: string[] = [];
  for (const c of codes) {
    const l = keyLabel(c);
    if (!out.includes(l)) out.push(l);
  }
  return out.join(" / ");
}
