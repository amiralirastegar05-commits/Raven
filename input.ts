/**
 * The input layer.
 *
 * Three devices — thumb, pad and keyboard/mouse — are translated here into one
 * vocabulary (see InputAction in storage.ts). Nothing in this file knows how the
 * game works: it only reports "fire went down", "the stick leans 0.42 right" and
 * so on, and commands.ts decides what that means for the engine. That keeps a
 * single movement/shooting/AI core for every control method.
 */
import type { ControlMode, InputAction, Settings } from "./storage";
import { INPUT_ACTIONS, MOVE_ACTIONS } from "./storage";

/* ------------------------------------------------------------------ */
/* defaults                                                            */
/* ------------------------------------------------------------------ */
/** KeyboardEvent.code values; "Mouse0".."Mouse4" are the mouse buttons */
export const KEY_DEFAULTS: Record<InputAction, string> = {
  moveF: "KeyW", moveB: "KeyS", moveL: "KeyA", moveR: "KeyD",
  fire: "Mouse0", aim: "Mouse2", jump: "Space",
  sprint: "ShiftLeft", crouch: "ControlLeft", prone: "KeyP", slide: "KeyL",
  reload: "KeyR", interact: "KeyE", grenade: "KeyG", dance: "KeyB",
  inspect: "KeyI", heal: "KeyH", nadeType: "KeyT", nv: "KeyN",
  leanL: "KeyZ", leanR: "KeyX", thirdPerson: "KeyV", power: "KeyC",
  swap: "KeyQ", map: "Tab", pause: "Escape",
};

/** the keys the pre-controller build already knew: they keep working, unbound keys stay free */
const KEY_ALIASES: [string, InputAction][] = [
  ["KeyF", "interact"],
  ["Digit2", "swap"],
  ["ArrowUp", "moveF"], ["ArrowDown", "moveB"], ["ArrowLeft", "moveL"], ["ArrowRight", "moveR"],
  ["ShiftRight", "sprint"],
  ["Numpad0", "jump"],
];

/** standard gamepad mapping button indices; anything missing has no default */
export const PAD_DEFAULTS: Partial<Record<InputAction, number>> = {
  jump: 0, crouch: 1, reload: 2, interact: 3, grenade: 4, slide: 5,
  aim: 6, fire: 7, map: 8, pause: 9, sprint: 10, dance: 11,
  heal: 12, prone: 13, leanL: 14, leanR: 15,
};

/** readable names for the settings list */
const KEY_LABELS: Record<string, string> = {
  Space: "Space", Escape: "Esc", Tab: "Tab", Enter: "Enter", Backspace: "⌫",
  ShiftLeft: "Shift", ShiftRight: "Shift", ControlLeft: "Ctrl", ControlRight: "Ctrl",
  AltLeft: "Alt", AltRight: "Alt", CapsLock: "Caps", Backquote: "`",
  Mouse0: "LMB", Mouse1: "MMB", Mouse2: "RMB", Mouse3: "MB4", Mouse4: "MB5",
};

export function keyLabel(code: string): string {
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Arrow")) return { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" }[code] ?? code;
  if (code.startsWith("Numpad")) return "num " + code.slice(6);
  return code;
}

const PAD_LABELS = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu", "LS", "RS", "↑", "↓", "←", "→", "Guide"];
export function padLabel(index: number): string {
  return PAD_LABELS[index] ?? "B" + index;
}

/** command → key code, with the classic keys as fallbacks */
export function keyOf(settings: Settings, action: InputAction): string {
  return settings.keyBind?.[action] ?? KEY_DEFAULTS[action] ?? "";
}
export function padOf(settings: Settings, action: InputAction): number | undefined {
  const custom = settings.padBind?.[action];
  if (typeof custom === "number") return custom;
  return PAD_DEFAULTS[action];
}

/** which command a key code fires (custom first, then defaults, then the classic aliases) */
export function actionForCode(settings: Settings, code: string): InputAction | undefined {
  const custom = settings.keyBind || {};
  for (const [a, c] of Object.entries(custom)) if (c === code) return a as InputAction;
  for (const a of INPUT_ACTIONS) if (!(a in custom) && KEY_DEFAULTS[a] === code) return a;
  for (const [c, a] of KEY_ALIASES) if (c === code && !Object.values(custom).includes(code)) return a;
  return undefined;
}

