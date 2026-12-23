import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { AABB } from "./world";

export type TexKind = "tile" | "plain" | "windows" | "grid" | "stripes" | "metal" | "sand" | "none";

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
      const lit: boolean[] = [];
      for (let i = 0; i < 16; i++) lit.push(rnd() < 0.42);
      const wins = (c: CanvasRenderingContext2D, mode: "map" | "emi", s: number) => {
        if (mode === "map") {
          c.fillStyle = "#e8ecf2";
          c.fillRect(0, 0, s, s);
          c.fillStyle = "rgba(0,0,0,0.12)";
          c.fillRect(0, 0, s, 3);
          c.fillRect(0, s / 2, s, 2);
        } else {
          c.fillStyle = "#000";
          c.fillRect(0, 0, s, s);
        }
        const cols = 4,
          rows = 4;
        const cw = s / cols,
          ch = s / rows;
        for (let i = 0; i < cols; i++)
          for (let j = 0; j < rows; j++) {
            const on = lit[(i + j * cols) % lit.length];
            const x = i * cw + cw * 0.18,
              y = j * ch + ch * 0.16,
              w = cw * 0.64,
              h = ch * 0.66;
            if (mode === "map") {
              c.fillStyle = on ? "#ffe3a0" : "#2a3648";
              c.fillRect(x, y, w, h);
              if (!on) {
                c.fillStyle = "rgba(120,160,220,0.35)";
                c.fillRect(x, y, w, h * 0.3);
              }
            } else if (on) {
              c.fillStyle = "#ffcf70";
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

  build(): BuiltMap {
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
    const group = new THREE.Group();
    const texCache = new Map<TexKind, TexSet | null>();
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
      const ts = s.tex && s.tex !== "none" ? getTex(s.tex) : null;
      const m = new THREE.MeshStandardMaterial({
        vertexColors: true,
        color: s.color,
        map: ts ? ts.map : null,
        roughness: s.rough ?? 0.8,
        metalness: s.metal ?? 0.0,
        emissive: s.emissive ?? "#000000",
        emissiveIntensity: s.emissiveIntensity ?? 1,
        emissiveMap: ts && ts.emissive ? ts.emissive : null,
        transparent: s.opacity !== undefined && s.opacity < 1,
        opacity: s.opacity ?? 1,
      });
      if (ts && ts.emissive && !s.emissive) {
        m.emissive = new THREE.Color("#ffffff");
        m.emissiveIntensity = s.emissiveIntensity ?? 0.9;
      }
      if(ts?.map)ts.map.anisotropy=4;
      materials[name] = m;
    }

    const groups = new Map<string, { geos: THREE.BufferGeometry[]; mat: string; cast: boolean }>();
    for (const b of this.boxes) {
      const spec = this.mats[b.mat];
      if (!spec) continue;
      const geo = new THREE.BoxGeometry(b.w, b.h, b.d);
      const T = spec.tile ?? 2;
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
      for(let i=0;i<24;i++) {
        const y=geo.attributes.position.getY(i),face=i>>2;
        const v=tone-(y<0?grad:0)-(detail ? face===5?.071:face===1?.052:face===4?.028:0 :0);
        rgb[i*3]=v;rgb[i*3+1]=v+.016*(1-v);rgb[i*3+2]=v+.135*(1-v);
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
        });
      },
    };
  }
}
