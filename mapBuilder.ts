import {inlays,relief,paintSurface} from "./Scenic";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AABB } from "./world";

export type TexKind =
  | "tile"
  | "plain"
  | "windows"
  | "grid"
  | "stripes"
  | "metal"
  | "sand"
  | "none"
  | "brick"
  | "planks"
  | "rock"
  | "carpet";

export interface MatSpec {
  color: string;
  tex?: TexKind;
  tile?: number;
  rough?: number;
  metal?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  additive?: boolean;
  /** tangent-space normal depth, 1 = subtle relief, 0 = flat */
  relief?: number;
  /** mirror-like env reflection (wet asphalt, glass, ice) */
  reflect?: number;
  /** tint applied to the reflection itself */
  sheen?: string;
}

export interface BoxSpec {
  x: number; y: number; z: number; w: number; h: number; d: number;
  mat: string;
  solid: boolean;
  cast: boolean;
  preview: boolean;
}

export interface LightSpec {
  color: string;
  intensity: number;
  x: number; y: number; z: number;
  distance: number;
  decay: number;
}

export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ */
/* procedural textures                                                 */
/* ------------------------------------------------------------------ */
interface TexSet {
  map: THREE.CanvasTexture;
  emissive?: THREE.CanvasTexture;
  normal?: THREE.CanvasTexture;
}

/** push a hex colour a little towards a saturated, bright cartoon palette */
export function boostHex(hex: string, satMul = 1.22, lightMul = 1.06): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hex;
  const int = parseInt(m[1], 16);
  let r = ((int >> 16) & 255) / 255;
  let g = ((int >> 8) & 255) / 255;
  let b = (int & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  // neutral greys stay neutral, everything else gets punchier but never darker
  const s2 = s < 0.05 ? s : Math.min(1, s * satMul);
  const l2 = Math.min(1, l * lightMul);
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  let r2 = l2;
  let g2 = l2;
  let b2 = l2;
  if (s2 > 0) {
    const q = l2 < 0.5 ? l2 * (1 + s2) : l2 + s2 - l2 * s2;
    const p = 2 * l2 - q;
    r2 = hue2rgb(p, q, h + 1 / 3);
    g2 = hue2rgb(p, q, h);
    b2 = hue2rgb(p, q, h - 1 / 3);
  }
  const to = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  return `#${((1 << 24) + (to(r2) << 16) + (to(g2) << 8) + to(b2)).toString(16).slice(1)}`;
}

function mkTex(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d")!;
  draw(ctx, size);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

function makeTexSet(kind: TexKind): TexSet | null {
  const set = makeColorSet(kind);
  if (set) set.normal = makeNormalMap(kind) ?? undefined;
  return set;
}

/** draw a grayscale height field, then convert it to a tangent-space normal map */
function normalTexture(size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, strength = 2.2): THREE.CanvasTexture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const ctx = cv.getContext("2d")!;
  draw(ctx, size);
  const src = ctx.getImageData(0, 0, size, size).data;
  const h = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) h[i] = src[i * 4] / 255;
  const out = document.createElement("canvas");
  out.width = out.height = size;
  const octx = out.getContext("2d")!;
  const img = octx.createImageData(size, size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      // normalise (dx, dy, 1)
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      img.data[i + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      img.data[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(out);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  return t;
}

function makeNormalMap(kind: TexKind): THREE.CanvasTexture | null {
  const rnd = mulberry32(kind.charCodeAt(0) * 613 + 7);
  switch (kind) {
    case "tile":
      return normalTexture(128, (c, s) => {
        const n = 4, cs = s / n;
        c.fillStyle = "#000";
        c.fillRect(0, 0, s, s);
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const g = c.createLinearGradient(i * cs, j * cs, (i + 1) * cs, (j + 1) * cs);
            g.addColorStop(0, "#9a9a9a");
            g.addColorStop(0.5, "#d8d8d8");
            g.addColorStop(1, "#8a8a8a");
            c.fillStyle = g;
            c.fillRect(i * cs + 1.5, j * cs + 1.5, cs - 3, cs - 3);
          }
      });
    case "metal":
      return normalTexture(128, (c, s) => {
        c.fillStyle = "#808080";
        c.fillRect(0, 0, s, s);
        for (let i = 0; i < s; i += 16) {
          c.fillStyle = "#3a3a3a";
          c.fillRect(i, 0, 2.5, s);
          c.fillStyle = "#bdbdbd";
          c.fillRect(i + 2.5, 0, 3, s);
        }
        for (let k = 0; k < 120; k++) {
          c.fillStyle = rnd() > 0.5 ? "#9a9a9a" : "#6c6c6c";
          c.beginPath();
          c.arc(rnd() * s, rnd() * s, 1.1, 0, 7);
          c.fill();
        }
      });
    case "windows":
      return normalTexture(128, (c, s) => {
        const cols = 2, rows = 2, cw = s / cols, ch = s / rows, frame = s * 0.055;
        c.fillStyle = "#dcdcdc";
        c.fillRect(0, 0, s, s);
        for (let i = 0; i < cols; i++)
          for (let j = 0; j < rows; j++) {
            c.fillStyle = "#2e2e2e";
            c.fillRect(i * cw + frame, j * ch + frame, cw - frame * 2, ch - frame * 2);
            c.fillStyle = "#8a8a8a";
            c.fillRect(i * cw + frame, j * ch + frame, cw - frame * 2, 3);
          }
      });
    case "grid":
      return normalTexture(128, (c, s) => {
        c.fillStyle = "#6a6a6a";
        c.fillRect(0, 0, s, s);
        c.fillStyle = "#dcdcdc";
        c.fillRect(0, 0, s, 4);
        c.fillRect(0, 0, 4, s);
        c.fillStyle = "#5a5a5a";
        c.fillRect(0, s / 2, s, 2);
        c.fillRect(s / 2, 0, 2, s);
      });
    case "brick":
      return normalTexture(128, (c, s) => {
        const bh = s / 6, bw = s / 3;
        c.fillStyle = "#303030";
        c.fillRect(0, 0, s, s);
        for (let r = 0; r < 6; r++)
          for (let i = -1; i < 4; i++) {
            const off = (r % 2) * (bw / 2);
            const g = c.createLinearGradient(0, r * bh, 0, (r + 1) * bh);
            g.addColorStop(0, "#a8a8a8");
            g.addColorStop(1, "#dedede");
            c.fillStyle = g;
            c.fillRect(i * bw + off + 1.5, r * bh + 1.5, bw - 3, bh - 3);
          }
      });
    case "planks":
      return normalTexture(128, (c, s) => {
        c.fillStyle = "#c8c8c8";
        c.fillRect(0, 0, s, s);
        for (let i = 0; i < 4; i++) {
          c.fillStyle = "#3c3c3c";
          c.fillRect(0, (i * s) / 4, s, 3);
        }
        for (let k = 0; k < 70; k++) {
          c.fillStyle = `rgba(120,120,120,${0.2 + rnd() * 0.3})`;
          c.fillRect(rnd() * s, rnd() * s, 8 + rnd() * 30, 1);
        }
      });
    case "rock":
      return normalTexture(128, (c, s) => {
        c.fillStyle = "#808080";
        c.fillRect(0, 0, s, s);
        for (let k = 0; k < 90; k++) {
          const g = c.createRadialGradient(rnd() * s, rnd() * s, 0, rnd() * s, rnd() * s, 4 + rnd() * 14);
          g.addColorStop(0, "rgba(255,255,255,0.55)");
          g.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = g;
          c.fillRect(0, 0, s, s);
        }
      });
    case "sand":
      return normalTexture(64, (c, s) => {
        c.fillStyle = "#909090";
        c.fillRect(0, 0, s, s);
        for (let k = 0; k < 240; k++) {
          c.fillStyle = rnd() > 0.5 ? "#b4b4b4" : "#6c6c6c";
          c.fillRect(rnd() * s, rnd() * s, 2, 1.4);
        }
      }, 1.4);
    case "carpet":
      return normalTexture(64, (c, s) => {
        c.fillStyle = "#8c8c8c";
        c.fillRect(0, 0, s, s);
        for (let k = 0; k < 500; k++) {
          c.fillStyle = rnd() > 0.5 ? "#a8a8a8" : "#707070";
          c.fillRect(rnd() * s, rnd() * s, 1.6, 1.6);
        }
      }, 1.1);
    case "plain":
      return normalTexture(64, (c, s) => {
        c.fillStyle = "#808080";
        c.fillRect(0, 0, s, s);
        for (let k = 0; k < 300; k++) {
          c.fillStyle = rnd() > 0.5 ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.10)";
          c.fillRect(rnd() * s, rnd() * s, 3, 3);
        }
      }, 0.7);
    default:
      return null;
  }
}

