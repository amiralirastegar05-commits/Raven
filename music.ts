/* Menu music: the shipped track, or a file the player picks from their own
   device. One <audio> element, always around a quarter volume, paused the
   moment the match starts. */

import menuTrack from "./assets/music/menu.mp3";

/** quiet on purpose: the track sits under the clicks, never over them */
export const MENU_MUSIC_VOLUME = 0.24;

export type MusicSource = "default" | "device";

let el: HTMLAudioElement | null = null;
let deviceUrl: string | null = null;
let deviceName = "";
let source: MusicSource = "default";
/** the menu layer is on screen */
let menuOn = false;
/** the player's lobby-music switch (night.music) */
let enabled = true;
let gestureWired = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((cb) => cb());
}

export function subscribeMusic(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function audio(): HTMLAudioElement | null {
  if (el) return el;
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  el = new Audio();
  el.loop = true;
  el.preload = "auto";
  el.volume = MENU_MUSIC_VOLUME;
  el.addEventListener("playing", emit);
  el.addEventListener("pause", emit);
  return el;
}

function target(): string {
  return source === "device" && deviceUrl ? deviceUrl : menuTrack;
}

/** browsers block autoplay until the player touches something: wait for that tap */
function armGesture() {
  if (gestureWired || typeof window === "undefined") return;
  gestureWired = true;
  const retry = () => {
    gestureWired = false;
    window.removeEventListener("pointerdown", retry);
    window.removeEventListener("keydown", retry);
    sync();
  };
  window.addEventListener("pointerdown", retry);
  window.addEventListener("keydown", retry);
}

function sync() {
  const a = audio();
  if (!a) return;
  const src = target();
  if (a.dataset.src !== src) {
    a.dataset.src = src;
    a.src = src;
  }
  if (!menuOn || !enabled) {
    if (!a.paused) a.pause();
    else emit();
    return;
  }
  a.volume = MENU_MUSIC_VOLUME;
  const started = a.play();
  if (started && typeof started.catch === "function") started.catch(() => armGesture());
}

/** called by the menu layer: play while it is up, stop in a match */
export function menuMusic(active: boolean, on: boolean) {
  menuOn = active;
  enabled = on;
  sync();
}

/** play a file the player chose from their phone, stick or downloads folder */
export function pickDeviceMusic(file: File): boolean {
  if (!file || !/^audio\//.test(file.type || "") && !/\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(file.name)) return false;
  clearDeviceMusic(false);
  deviceUrl = URL.createObjectURL(file);
  deviceName = file.name.replace(/\.[^.]+$/, "").slice(0, 40);
  source = "device";
  sync();
  emit();
  return true;
}

/** back to the shipped track */
export function clearDeviceMusic(notify = true) {
  if (deviceUrl) URL.revokeObjectURL(deviceUrl);
  deviceUrl = null;
  deviceName = "";
  source = "default";
  if (notify) {
    sync();
    emit();
  }
}

/** true while the real track is audible (used to keep the old synth as fallback) */
export function menuTrackPlaying(): boolean {
  return !!el && !el.paused && !el.error;
}

export function musicSnapshot(): { source: MusicSource; name: string; playing: boolean; enabled: boolean } {
  return {
    source,
    name: deviceName,
    playing: !!el && !el.paused,
    enabled,
  };
}