/** the code shown in the settings row for an action (custom or default) */
export function displayCodes(settings: Settings, action: InputAction): string[] {
  const own = keyOf(settings, action);
  const list = [own];
  if (!settings.keyBind?.[action]) {
    for (const [code, a] of KEY_ALIASES) if (a === action && !list.includes(code)) list.push(code);
  }
  return list.filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* devices                                                             */
/* ------------------------------------------------------------------ */
export type InputPhase = "down" | "up";

export interface InputStatus {
  mode: ControlMode;
  pad: string | null;
  padId: string;
  locked: boolean;
}

export interface InputHooks {
  settings: () => Settings;
  /** the engine to command, or null when no match is running */
  target: () => { setMove(x: number, y: number): void; addLook(dx: number, dy: number): void; setSprint(on: boolean): void } | null;
  /** every command, once per press and once per release */
  command: (action: InputAction, phase: InputPhase) => void;
  /** mouse look needs a live pointer lock; the shell decides when */
  status?: (s: InputStatus) => void;
  /** fired when the player clicks the canvas and the mouse should be captured */
  wantLock?: () => void;
}

const DEAD = 0.16;
const PAD_LOOK_X = 720; // stage px per second at a full stick
const PAD_LOOK_Y = 520;

/** ease the stick past the deadzone so fine aim is possible */
function shape(v: number): number {
  const a = Math.abs(v);
  if (a <= DEAD) return 0;
  const t = Math.min(1, (a - DEAD) / (1 - DEAD));
  return Math.sign(v) * Math.pow(t, 1.6);
}

export class InputManager {
  private hooks: InputHooks;
  private el: HTMLElement | null = null;
  private held = new Set<string>();          // key codes currently down
  private padPrev = new Map<InputAction, boolean>(); // pad buttons currently down
  private pad: Gamepad | null = null;
  private padName = "";
  private locked = false;
  /** pointer lock can be refused (Android WebView has no Pointer Lock at all):
   *  the mouse then falls back to drag-look so a mouse is never a dead device */
  private missLock = 0;
  private drag: { x: number; y: number } | null = null;
  private active = false;
  private raf = 0;
  private last = 0;
  private lastStatus = "";

  constructor(hooks: InputHooks) {
    this.hooks = hooks;
  }

  /* ---------------- lifecycle ---------------- */
  attach(el: HTMLElement | null) {
    this.el = el;
  }

  start() {
    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    window.addEventListener("gamepadconnected", this.onPadChange as EventListener);
    window.addEventListener("gamepaddisconnected", this.onPadChange as EventListener);
    document.addEventListener("pointerlockchange", this.onLockChange);
    document.addEventListener("visibilitychange", this.onBlur);
    const el = this.el;
    if (el) {
      el.addEventListener("mousedown", this.onMouseDown);
      el.addEventListener("mouseup", this.onMouseUp);
      el.addEventListener("mousemove", this.onMouseMove);
      el.addEventListener("contextmenu", this.onContext);
      el.addEventListener("auxclick", this.onContext);
    }
    this.tick(performance.now());
    this.emit(true);
  }

  stop() {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    window.removeEventListener("gamepadconnected", this.onPadChange as EventListener);
    window.removeEventListener("gamepaddisconnected", this.onPadChange as EventListener);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    document.removeEventListener("visibilitychange", this.onBlur);
    const el = this.el;
    if (el) {
      el.removeEventListener("mousedown", this.onMouseDown);
      el.removeEventListener("mouseup", this.onMouseUp);
      el.removeEventListener("mousemove", this.onMouseMove);
      el.removeEventListener("contextmenu", this.onContext);
      el.removeEventListener("auxclick", this.onContext);
    }
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.releaseAll();
    this.exitLock();
  }

  /** a match is running and nothing is covering the arena */
  setActive(on: boolean) {
    if (this.active === on) return;
    this.active = on;
    if (!on) {
      this.releaseAll();
      this.exitLock();
    }
  }

  /** the player changed the method in settings */
  refresh() {
    if (this.hooks.settings().controlMode !== "kbm") this.exitLock();
    this.emit(true);
  }

  /* ---------------- pointer lock ---------------- */
  requestLock() {
    const el = this.el;
    if (!el || this.locked) return;
    const any = el as HTMLElement & { requestPointerLock?: (o?: { unadjustedMovement?: boolean }) => Promise<void> | void };
    try {
      const r = any.requestPointerLock?.();
      if (r && typeof (r as Promise<void>).catch === "function") (r as Promise<void>).catch(() => {});
    } catch {
      /* the browser said no — the mouse simply stays a cursor */
    }
  }

  exitLock() {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  get isLocked() {
    return this.locked;
  }

  private onLockChange = () => {
    this.locked = document.pointerLockElement === this.el;
    if (this.locked) this.missLock = 0;
    if (!this.locked) this.releaseAll();
    this.emit(true);
  };

  /* ---------------- keyboard ---------------- */
  private typing(e: Event) {
    const t = e.target as HTMLElement | null;
    const tag = t?.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t?.isContentEditable === true;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.typing(e)) return;
    const settings = this.hooks.settings();
    const action = actionForCode(settings, e.code);
    if (!action) return;
    /* never let the browser scroll, quick-find (Tab), or leave fullscreen mid-match.
       outside of a match the keys stay ordinary so menus keep their keyboard access */
    if (this.active) e.preventDefault();
    if (e.repeat) return;
    this.held.add(e.code);
    if (!this.active) {
      if (action === "pause") this.hooks.command("pause", "down");
      return;
    }
    if (MOVE_ACTIONS.includes(action) || action === "sprint" || action === "crouch") this.pushMove();
    this.hooks.command(action, "down");
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const action = actionForCode(this.hooks.settings(), e.code);
    this.held.delete(e.code);
    if (!action) return;
    if (MOVE_ACTIONS.includes(action) || action === "sprint" || action === "crouch") this.pushMove();
    if (this.active) this.hooks.command(action, "up");
  };

  /* ---------------- mouse ---------------- */
  private onMouseDown = (e: MouseEvent) => {
    if (this.typing(e)) return;
    const settings = this.hooks.settings();
    if (settings.controlMode !== "kbm") return;
    if (!this.active) return;
    e.preventDefault();
    if (!this.locked) {
      /* the first click only captures the mouse — it never fires a shot */
      if (this.missLock++ === 0) {
        this.drag = { x: e.clientX, y: e.clientY };
        this.hooks.wantLock?.();
        return;
      }
      /* no pointer lock here: drag-look takes over, buttons work as usual */
      this.drag = { x: e.clientX, y: e.clientY };
    }
    const action = actionForCode(settings, "Mouse" + e.button);
    if (action) this.hooks.command(action, "down");
  };

  private onMouseUp = (e: MouseEvent) => {
    this.drag = null;
    const action = actionForCode(this.hooks.settings(), "Mouse" + e.button);
    if (action && this.active) this.hooks.command(action, "up");
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.active) return;
    const settings = this.hooks.settings();
    if (settings.controlMode !== "kbm") return;
    const k = settings.mouseSense ?? 1;
    if (this.locked) {
      /* captured: raw movement, no stage rotation — the mouse is screen space */
      this.hooks.target()?.addLook(e.movementX * k, e.movementY * k);
      return;
    }
    /* fallback for browsers/WebViews without Pointer Lock: hold a button and drag */
    if (!this.drag || !(e.buttons & 3)) return;
    const dx = e.clientX - this.drag.x;
    const dy = e.clientY - this.drag.y;
    this.drag = { x: e.clientX, y: e.clientY };
    this.hooks.target()?.addLook(dx * k, dy * k);
  };

  private onContext = (e: Event) => {
    if (this.hooks.settings().controlMode === "kbm") e.preventDefault();
  };

  /* ---------------- gamepad ---------------- */
  private onPadChange = () => {
    this.readPad();
    this.emit(true);
  };

  private readPad(): Gamepad | null {
    const nav = navigator as Navigator & { getGamepads?: () => (Gamepad | null)[] };
    if (!nav.getGamepads) return null;
    let found: Gamepad | null = null;
    for (const p of nav.getGamepads()) if (p && p.connected) { found = p; break; }
    if (found !== this.pad) {
      this.pad = found;
      this.padName = found?.id ?? "";
      this.padPrev.clear();
    }
    return found;
  }

  /** pad buttons → commands; runs on every frame while a match is live */
  private pollPad() {
    const pad = this.pad;
    if (!pad) return;
    const settings = this.hooks.settings();
    if (settings.controlMode !== "gamepad") {
      /* idle in this mode: forget the pad so switching back starts clean */
      if (this.padPrev.size) this.padPrev.clear();
      return;
    }
    for (const a of INPUT_ACTIONS) {
      const menu = a === "pause" || a === "map";
      if (!this.active && !menu) continue;
      const idx = padOf(settings, a);
      const down = idx !== undefined && !!pad.buttons[idx]?.pressed;
      const was = this.padPrev.get(a) === true;
      if (down === was) continue;
      this.padPrev.set(a, down);
      this.hooks.command(a, down ? "down" : "up");
    }
  }

  /* ---------------- the shared frame tick ---------------- */
  private pushMove() {
    const settings = this.hooks.settings();
    const pad = settings.controlMode === "gamepad" ? this.pad : null;
    let x = 0;
    let y = 0;
    const down = (a: InputAction) => {
      const codes = [keyOf(settings, a), ...(settings.keyBind?.[a] ? [] : KEY_ALIASES.filter(([, act]) => act === a).map(([c]) => c))];
      return codes.some((c) => this.held.has(c));
    };
    if (down("moveF")) y += 1;
    if (down("moveB")) y -= 1;
    if (down("moveL")) x -= 1;
    if (down("moveR")) x += 1;
    if (pad) {
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      x += shape(ax);
      y -= shape(ay);
    }
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    this.hooks.target()?.setMove(x, y);
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    this.readPad();
    this.pollPad();
    if (!this.active) return;
    const settings = this.hooks.settings();
    /* pad look: integrated per frame so it feels the same at any refresh rate */
    if (settings.controlMode === "gamepad" && this.pad) {
      const rx = shape(this.pad.axes[2] ?? 0);
      const ry = shape(this.pad.axes[3] ?? 0);
      if (rx || ry) {
        const k = settings.padLook ?? 1;
        this.hooks.target()?.addLook(rx * PAD_LOOK_X * k * dt, ry * PAD_LOOK_Y * k * dt);
      }
      this.pushMove();
    }
    this.emit(false);
  };

  /* ---------------- helpers ---------------- */
  /** drops every held command so nothing stays stuck when a menu opens */
  private releaseAll() {
    for (const code of this.held) {
      const action = actionForCode(this.hooks.settings(), code);
      if (action) this.hooks.command(action, "up");
    }
    this.held.clear();
    for (const [a, down] of this.padPrev) if (down) this.hooks.command(a, "up");
    this.padPrev.clear();
    this.hooks.target()?.setMove(0, 0);
    this.hooks.target()?.setSprint(false);
  }

  private onBlur = () => {
    this.releaseAll();
    this.exitLock();
  };

  private emit(force: boolean) {
    const settings = this.hooks.settings();
    const next: InputStatus = { mode: settings.controlMode ?? "touch", pad: this.pad ? this.padName || "gamepad" : null, padId: this.padName, locked: this.locked };
    const sig = next.mode + "|" + next.pad + "|" + next.locked;
    if (!force && sig === this.lastStatus) return;
    this.lastStatus = sig;
    this.hooks.status?.(next);
  }
}

/** remap capture: waits for the next key or mouse button */
export function captureKey(cb: (code: string) => void): () => void {
  const onKey = (e: KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    off();
    cb(e.code);
  };
  const onMouse = (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    off();
    cb("Mouse" + e.button);
  };
  const off = () => {
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("mousedown", onMouse, true);
  };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("mousedown", onMouse, true);
  return off;
}