function makeColorSet(kind: TexKind): TexSet | null {
  const rnd = mulberry32(kind.length * 977 + 13);
  switch (kind) {
    case "tile":
      return {
        map: mkTex(64, (c, s) => {
          const n = 4;
          const cs = s / n;
          for (let i = 0; i < n; i++)
            for (let j = 0; j < n; j++) {
              const v = 228 + Math.floor(rnd() * 27);
              c.fillStyle = `rgb(${v},${v},${v})`;
              c.fillRect(i * cs, j * cs, cs, cs);
              c.fillStyle = "rgba(0,0,0,0.16)";
              c.fillRect(i * cs, j * cs, cs, 1.5);
              c.fillRect(i * cs, j * cs, 1.5, cs);
              c.fillStyle = "rgba(255,255,255,0.18)";
              c.fillRect(i * cs + 1.5, j * cs + 1.5, cs - 1.5, 1);
            }
        }),
      };
    case "plain":
      return {
        map: mkTex(32, (c, s) => {
          for (let i = 0; i < s / 4; i++)
            for (let j = 0; j < s / 4; j++) {
              const v = 232 + Math.floor(rnd() * 24);
              c.fillStyle = `rgb(${v},${v},${v})`;
              c.fillRect(i * 4, j * 4, 4, 4);
            }
        }),
      };
    case "sand":
      return {
        map: mkTex(64, (c, s) => {
          for (let i = 0; i < s / 4; i++)
            for (let j = 0; j < s / 4; j++) {
              const v = 214 + Math.floor(rnd() * 41);
              c.fillStyle = `rgb(${v},${v},${v})`;
              c.fillRect(i * 4, j * 4, 4, 4);
            }
          c.fillStyle = "rgba(0,0,0,0.05)";
          for (let j = 0; j < s; j += 8) c.fillRect(0, j, s, 2);
        }),
      };
    case "metal":
      return {
        map: mkTex(64, (c, s) => {
          for (let i = 0; i < s; i += 8) {
            c.fillStyle = "rgb(250,250,250)";
            c.fillRect(i, 0, 8, s);
            const g = c.createLinearGradient(i, 0, i + 8, 0);
            g.addColorStop(0, "rgba(0,0,0,0.28)");
            g.addColorStop(0.5, "rgba(0,0,0,0)");
            g.addColorStop(1, "rgba(0,0,0,0.2)");
            c.fillStyle = g;
            c.fillRect(i, 0, 8, s);
          }
          for (let k = 0; k < 90; k++) {
            c.fillStyle = `rgba(0,0,0,${rnd() * 0.08})`;
            c.fillRect(rnd() * s, rnd() * s, 2, 2);
          }
          c.fillStyle = "rgba(0,0,0,0.25)";
          c.fillRect(0, 0, s, 2);
          c.fillRect(0, s / 2, s, 1);
        }),
      };
    case "stripes":
      return {
        map: mkTex(64, (c, s) => {
          c.fillStyle = "#f4c20d";
          c.fillRect(0, 0, s, s);
          c.fillStyle = "#15171b";
          for (let k = -s; k < s * 2; k += 32) {
            c.beginPath();
            c.moveTo(k, s);
            c.lineTo(k + 16, s);
            c.lineTo(k + 16 + s, 0);
            c.lineTo(k + s, 0);
            c.closePath();
            c.fill();
          }
        }),
      };
    case "windows": {
      /* modern curtain wall: dark mullion grid, cool glass, and only a few
         warm offices lit. Quiet up close, readable as a skyline from afar. */
      const lit: boolean[] = [];
      for (let i = 0; i < 9; i++) lit.push(rnd() < 0.17);
      const cols = 2, rows = 2;
      const wins = (c: CanvasRenderingContext2D, mode: "map" | "emi", s: number) => {
        if (mode === "map") {
          c.fillStyle = "#9aa4ae";
          c.fillRect(0, 0, s, s);
        } else {
          c.fillStyle = "#000";
          c.fillRect(0, 0, s, s);
        }
        const cw = s / cols, ch = s / rows;
        const frame = s * 0.055;
        for (let i = 0; i < cols; i++)
          for (let j = 0; j < rows; j++) {
            const on = lit[(i + j * cols) % lit.length];
            const x = i * cw + frame, y = j * ch + frame;
            const w = cw - frame * 2, h = ch - frame * 2;
            if (mode === "map") {
              // glass with a soft sky reflection sliding across it
              c.fillStyle = on ? "#cfc0a2" : "#4f6577";
              c.fillRect(x, y, w, h);
              const g = c.createLinearGradient(x, y, x + w, y + h);
              g.addColorStop(0, on ? "rgba(255,246,222,0.55)" : "rgba(168,206,238,0.55)");
              g.addColorStop(0.42, "rgba(255,255,255,0.08)");
              g.addColorStop(1, on ? "rgba(190,168,120,0.22)" : "rgba(18,32,48,0.42)");
              c.fillStyle = g;
              c.fillRect(x, y, w, h);
              // ceiling line inside the pane
              c.fillStyle = "rgba(0,0,0,0.16)";
              c.fillRect(x, y, w, 2);
            } else if (on) {
              c.fillStyle = "#f4dfb2";
              c.fillRect(x, y, w, h);
            }
          }
      };
      return { map: mkTex(128, (c, s) => wins(c, "map", s)), emissive: mkTex(128, (c, s) => wins(c, "emi", s)) };
    }
    case "grid":
      return {
        map: mkTex(128, (c, s) => {
          c.fillStyle = "#0a0f22";
          c.fillRect(0, 0, s, s);
          c.fillStyle = "#0e1630";
          c.fillRect(0, 0, s / 2, s / 2);
          c.fillRect(s / 2, s / 2, s / 2, s / 2);
          c.fillStyle = "#1c3a66";
          c.fillRect(0, 0, s, 2);
          c.fillRect(0, 0, 2, s);
          c.fillRect(0, s / 2, s, 1);
          c.fillRect(s / 2, 0, 1, s);
        }),
        emissive: mkTex(128, (c, s) => {
          c.fillStyle = "#000";
          c.fillRect(0, 0, s, s);
          c.fillStyle = "#ffffff";
          c.fillRect(0, 0, s, 3);
          c.fillRect(0, 0, 3, s);
          c.fillStyle = "#4a5a80";
          c.fillRect(0, s / 2, s, 1);
          c.fillRect(s / 2, 0, 1, s);
        }),
      };
    case "brick":
      return {
        map: mkTex(128, (c, s) => {
          const bh = s / 6, bw = s / 3;
          c.fillStyle = "#cfc7ba";
          c.fillRect(0, 0, s, s);
          for (let r = 0; r < 6; r++)
            for (let i = -1; i < 4; i++) {
              const off = (r % 2) * (bw / 2);
              const v = 208 + Math.floor(rnd() * 40);
              c.fillStyle = `rgb(${v},${v - 8},${v - 18})`;
              c.fillRect(i * bw + off + 1.5, r * bh + 1.5, bw - 3, bh - 3);
              c.fillStyle = "rgba(0,0,0,0.07)";
              c.fillRect(i * bw + off + 1.5, r * bh + 1.5, bw - 3, 2);
            }
        }),
      };
    case "planks":
      return {
        map: mkTex(128, (c, s) => {
          for (let i = 0; i < 4; i++) {
            const v = 205 + Math.floor(rnd() * 40);
            c.fillStyle = `rgb(${v},${v - 10},${v - 26})`;
            c.fillRect(0, (i * s) / 4, s, s / 4);
            c.fillStyle = "rgba(0,0,0,0.22)";
            c.fillRect(0, (i * s) / 4, s, 2.5);
          }
          for (let k = 0; k < 90; k++) {
            c.fillStyle = `rgba(90,70,50,${rnd() * 0.12})`;
            c.fillRect(rnd() * s, rnd() * s, 8 + rnd() * 26, 1);
          }
        }),
      };
    case "rock":
      return {
        map: mkTex(128, (c, s) => {
          c.fillStyle = "#8e8c88";
          c.fillRect(0, 0, s, s);
          for (let k = 0; k < 80; k++) {
            const g = c.createRadialGradient(rnd() * s, rnd() * s, 0, rnd() * s, rnd() * s, 5 + rnd() * 16);
            g.addColorStop(0, `rgba(255,255,255,${0.05 + rnd() * 0.12})`);
            g.addColorStop(1, "rgba(0,0,0,0.08)");
            c.fillStyle = g;
            c.fillRect(0, 0, s, s);
          }
        }),
      };
    case "carpet":
      return {
        map: mkTex(64, (c, s) => {
          c.fillStyle = "#b9b4ac";
          c.fillRect(0, 0, s, s);
          for (let k = 0; k < 700; k++) {
            const v = 190 + Math.floor(rnd() * 55);
            c.fillStyle = `rgba(${v},${v - 3},${v - 8},0.75)`;
            c.fillRect(rnd() * s, rnd() * s, 1.8, 1.8);
          }
        }),
      };
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* builder                                                             */
/* ------------------------------------------------------------------ */
export interface BuiltMap {
  group: THREE.Group;
  solids: AABB[];
  bounds: { x0: number; x1: number; z0: number; z1: number };
  lights: LightSpec[];
  dispose: () => void;
}

export class MapBuilder {
  mats: Record<string, MatSpec> = {};
  boxes: BoxSpec[] = [];
  lights: LightSpec[] = [];
  post: Array<(g: THREE.Group) => void> = [];
  rng: () => number;
  hx = 36;
  hz = 36;

  constructor(seed = 1) {
    this.rng = mulberry32(seed);
  }

  size(hx: number, hz: number) {
    this.hx = hx;
    this.hz = hz;
  }

  mat(name: string, spec: MatSpec) {
    // every map shares one palette pass: a touch more saturation + brightness
    this.mats[name] = spec.tex === "none" && spec.emissive
      ? spec
      : { ...spec, color: boostHex(spec.color) };
  }

  /** (x,z) is the centre, y is the BOTTOM of the box */
  box(x: number, y: number, z: number, w: number, h: number, d: number, mat: string, o: { solid?: boolean; cast?: boolean; preview?: boolean } = {}) {
    this.boxes.push({ x, y, z, w, h, d, mat, solid: o.solid ?? true, cast: o.cast ?? true, preview: o.preview ?? true });
  }

  deco(x: number, y: number, z: number, w: number, h: number, d: number, mat: string, cast = false) {
    this.box(x, y, z, w, h, d, mat, { solid: false, cast, preview: false });
  }

  floor(mat: string, extra = 4) {
    this.box(0, -2, 0, this.hx * 2 + extra * 2, 2, this.hz * 2 + extra * 2, mat);
  }

  /** ascending staircase. start = low-end edge. dir = direction of ascent */
  stairs(sx: number, sz: number, dir: "px" | "nx" | "pz" | "nz", width: number, steps: number, rise: number, run: number, mat: string, y0 = 0) {
    for (let i = 0; i < steps; i++) {
      const off = (i + 0.5) * run;
      const h = rise * (i + 1);
      if (dir === "px") this.box(sx + off, y0, sz, run, h, width, mat);
      else if (dir === "nx") this.box(sx - off, y0, sz, run, h, width, mat);
      else if (dir === "pz") this.box(sx, y0, sz + off, width, h, run, mat);
      else this.box(sx, y0, sz - off, width, h, run, mat);
    }
  }

  pillar(x: number, z: number, s: number, h: number, mat: string, y = 0) {
    this.box(x, y, z, s, h, s, mat);
  }

  /** rectangle wall between two axis-aligned points */
  wall(x0: number, z0: number, x1: number, z1: number, thick: number, h: number, mat: string, y = 0) {
    const cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2;
    const w = Math.abs(x1 - x0) + (z0 === z1 ? 0 : thick);
    const d = Math.abs(z1 - z0) + (x0 === x1 ? 0 : thick);
    this.box(cx, y, cz, z0 === z1 ? w : thick, h, x0 === x1 ? d : thick, mat);
  }

  perimeter(thick: number, minH: number, maxH: number, mats: string[], seg = 6) {
    const { hx, hz, rng } = this;
    const pick = () => mats[Math.floor(rng() * mats.length)];
    for (let x = -hx; x < hx - 0.01; x += seg) {
      const w = Math.min(seg, hx - x);
      this.box(x + w / 2, 0, -hz - thick / 2, w, minH + rng() * (maxH - minH), thick, pick());
      this.box(x + w / 2, 0, hz + thick / 2, w, minH + rng() * (maxH - minH), thick, pick());
    }
    for (let z = -hz - thick; z < hz + thick - 0.01; z += seg) {
      const d = Math.min(seg, hz + thick - z);
      this.box(-hx - thick / 2, 0, z + d / 2, thick, minH + rng() * (maxH - minH), d, pick());
      this.box(hx + thick / 2, 0, z + d / 2, thick, minH + rng() * (maxH - minH), d, pick());
    }
  }

  neonMat(color: string): string {
    const n = "neon:" + color;
    if (!this.mats[n]) this.mats[n] = { color: "#000000", emissive: color, emissiveIntensity: 2.4, tex: "none", rough: 0.4 };
    return n;
  }
  haloMat(color: string): string {
    const n = "halo:" + color;
    if (!this.mats[n]) this.mats[n] = { color, additive: true, opacity: 0.2, tex: "none" };
    return n;
  }
  /** glowing strip with fake bloom halo */
  neon(x: number, y: number, z: number, w: number, h: number, d: number, color: string, solid = false) {
    this.box(x, y, z, w, h, d, this.neonMat(color), { solid, cast: false, preview: false });
    const g = 0.22;
    this.box(x, y - g / 2, z, w + g, h + g, d + g, this.haloMat(color), { solid: false, cast: false, preview: false });
  }

  light(color: string, intensity: number, x: number, y: number, z: number, distance = 40, decay = 1.6) {
    this.lights.push({ color, intensity, x, y, z, distance, decay });
  }

  /* ------------------------------------------------------------------ */
  /* detail props — every map inherits these, so the whole game gains    */
  /* depth without touching individual map code                          */
  /* ------------------------------------------------------------------ */

  private internal(name: string, spec: MatSpec) {
    const key = "_" + name;
    if (!this.mats[key]) this.mats[key] = spec;
    return key;
  }

  /** mirror finish: puddles, wet asphalt, polished floors */
  wet(x: number, z: number, w: number, d: number, y = 0.028) {
    const m = this.internal("puddle", {
      color: "#0b1a28", tex: "none", rough: 0.05, metal: 0.92, reflect: 2.6, opacity: 0.82,
    });
    this.deco(x, y, z, w, 0.012, d, m);
    const sheen = this.haloMat("#9fdcff");
    this.deco(x, y + 0.008, z, w * 1.02, 0.004, d * 1.02, sheen);
  }

  /** hanging cable between two points, with a catenary sag */
  cable(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, sag = 1.4, segs = 7) {
    const m = this.internal("wire", { color: "#1b2028", tex: "none", rough: 0.55, metal: 0.4 });
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs, t1 = (i + 1) / segs;
      const tm = (t0 + t1) / 2;
      const x = x0 + (x1 - x0) * tm;
      const z = z0 + (z1 - z0) * tm;
      const y = y0 + (y1 - y0) * tm - sag * Math.sin(Math.PI * tm);
      const dx = (x1 - x0) / segs, dz = (z1 - z0) / segs, dy = ((y1 - y0) / segs) - sag * (Math.cos(Math.PI * t1) - Math.cos(Math.PI * t0)) / 2;
      const len = Math.hypot(dx, dz);
      if (Math.abs(dx) >= Math.abs(dz)) this.deco(x, y + dy / 2, z, len * 1.04, 0.07, 0.07, m);
      else this.deco(x, y + dy / 2, z, 0.07, 0.07, len * 1.04, m);
    }
  }

  /** industrial barrel with rims */
  barrel(x: number, z: number, color = "#4f7a92", y = 0) {
    const body = this.internal("barrel" + color, { color, tex: "metal", tile: 1.4, rough: 0.45, metal: 0.55 });
    const rim = this.internal("rim", { color: "#c9d3dc", tex: "metal", tile: 1, rough: 0.35, metal: 0.8 });
    this.box(x, y, z, 0.92, 1.16, 0.92, body);
    for (const yy of [0.18, 0.58, 0.98]) this.deco(x, y + yy, z, 0.96, 0.06, 0.96, rim);
    this.deco(x, y + 1.17, z, 0.78, 0.04, 0.78, rim);
  }

  /** stacked tyres — soft cover that reads as a prop from any angle */
  tyres(x: number, z: number, count = 4) {
    const m = this.internal("tire", { color: "#15181e", tex: "plain", rough: 0.95, metal: 0 });
    for (let i = 0; i < count; i++) {
      this.box(x, i * 0.26, z, 1.02, 0.26, 0.72, m, { solid: i === 0 });
      this.deco(x, i * 0.26 + 0.12, z, 0.5, 0.14, 0.36, m);
    }
  }

  /** row of sandbags along an axis */
  sandbags(x: number, z: number, len = 2.6, axis: "x" | "z" = "x") {
    const m = this.internal("sandbag", { color: "#8a7c5c", tex: "sand", tile: 1.2, rough: 0.95 });
    const n = Math.max(2, Math.round(len / 0.62));
    for (let row = 0; row < 2; row++)
      for (let i = 0; i < n; i++) {
        const t = (i - (n - 1) / 2) * 0.62 + (row ? 0.31 : 0);
        const px = axis === "x" ? x + t : x;
        const pz = axis === "x" ? z : z + t;
        this.box(px, row * 0.26, pz, axis === "x" ? 0.58 : 0.5, 0.26, axis === "x" ? 0.5 : 0.58, m, { solid: row === 0 && i === 0 });
      }
  }

  /** lit shop / warning sign board */
  sign(x: number, y: number, z: number, w: number, h: number, color: string, axis: "x" | "z" = "x", board = "#141a22") {
    const b = this.internal("signboard" + board, { color: board, tex: "plain", rough: 0.5, metal: 0.3 });
    this.box(x, y, z, axis === "x" ? w : 0.16, h, axis === "x" ? 0.16 : w, b, { solid: false });
    const glow = this.neonMat(color);
    this.deco(x, y + h * 0.08, z, axis === "x" ? w * 0.9 : 0.19, h * 0.12, axis === "x" ? 0.19 : w * 0.9, glow);
    this.deco(x, y + h * 0.62, z, axis === "x" ? w * 0.62 : 0.19, h * 0.2, axis === "x" ? 0.19 : w * 0.62, glow);
  }

  /** rooftop antenna / mast with guy wires */
  antenna(x: number, y: number, z: number, h = 3.4) {
    const m = this.internal("mast", { color: "#8f9aa6", tex: "metal", tile: 1, rough: 0.35, metal: 0.75 });
    this.deco(x, y, z, 0.11, h, 0.11, m);
    for (let i = 0; i < 3; i++) this.deco(x, y + h * (0.45 + i * 0.16), z, 0.9 - i * 0.18, 0.06, 0.06, m);
    this.neon(x, y + h, z, 0.16, 0.16, 0.16, "#ff4d5e");
  }

  /** volumetric-ish light beam under a lamp */
  beam(x: number, y: number, z: number, radius: number, height: number, color: string, tilt = 0) {
    this.extra((g) => {
      const geo = new THREE.ConeGeometry(radius, height, 10, 1, true);
      geo.translate(0, -height / 2, 0);
      const mat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: true,
      });
      const cone = new THREE.Mesh(geo, mat);
      cone.position.set(x, y, z);
      cone.rotation.z = tilt;
      cone.frustumCulled = false;
      g.add(cone);
    });
  }

  /** low ground mist disc */
  mist(x: number, z: number, radius: number, color = "#cfe6ff", opacity = 0.1) {
    this.extra((g) => {
      const geo = new THREE.CircleGeometry(radius, 18);
      const mat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: true,
      });
      const m = new THREE.Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.06, z);
      g.add(m);
    });
  }

  /**
   * Ambient dressing: every map gets an atmosphere pass (cables, beams, mist,
   * barrels, planting) chosen by its theme, so the shared detail pass and the
   * map's own props read as one coherent place.
   */
  dress(style: "city" | "harbor" | "industrial" | "cyber" | "desert" | "jungle" | "ice" | "villa" | "none" = "none") {
    const r = this.rng;
    const span = () => (r() - 0.5) * this.hx * 1.7;
    const spanZ = () => (r() - 0.5) * this.hz * 1.7;
    const accent: Record<string, string> = {
      city: "#ffd39a", harbor: "#7fd8ff", industrial: "#ffbf6b", cyber: "#b06bff",
      desert: "#ffd9a0", jungle: "#8ff0a8", ice: "#bfeaff", villa: "#ffe8b8",
    };
    const col = accent[style] || "#cfe6ff";

    if (style === "none") return;

    // overhead cables: instantly makes an outdoor map feel lived in
    if (style === "city" || style === "harbor" || style === "industrial") {
      const n = style === "industrial" ? 10 : 7;
      for (let i = 0; i < n; i++) {
        const a: [number, number] = [span(), spanZ()];
        const b: [number, number] = [a[0] + (r() - 0.5) * 26, a[1] + (r() - 0.5) * 26];
        const y = 4.5 + r() * 5;
        this.cable(a[0], y, a[1], b[0], y + (r() - 0.5) * 1.4, b[1], 0.8 + r() * 1.4, 6);
      }
    }
    // street lamps with a volumetric cone
    if (style === "city" || style === "harbor" || style === "villa" || style === "cyber") {
      for (let i = 0; i < 3; i++) {
        const x = span(), z = spanZ();
        this.beam(x, 6.4, z, 2.4 + r() * 1.6, 6.4, style === "cyber" ? "#c98bff" : "#ffe0ad", (r() - 0.5) * 0.16);
      }
    }
    // ground fog patches
    const mistN = style === "jungle" || style === "ice" ? 8 : style === "desert" ? 4 : 6;
    for (let i = 0; i < mistN; i++)
      this.mist(span(), spanZ(), 5 + r() * 9, style === "desert" ? "#ffe3b0" : col, style === "jungle" ? 0.085 : 0.05);

    // loose props
    const propN = style === "industrial" || style === "harbor" ? 7 : 4;
    for (let i = 0; i < propN; i++) {
      const x = span(), z = spanZ();
      const pick = r();
      if (pick < 0.4) this.barrel(x, z, ["#4f7a92", "#8a5a3a", "#3f7a5a"][Math.floor(r() * 3)]);
      else if (pick < 0.65) this.tyres(x, z, 2 + Math.floor(r() * 3));
      else if (pick < 0.85) this.sandbags(x, z, 1.8 + r() * 2, r() < 0.5 ? "x" : "z");
      else this.bush(x, z, 0.9 + r() * 0.6, style === "villa" ? "leaf" : "leaf");
    }
    // extra wet ground on harbour decks and icy floors
    if (style === "harbor" || style === "ice" || style === "city") {
      for (let i = 0; i < 8; i++) this.wet(span(), spanZ(), 1.4 + r() * 4, 1.2 + r() * 3);
    }
    // neon signage for the cyber district
    if (style === "cyber") {
      for (let i = 0; i < 6; i++) {
        const x = span(), z = spanZ();
        this.sign(x, 2.4 + r() * 3.4, z, 1.6 + r() * 2.4, 0.9 + r() * 1.1,
          ["#ff4d9d", "#39d7e8", "#b06bff", "#ffe45c"][Math.floor(r() * 4)], r() < 0.5 ? "x" : "z");
      }
    }
  }

  /** leafy bush cluster */
  bush(x: number, z: number, s = 1, mat = "leaf") {
    const m = this.mats[mat] ? mat : this.internal("leaf", { color: "#3f7a3a", tex: "rock", tile: 1.6, rough: 0.9 });
    this.box(x, 0, z, s * 1.5, s * 1.1, s * 1.4, m, { solid: s > 0.9 });
    this.box(x + s * 0.5, s * 0.35, z - s * 0.3, s * 1.1, s * 0.9, s * 1.0, m, { solid: false });
    this.box(x - s * 0.45, s * 0.22, z + s * 0.35, s * 0.9, s * 0.8, s * 0.9, m, { solid: false });
  }

  extra(fn: (g: THREE.Group) => void) {
    this.post.push(fn);
  }

  /* ---------- derived data ---------- */
  solidsAABB(): AABB[] {
    return this.boxes
      .filter((b) => b.solid)
      .map((b) => ({
        minX: b.x - b.w / 2, maxX: b.x + b.w / 2,
        minY: b.y, maxY: b.y + b.h,
        minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2,
      }));
  }

  build(id=""): BuiltMap {
    inlays(this,id);
    // Ground contact shadows on existing architecture. Batch them by material.
    this.mat("_ao",{color:"#293a54",tex:"none",opacity:.15});
    this.mat("_edge",{color:"#e1dabc",tex:"metal",tile:4,rough:.55});
    this.mat("_foot",{color:"#293a49",tex:"metal",tile:3,rough:.82});
    const original=this.boxes.length;
    for(let i=0;i<original;i++){
      const o=this.boxes[i];
      if(!o.solid||o.y<-.02||o.y>.12||o.h<.85||o.w>32||o.d>32)continue;
      if(this.hx<180 && o.h>=2.1&&o.w>=1.8&&o.d>=1.4&&o.w<22){
        for(const z of [-1,1]){
          const edge=o.z+z*(o.d*.5+.013);
          this.deco(o.x,o.h-.19,edge,o.w+.09,.072,.089,"_edge");
          this.deco(o.x,.04,edge,o.w+.035,.24,.055,"_foot");
          this.deco(o.x-o.w*.43,1.08,edge,.24,.59,.056,"_foot");
          for(let j=0;j<3;j++)this.deco(o.x-o.w*.43,1.22+.125*j,edge+z*.035,.172,.03,.04,"_edge");
        }
      }
      const pad=Math.min(.68,o.h*.13);
      this.deco(o.x,.012,o.z,o.w+pad,.009,o.d+pad,"_ao");
      const surface=this.mats[o.mat]?.tex;
      if((surface==="metal"||surface==="tile"||surface==="windows")&&o.w>1&&o.d>1&&o.h>=1.55){
        this.deco(o.x,.027,o.z,o.w+.085,.148,o.d+.085,"_foot");
        if(o.w>3.4&&o.h<6&&o.d<=5&&surface==="metal"){
          for(const sign of [-1,1]){
            this.deco(o.x+sign*(o.w*.5-.155),o.y+.11,o.z,.082,o.h-.12,o.d+.037,"_foot");
            this.deco(o.x+sign*(o.w*.5-.28),o.y+o.h*.76,o.z,.16,.24,o.d+.052,"_edge");
          }
          this.deco(o.x,o.h-.11,o.z,o.w+.015,.077,o.d+.041,"_edge");
        }
      }
      if(o.h>3 && Math.min(o.w,o.d)>2.5 && this.mats[o.mat]?.tex==="windows"){
        this.deco(o.x,o.h+o.y-.12,o.z,o.w+.18,.14,o.d+.18,"_edge");
      }
    }
    /* ------------------------------------------------------------------ */
    /* architectural detail pass                                          */
    /* every solid block gets parapets, ledges, pipes, vents, lamps and    */
    /* grime so the maps read as real places instead of stacked crates     */
    /* ------------------------------------------------------------------ */
    const trim = this.internal("trim", { color: "#e8e2d0", tex: "metal", tile: 2, rough: 0.4, metal: 0.35 });
    const grime = this.internal("grime", { color: "#2d3540", tex: "rock", tile: 2.2, rough: 0.92 });
    const ventM = this.internal("vent", { color: "#6c7784", tex: "metal", tile: 1, rough: 0.42, metal: 0.6 });
    const pipeM = this.internal("pipe", { color: "#8d9aa4", tex: "metal", tile: 1, rough: 0.36, metal: 0.7 });
    const doorM = this.internal("door", { color: "#33404e", tex: "metal", tile: 1.2, rough: 0.5, metal: 0.45 });
    const posters = ["#39d7e8", "#ff5c9d", "#ffcf5c", "#8f7bff"].map((c, i) =>
      this.internal("poster" + i, { color: c, tex: "plain", rough: 0.55, emissive: c, emissiveIntensity: 0.35 })
    );
    let budget = 240;
    for (let i = 0; i < original && budget > 0; i++) {
      const o = this.boxes[i];
      if (!o.solid || o.y < -0.4 || o.y > 0.7) continue;
      if (o.h < 1.3 || o.h > 46 || o.w < 1.5 || o.d < 1.5 || o.w > 30 || o.d > 30) continue;
      if (this.mats[o.mat]?.additive || this.mats[o.mat]?.emissive) continue;
      const top = o.y + o.h;
      const x = o.x, z = o.z, w = o.w, d = o.d;
      const r = this.rng;
      budget--;

      // stone/steel cap around the roof line
      if (o.h > 2.1 && top < 52) {
        const cap = 0.16;
        this.deco(x, top - 0.06, z + d / 2 + 0.02, w + 0.1, cap, 0.09, trim);
        this.deco(x, top - 0.06, z - d / 2 - 0.02, w + 0.1, cap, 0.09, trim);
        this.deco(x + w / 2 + 0.02, top - 0.06, z, 0.09, cap, d + 0.1, trim);
        this.deco(x - w / 2 - 0.02, top - 0.06, z, 0.09, cap, d + 0.1, trim);
        // grime creeping up from the pavement
        this.deco(x, o.y + 0.02, z + d / 2 + 0.012, w * 0.94, 0.5 + r() * 0.5, 0.035, grime);
      }
      // rooftop clutter — vents, tanks, masts
      if (top < 44 && o.w > 2.2 && o.d > 2.0 && r() < 0.85) {
        const ax = x + (r() - 0.5) * (w - 1.5), az = z + (r() - 0.5) * (d - 1.5);
        this.deco(ax, top, az, 0.78, 0.5, 0.62, ventM);
        this.deco(ax, top + 0.5, az, 0.62, 0.06, 0.48, trim);
        if (r() < 0.55) this.deco(x - (w / 2 - 0.55), top, z + (r() - 0.5) * (d - 1), 0.34, 0.9, 0.34, pipeM);
        if (r() < 0.3) this.antenna(x + (r() - 0.5) * (w - 1), top, z + (r() - 0.5) * (d - 1), 1.6 + r() * 1.8);
      }
      // floor bands + pilasters give vertical rhythm to tall façades
      if (o.h > 4.2) {
        const bands = Math.min(4, Math.floor(o.h / 3.4));
        for (let k = 1; k <= bands; k++) {
          const y = o.y + (o.h / (bands + 1)) * k;
          this.deco(x, y, z + d / 2 + 0.014, w + 0.045, 0.11, 0.05, trim);
          this.deco(x, y, z - d / 2 - 0.014, w + 0.045, 0.11, 0.05, trim);
        }
        for (const s of [-1, 1]) {
          this.deco(x + s * (w / 2 + 0.012), o.y + 0.05, z + d / 2 + 0.012, 0.12, o.h - 0.1, 0.09, trim);
          this.deco(x + s * (w / 2 + 0.012), o.y + 0.05, z - d / 2 - 0.012, 0.12, o.h - 0.1, 0.09, trim);
        }
        // service pipe running up one corner
        if (r() < 0.55) {
          const px = x + (r() < 0.5 ? -1 : 1) * (w / 2 - 0.28);
          this.deco(px, o.y, z - d / 2 - 0.05, 0.14, o.h - 0.3, 0.12, pipeM);
          for (let k = 0; k < 3; k++) this.deco(px, o.y + 0.6 + k * (o.h / 3.4), z - d / 2 - 0.07, 0.24, 0.09, 0.2, trim);
        }
      }
      // doorway + frame at street level for the bigger blocks
      if (o.h > 2.6 && Math.min(w, d) > 2.4 && r() < 0.7) {
        const face = d >= w;
        const dx = face ? x + (r() - 0.5) * (w - 1.6) : x + w / 2 + 0.03;
        const dz = face ? z + d / 2 + 0.03 : z + (r() - 0.5) * (d - 1.6);
        this.deco(dx, 0, dz, face ? 1.2 : 0.07, 2.15, face ? 0.07 : 1.2, doorM);
        this.deco(dx, 2.15, dz, face ? 1.4 : 0.1, 0.14, face ? 0.1 : 1.4, trim);
        this.neon(dx, 2.42, dz, face ? 1.0 : 0.08, 0.06, face ? 0.08 : 1.0, r() < 0.5 ? "#ffcf5c" : "#7ef0ff");
        // wall lamp
        this.neon(dx, 3.05, dz, 0.22, 0.12, 0.22, "#ffe6b0");
        this.deco(dx, 3.0, dz, 0.3, 0.05, 0.3, ventM);
      }
      // flyposters / graffiti slabs
      if (r() < 0.55) {
        const pm = posters[Math.floor(r() * posters.length)];
        const onX = r() < 0.5;
        const px = onX ? x + (r() - 0.5) * (w - 1) : x + w / 2 + 0.02;
        const pz = onX ? z + d / 2 + 0.02 : z + (r() - 0.5) * (d - 1);
        const pw = 0.5 + r() * 0.7, ph = 0.7 + r() * 0.9;
        this.deco(px, 0.7 + r() * (o.h - 1.6), pz, onX ? pw : 0.035, ph, onX ? 0.035 : pw, pm);
      }
      // puddles pooling at the foot of the block
      if (r() < 0.35) {
        const px = x + (r() - 0.5) * (w + 2.4);
        const pz = z + (r() - 0.5) * (d + 2.4);
        this.wet(px, pz, 1.1 + r() * 2.6, 0.9 + r() * 2.2);
      }
    }

    /* paint markings + scattered wet spots on the street itself */
    const floor = this.boxes.find((b) => b.y < -1 && b.w > this.hx * 2 - 1 && b.d > this.hz * 2 - 1);
    if (floor) {
      const paint = this.internal("paintline", { color: "#e9e4d4", tex: "none", rough: 0.7 });
      const hazard = this.internal("hazard", { color: "#f0b93c", tex: "stripes", tile: 1.6, rough: 0.7 });
      for (let k = 0; k < 9; k++) {
        const px = (this.rng() - 0.5) * this.hx * 1.7;
        const pz = (this.rng() - 0.5) * this.hz * 1.7;
        const len = 1.6 + this.rng() * 5;
        const along = this.rng() < 0.5;
        for (let s = 0; s < 4; s++) {
          const t = (s - 1.5) * (len / 4);
          this.deco(along ? px + t : px, 0.019, along ? pz : pz + t, along ? len / 8 : 0.16, 0.006, along ? 0.16 : len / 8, paint);
        }
      }
      for (let k = 0; k < 14; k++) {
        this.wet((this.rng() - 0.5) * this.hx * 1.8, (this.rng() - 0.5) * this.hz * 1.8, 1 + this.rng() * 3.4, 1 + this.rng() * 2.6);
      }
      for (let k = 0; k < 5; k++) {
        const px = (this.rng() - 0.5) * this.hx * 1.5;
        const pz = (this.rng() - 0.5) * this.hz * 1.5;
        this.deco(px, 0.018, pz, 0.9 + this.rng() * 1.6, 0.005, 0.34 + this.rng(), hazard);
      }
    }

    const group = new THREE.Group();
    const texCache = new Map<string, TexSet | null>();
    const getTex = (k: TexKind) => {
      if (!texCache.has(k)) texCache.set(k, makeTexSet(k));
      return texCache.get(k) || null;
    };
    const materials: Record<string, THREE.Material> = {};
    for (const [name, s] of Object.entries(this.mats)) {
      if (s.additive) {
        materials[name] = new THREE.MeshBasicMaterial({
          color: s.color,
          transparent: true,
          opacity: s.opacity ?? 0.2,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        continue;
      }
      const type=relief(name,id,s),cacheID="mat-"+type
      if(type&&!texCache.has(cacheID))texCache.set(cacheID,paintSurface(type))
      const ts=type?texCache.get(cacheID)||null:s.tex && s.tex!=="none"?getTex(s.tex):null;
      const m = new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: s.color,
        map: ts ? ts.map : null,
        roughness: s.rough ?? 0.8,
        metalness: s.metal ?? 0.0,
        normalMap: ts?.normal ?? null,
        normalScale: new THREE.Vector2(s.relief ?? 0.85, s.relief ?? 0.85),
        envMapIntensity: s.reflect ?? 1,
        emissive: s.emissive ?? "#000000",
        emissiveIntensity: s.emissiveIntensity ?? 1,
        emissiveMap: ts && ts.emissive ? ts.emissive : null,
        transparent: s.opacity !== undefined && s.opacity < 1,
        opacity: s.opacity ?? 1,
      });
      if (s.sheen) m.emissive.lerp(new THREE.Color(s.sheen), 0.12);
      if (ts && ts.emissive && !s.emissive) {
        m.emissive = new THREE.Color("#ffffff");
        m.emissiveIntensity = s.emissiveIntensity ?? (type==="windows"?.62:.9);
      }
      if(ts?.map)ts.map.anisotropy=4;
      if(ts&&["steel","hatch","masonry","ice","tile"].includes(type)&&this.hx<180){
        m.bumpMap=ts.map;m.bumpScale=.046;
      }
      materials[name] = m;
    }

    const groups = new Map<string, { geos: THREE.BufferGeometry[]; mat: string; cast: boolean }>();
    for (const b of this.boxes) {
      const spec = this.mats[b.mat];
      if (!spec) continue;
      const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
      const T = spec.tex==="windows"?Math.max(9,spec.tile??9):spec.tile??2;
      const uv = geo.attributes.uv as THREE.BufferAttribute;
      const ox = b.x - b.w / 2,
        oz = b.z - b.d / 2;
      // face order: +x,-x,+y,-y,+z,-z (4 verts each)
      for (let f = 0; f < 6; f++) {
        let su = 1, sv = 1, ou = 0, ov = 0;
        if (f < 2) { su = b.d / T; sv = b.h / T; ou = oz / T; ov = b.y / T; }
        else if (f < 4) { su = b.w / T; sv = b.d / T; ou = ox / T; ov = oz / T; }
        else { su = b.w / T; sv = b.h / T; ou = ox / T; ov = b.y / T; }
        for (let k = 0; k < 4; k++) {
          const i = f * 4 + k;
          uv.setXY(i, uv.getX(i) * su + ou, uv.getY(i) * sv + ov);
        }
      }
      // Bake edge shading into existing vertices. No extra passes or lights.
      const rgb = new Float32Array(72);
      const detail = (b.solid && !spec.emissive && !spec.additive && b.h>.45 && b.y>=-.1);
      const grad = detail ? Math.min(.31,.135+b.h*.026) : 0;
      const tone=detail?.986+.034*Math.sin(b.x*16.73+b.z*8.51):1;
      /* one subtle hue per block: warm sandstone, cool concrete or neutral,
         so a skyline of identical cubes still reads as a real city */
      const huePick = Math.abs(Math.sin(b.x * 3.17 + b.z * 7.73 + b.y * 1.31));
      const tr = huePick < 0.32 ? 1.05 : huePick > 0.68 ? 0.965 : 1;
      const tg = huePick < 0.32 ? 1.005 : huePick > 0.68 ? 0.995 : 1;
      const tb = huePick < 0.32 ? 0.955 : huePick > 0.68 ? 1.045 : 1;
      for(let i=0;i<24;i++) {
        const y=geo.attributes.position.getY(i),face=i>>2;
        const v=tone-(y<0?grad:0)-(detail ? face===5?.071:face===1?.052:face===4?.028:0 :0);
        const shadeV = detail ? 1 : 1;
        rgb[i*3]=(v+(detail?0:.0))*tr*shadeV;
        rgb[i*3+1]=(v+.016*(1-v))*tg*shadeV;
        rgb[i*3+2]=(v+.135*(1-v))*tb*shadeV;
      }
      geo.setAttribute("color",new THREE.BufferAttribute(rgb,3));
      geo.translate(b.x, b.y + b.h / 2, b.z);
      const key = b.mat + "|" + (b.cast ? 1 : 0);
      let g = groups.get(key);
      if (!g) {
        g = { geos: [], mat: b.mat, cast: b.cast };
        groups.set(key, g);
      }
      g.geos.push(geo);
    }
    const geoms: THREE.BufferGeometry[] = [];
    groups.forEach((g) => {
      const merged = mergeGeometries(g.geos, false);
      g.geos.forEach((x) => x.dispose());
      if (!merged) return;
      geoms.push(merged);
      const mesh = new THREE.Mesh(merged, materials[g.mat]);
      const spec = this.mats[g.mat];
      mesh.castShadow = g.cast && !spec.additive;
      mesh.receiveShadow = !spec.additive;
      group.add(mesh);
    });
    this.post.forEach((fn) => fn(group));

    return {
      group,
      solids: this.solidsAABB(),
      bounds: { x0: -this.hx + 0.4, x1: this.hx - 0.4, z0: -this.hz + 0.4, z1: this.hz - 0.4 },
      lights: this.lights,
      dispose: () => {
        geoms.forEach((g) => g.dispose());
        Object.values(materials).forEach((m) => m.dispose());
        texCache.forEach((t) => {
          t?.map.dispose();
          t?.emissive?.dispose();
          t?.normal?.dispose();
        });
      },
    };
  }
}
