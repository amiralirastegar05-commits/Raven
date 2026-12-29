/* ------------------------------------------------------------------ */
/* device capability probe                                             */
/* ------------------------------------------------------------------ */
/* Low-end Android phones pay for every blur, shadow and particle, so   */
/* the heavy decorative layers ask this module before they switch on.  */
/* ------------------------------------------------------------------ */

type Nav = Navigator & {
  deviceMemory?: number;
  hardwareConcurrency?: number;
};

function probe(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const nav = navigator as Nav;
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;
  if (mem <= 2) return true;
  if (cores <= 4 && mem <= 3) return true;
  if (/Android/i.test(nav.userAgent) && cores <= 4) return true;
  return false;
}

export const LOW_END = probe();

/** a finger is the primary pointer: phones and tablets, not desktops */
export const TOUCH =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(pointer: coarse)").matches
    : false;

export const REDUCED_MOTION =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
    : false;
