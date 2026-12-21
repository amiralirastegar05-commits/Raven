import * as THREE from "three";
import { MapBuilder } from "./mapBuilder";

export type WeatherKind = "snow" | "dust" | "sparks" | "motes" | "none";
export type AmbientKind = "wind" | "city" | "industrial" | "cyber" | "desert" | "none";

export interface MapDef {
  id: string;
  name: string;
  tagline: string;
  desc: string;
  /** icon name from icons.tsx */
  icon: string;
  accent: string;
  difficulty: string;
  seed: number;
  sky: [string, string, string];
  fog: string;
  fogNear: number;
  fogFar: number;
  sun: { color: string; intensity: number; dir: [number, number, number] };
  hemi: { sky: string; ground: string; intensity: number };
  envIntensity: number;
  exposure: number;
  weather: { kind: WeatherKind; color: string; count: number; size: number; speed: number; wind: number };
  ambient: AmbientKind;
  stars?: boolean;
  clouds?: boolean;
  sunDisc?: string;
  indoor?: boolean;
  build: (b: MapBuilder) => void;
}

/* ------------------------------------------------------------------ */
/* shared prop helpers                                                 */
/* ------------------------------------------------------------------ */
const crate = (b: MapBuilder, x: number, z: number, s: number, mat: string, y = 0) => b.box(x, y, z, s, s, s, mat);

function gapWall(
  b: MapBuilder, axis: "x" | "z", fixed: number, c0: number, c1: number,
  g0: number, g1: number, h: number, thick: number, mat: string, y = 0
) {
  const piece = (a: number, c: number) => {
    if (c - a < 0.05) return;
    const mid = (a + c) / 2, len = c - a;
    if (axis === "x") b.box(mid, y, fixed, len, h, thick, mat);
    else b.box(fixed, y, mid, thick, h, len, mat);
  };
  piece(c0, g0);
  piece(g1, c1);
}

function car(b: MapBuilder, x: number, z: number, axis: "x" | "z", body: string) {
  const L = 4.2, W = 1.9;
  const w = axis === "x" ? L : W, d = axis === "x" ? W : L;
  b.box(x, 0.3, z, w, 0.75, d, body);
  b.box(x, 1.05, z, axis === "x" ? 2.3 : W - 0.15, 0.6, axis === "x" ? W - 0.15 : 2.3, "glass");
  b.box(x, 1.65, z, axis === "x" ? 2.2 : W - 0.3, 0.1, axis === "x" ? W - 0.3 : 2.2, body, { solid: false });
  for (const sx of [-1.3, 1.3])
    for (const sz of [-0.9, 0.9])
      b.deco(axis === "x" ? x + sx : x + sz, 0, axis === "x" ? z + sz : z + sx, axis === "x" ? 0.8 : 0.3, 0.7, axis === "x" ? 0.3 : 0.8, "tire", true);
}

function tree(b: MapBuilder, x: number, z: number) {
  b.box(x, 0, z, 0.8, 2.0, 0.8, "trunk");
  b.box(x, 1.6, z, 4, 1.2, 4, "leaf");
  b.box(x, 2.8, z, 3, 1.1, 3, "leaf");
  b.box(x, 3.9, z, 2, 1.0, 2, "leaf");
  b.box(x, 4.9, z, 1.0, 0.5, 1.0, "leafSnow");
  b.deco(x, 2.8, z, 3.2, 0.12, 3.2, "leafSnow", true);
}

function palm(b: MapBuilder, x: number, z: number) {
  for (let i = 0; i < 5; i++) b.box(x + i * 0.14, i * 1.1, z, 0.7 - i * 0.03, 1.1, 0.7 - i * 0.03, "wood", { solid: i < 2 });
  const tx = x + 0.7, ty = 5.5;
  b.deco(tx, ty, z, 5, 0.18, 1.1, "palm", true);
  b.deco(tx, ty, z, 1.1, 0.18, 5, "palm", true);
  b.deco(tx + 2.6, ty - 0.5, z, 1.2, 0.16, 0.9, "palm", true);
  b.deco(tx - 2.6, ty - 0.5, z, 1.2, 0.16, 0.9, "palm", true);
  b.deco(tx, ty - 0.5, z + 2.6, 0.9, 0.16, 1.2, "palm", true);
  b.deco(tx, ty - 0.5, z - 2.6, 0.9, 0.16, 1.2, "palm", true);
  b.deco(tx, ty + 0.2, z, 0.9, 0.5, 0.9, "wood", true);
}

function cactus(b: MapBuilder, x: number, z: number) {
  b.box(x, 0, z, 0.7, 2.6, 0.7, "cactus");
  b.deco(x + 0.65, 1.0, z, 0.7, 0.45, 0.45, "cactus", true);
  b.deco(x + 0.95, 1.0, z, 0.45, 1.0, 0.45, "cactus", true);
  b.deco(x - 0.65, 1.5, z, 0.7, 0.45, 0.45, "cactus", true);
  b.deco(x - 0.95, 1.5, z, 0.45, 0.8, 0.45, "cactus", true);
}

function lamp(b: MapBuilder, x: number, z: number, dirx: number) {
  b.box(x, 0, z, 0.25, 6.5, 0.25, "dark");
  b.deco(x + dirx * 0.7, 6.4, z, 1.5, 0.15, 0.2, "dark");
  b.box(x + dirx * 1.3, 6.2, z, 0.7, 0.15, 0.4, "lamp", { solid: false, cast: false, preview: false });
}

/* ------------------------------------------------------------------ */
/* 1. MODERN CITY                                                      */
/* ------------------------------------------------------------------ */
function buildCity(b: MapBuilder) {
  b.size(40, 40);
  b.mat("asphalt", { color: "#3b404c", tex: "plain", tile: 3, rough: 0.95 });
  b.mat("sidewalk", { color: "#a3a9b3", tex: "tile", rough: 0.9 });
  b.mat("lineW", { color: "#ececec", tex: "none" });
  b.mat("lineY", { color: "#f2c230", tex: "none" });
  b.mat("bld1", { color: "#8a9ab0", tex: "windows", tile: 4, rough: 0.7 });
  b.mat("bld2", { color: "#c4a98a", tex: "windows", tile: 4, rough: 0.7 });
  b.mat("bld3", { color: "#6b86a3", tex: "windows", tile: 4, rough: 0.6, metal: 0.1 });
  b.mat("bld4", { color: "#b8b2a8", tex: "windows", tile: 4, rough: 0.8 });
  b.mat("roof", { color: "#4b515b", tex: "tile", rough: 0.9 });
  b.mat("concrete", { color: "#b3b8c0", tex: "tile", rough: 0.9 });
  b.mat("dark", { color: "#252932", tex: "plain", rough: 0.6, metal: 0.4 });
  b.mat("carR", { color: "#c9302c", metal: 0.55, rough: 0.3, tex: "none" });
  b.mat("carB", { color: "#2c6fbb", metal: 0.55, rough: 0.3, tex: "none" });
  b.mat("carY", { color: "#e6b800", metal: 0.55, rough: 0.3, tex: "none" });
  b.mat("carW", { color: "#e8e8ea", metal: 0.55, rough: 0.3, tex: "none" });
  b.mat("glass", { color: "#2a4058", metal: 0.6, rough: 0.1, tex: "none" });
  b.mat("tire", { color: "#15161a", tex: "none" });
  b.mat("wood", { color: "#8b5e34", tex: "plain" });
  b.mat("crate", { color: "#b98a4e", tex: "plain" });
  b.mat("leaf", { color: "#3f9d5a", tex: "plain" });
  b.mat("trunk", { color: "#6b4a2b", tex: "plain" });
  b.mat("lamp", { color: "#000", emissive: "#ffe4a0", emissiveIntensity: 2.5, tex: "none" });
  b.mat("water", { color: "#3fb8e8", opacity: 0.8, rough: 0.05, metal: 0.2, tex: "none" });
  b.mat("awn1", { color: "#d9423a", tex: "plain" });
  b.mat("awn2", { color: "#2f9ed9", tex: "plain" });
  b.mat("gold", { color: "#f2c14e", metal: 0.7, rough: 0.3, tex: "none" });
  b.floor("asphalt");
  b.perimeter(6, 14, 26, ["bld1", "bld2", "bld3", "bld4"], 8);

  // sidewalk blocks and central plaza
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) b.box(sx * 23.25, 0, sz * 23.25, 33.5, 0.15, 33.5, "sidewalk");
  b.box(0, 0, 0, 13, 0.15, 13, "sidewalk");

  // road markings
  for (let x = -38; x <= 38; x += 4) {
    if (Math.abs(x) < 7) continue;
    b.deco(x, 0, 0, 2, 0.03, 0.22, "lineY");
    b.deco(0, 0, x, 0.22, 0.03, 2, "lineY");
  }
  for (const s of [-1, 1]) {
    b.deco(s * 22.5, 0, 5.4, 31, 0.03, 0.15, "lineW");
    b.deco(s * 22.5, 0, -5.4, 31, 0.03, 0.15, "lineW");
    b.deco(5.4, 0, s * 22.5, 0.15, 0.03, 31, "lineW");
    b.deco(-5.4, 0, s * 22.5, 0.15, 0.03, 31, "lineW");
  }

  // fountain
  b.box(0, 0.15, -3.1, 7, 1, 0.8, "concrete");
  b.box(0, 0.15, 3.1, 7, 1, 0.8, "concrete");
  b.box(-3.1, 0.15, 0, 0.8, 1, 7, "concrete");
  b.box(3.1, 0.15, 0, 0.8, 1, 7, "concrete");
  b.deco(0, 0.3, 0, 5.4, 0.1, 5.4, "water");
  b.box(0, 0.15, 0, 1.6, 3.2, 1.6, "concrete");
  b.box(0, 3.35, 0, 1.0, 1.4, 1.0, "gold");

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const i = (sx > 0 ? 1 : 0) + (sz > 0 ? 2 : 0);
      const bm = ["bld1", "bld2", "bld3", "bld4"][i];
      b.box(sx * 29, 0, sz * 29, 14, 14 + i * 2, 14, bm);
      b.box(sx * 29, 14 + i * 2, sz * 29, 6, 1.5, 6, "roof");
      // shops with accessible roofs
      b.box(sx * 13, 0, sz * 31, 12, 4, 8, i % 2 ? "bld2" : "bld4");
      b.box(sx * 13, 4, sz * 31, 12.4, 0.4, 8.4, "roof");
      b.deco(sx * 13, 2.7, sz * 26.3, 11, 0.2, 1.6, i % 2 ? "awn1" : "awn2");
      b.stairs(sx * 9.5, sz * 20.6, sz > 0 ? "pz" : "nz", 3, 8, 0.5, 0.8, "concrete");
      b.box(sx * 31, 0, sz * 13, 8, 4, 12, i % 2 ? "bld4" : "bld2");
      b.box(sx * 31, 4, sz * 13, 8.4, 0.4, 12.4, "roof");
      b.deco(sx * 26.3, 2.7, sz * 13, 1.6, 0.2, 11, i % 2 ? "awn2" : "awn1");
      b.stairs(sx * 20.6, sz * 9.5, sx > 0 ? "px" : "nx", 3, 8, 0.5, 0.8, "concrete");
      // plaza clutter
      if (i === 0) car(b, sx * 13, sz * 12.5, "x", sx > 0 ? "carR" : "carB");
      b.box(sx * 17, 0.15, sz * 17.5, 3, 0.5, 0.8, "wood");
      b.box(sx * 17, 0.65, sz * 17.9, 3, 0.5, 0.2, "wood", { solid: false });
      b.box(sx * 10.5, 0.15, sz * 16.5, 0.7, 2.2, 0.7, "trunk");
      b.box(sx * 10.5, 2.3, sz * 16.5, 2.8, 2.2, 2.8, "leaf");
      crate(b, sx * 21, sz * 22, 1.4, "crate", 0.15);
      crate(b, sx * 21, sz * 23.4, 1.4, "crate", 0.15);
      crate(b, sx * 21, sz * 22.7, 1.2, "crate", 1.55);
      b.box(sx * 9, 0, sz * 3, 1, 1.0, 4, "concrete");
    }
  }
  // street cars
  car(b, -16, -2.8, "x", "carR");
  car(b, 20, -3, "x", "carY");
  car(b, -3.2, 17, "z", "carW");
  // street lamps
  lamp(b, 6.2, -15, -1); lamp(b, -6.2, 15, 1); lamp(b, 6.2, 31, -1); lamp(b, -6.2, -31, 1);
  lamp(b, -15, 6.2, 1); lamp(b, 15, -6.2, -1); lamp(b, 31, -6.2, -1); lamp(b, -31, 6.2, 1);

  // distant skyline
  const r = b.rng;
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const rad = 62 + r() * 14;
    const h = 28 + r() * 40;
    b.deco(Math.cos(a) * rad, 0, Math.sin(a) * rad, 9 + r() * 6, h, 9 + r() * 6, ["bld1", "bld3", "bld4"][i % 3]);
  }
}

/* ------------------------------------------------------------------ */
/* 2. DESERT ARENA                                                     */
/* ------------------------------------------------------------------ */
function buildDesert(b: MapBuilder) {
  b.size(38, 38);
  b.mat("sand", { color: "#e8cc8c", tex: "sand", tile: 3, rough: 1 });
  b.mat("stone", { color: "#d8aa63", tex: "tile", rough: 0.95 });
  b.mat("dark", { color: "#a9703c", tex: "tile", rough: 0.95 });
  b.mat("rock", { color: "#8a5a34", tex: "tile", rough: 1 });
  b.mat("trim", { color: "#2fbfa8", tex: "tile", rough: 0.5 });
  b.mat("clothR", { color: "#c0392b", tex: "plain" });
  b.mat("clothW", { color: "#f1e9d8", tex: "plain" });
  b.mat("wood", { color: "#7b5230", tex: "plain" });
  b.mat("cactus", { color: "#3f8f4a", tex: "plain" });
  b.mat("water", { color: "#3aa7d8", opacity: 0.8, rough: 0.05, metal: 0.2, tex: "none" });
  b.mat("palm", { color: "#2f9e44", tex: "plain" });
  b.mat("gold", { color: "#f2c14e", metal: 0.7, rough: 0.3, emissive: "#a06a00", emissiveIntensity: 0.25, tex: "none" });
  b.mat("crate", { color: "#a9793f", tex: "plain" });
  b.floor("sand");
  b.perimeter(5, 5, 12, ["dark", "stone", "rock", "dark"], 5);

  // dunes
  const dune = (x: number, z: number, s: number) => {
    b.box(x, 0, z, s, 0.4, s * 0.8, "sand");
    b.box(x, 0, z, s * 0.7, 0.8, s * 0.55, "sand");
    b.box(x, 0, z, s * 0.4, 1.2, s * 0.3, "sand");
  };
  dune(-26, -8, 11); dune(27, 9, 12); dune(-9, 29, 10); dune(10, -30, 11); dune(31, -24, 8);

  // stepped pyramid
  for (let i = 0; i < 6; i++) b.box(0, 0, 0, 18 - i * 3, (i + 1) * 0.5, 18 - i * 3, i % 2 ? "stone" : "dark");
  b.box(0, 3.0, 0, 1.6, 4.5, 1.6, "stone");
  b.box(0, 7.5, 0, 1.0, 0.8, 1.0, "gold");
  b.deco(0, 3.0, 0, 3, 0.15, 3, "trim");

  for (const sx of [-1, 1]) {
    // columns
    for (let i = 0; i < 6; i++) {
      const z = [-24, -16, -8, 8, 16, 24][i];
      b.pillar(sx * 15, z, 1.6, i % 2 ? 4.5 : 2.8, "stone", 0.4);
      b.box(sx * 15, 0, z, 2.2, 0.4, 2.2, "dark");
    }
    // tents
    for (const [tx, tz] of [[sx * 30, 0], [sx * 9, 31], [sx * 9, -31]]) {
      b.box(tx, 2.6, tz, 7, 0.3, 7, tx % 2 === 0 ? "clothR" : "clothW");
      b.deco(tx, 2.9, tz, 7.2, 0.1, 1.4, "clothW");
      for (const px of [-3.3, 3.3]) for (const pz of [-3.3, 3.3]) b.box(tx + px, 0, tz + pz, 0.3, 2.6, 0.3, "wood");
      crate(b, tx - 1.5, tz + 1.2, 1.2, "crate");
      crate(b, tx + 1.2, tz - 1.4, 1.0, "crate");
    }
    // arches
    b.pillar(sx * 3.5 + 0, sx * 22, 2, 5, "stone");
    b.pillar(sx * -3.5, sx * 22, 2, 5, "stone");
    b.box(0, 5, sx * 22, 9, 1.5, 2, "stone");
    b.box(0, 4.7, sx * 22, 5, 0.3, 2.2, "trim", { solid: false });
    for (const sz of [-1, 1]) {
      // L shaped ruins
      b.box(sx * 24, 0, sz * 14, 8, 2.6, 1.4, "stone");
      b.box(sx * 20.2, 0, sz * 17.5, 1.4, 2.6, 8, "stone");
      for (const o of [21, 24, 27]) b.box(sx * o, 2.6, sz * 14, 1.0, 1.0, 1.4, "dark");
      // low walls
      b.box(sx * 8, 0, sz * 14, 5, 1.1, 1.2, "stone");
      b.box(sx * 33, 0, sz * 22, 1.4, 1.2, 6, "stone");
      // crate clusters
      crate(b, sx * 11, sz * 20, 1.3, "crate");
      crate(b, sx * 12.4, sz * 20.3, 1.3, "crate");
      crate(b, sx * 11.6, sz * 20.1, 1.1, "crate", 1.3);
      b.box(sx * 6, 0, sz * 8, 1, 1.2, 1, "wood");
      b.box(sx * 5, 0, sz * 9.2, 1, 1.2, 1, "wood");
      cactus(b, sx * 12 + sz * 1, sz * 12.5);
    }
  }
  cactus(b, 33, -20); cactus(b, -33, 14); cactus(b, -5, -34); cactus(b, 25, 30);

  // oasis
  b.deco(-27, 0.02, 27, 10, 0.12, 8, "water");
  for (const [x, z] of [[-31, 24], [-23, 30], [-31, 31], [-22, 24]]) palm(b, x, z);
  crate(b, -20, 29, 1.6, "dark");
  crate(b, -33, 27, 1.4, "dark");
}

/* ------------------------------------------------------------------ */
/* 3. INDUSTRIAL BUILDING                                              */
/* ------------------------------------------------------------------ */
function buildIndustrial(b: MapBuilder) {
  b.size(30, 42);
  b.mat("concrete", { color: "#757a83", tex: "tile", tile: 3, rough: 0.9 });
  b.mat("wallM", { color: "#566170", tex: "metal", tile: 4, rough: 0.55, metal: 0.4 });
  b.mat("ceil", { color: "#262a31", tex: "plain", rough: 0.9 });
  b.mat("steel", { color: "#6b7480", tex: "tile", rough: 0.4, metal: 0.7 });
  b.mat("steelD", { color: "#2d333b", tex: "plain", rough: 0.5, metal: 0.7 });
  b.mat("yellow", { color: "#f2b705", tex: "plain", rough: 0.5, metal: 0.3 });
  b.mat("hazard", { color: "#ffffff", tex: "stripes", tile: 2, rough: 0.7 });
  b.mat("cRed", { color: "#b5472f", tex: "metal", tile: 3, rough: 0.5, metal: 0.4 });
  b.mat("cBlue", { color: "#2f6fb0", tex: "metal", tile: 3, rough: 0.5, metal: 0.4 });
  b.mat("cGreen", { color: "#3f8a4f", tex: "metal", tile: 3, rough: 0.5, metal: 0.4 });
  b.mat("cOrange", { color: "#d8962b", tex: "metal", tile: 3, rough: 0.5, metal: 0.4 });
  b.mat("cGrey", { color: "#868c95", tex: "metal", tile: 3, rough: 0.5, metal: 0.4 });
  b.mat("pipe", { color: "#9097a1", tex: "none", rough: 0.35, metal: 0.8 });
  b.mat("lamp", { color: "#000", emissive: "#ffe2a8", emissiveIntensity: 3, tex: "none" });
  b.mat("crate", { color: "#9a7240", tex: "plain" });
  b.mat("barrelR", { color: "#b3322a", tex: "metal", tile: 1, rough: 0.5, metal: 0.3 });
  b.mat("barrelB", { color: "#2a5fb3", tex: "metal", tile: 1, rough: 0.5, metal: 0.3 });
  b.mat("machine", { color: "#3b4350", tex: "tile", rough: 0.5, metal: 0.5 });
  b.mat("screen", { color: "#000", emissive: "#39f0a8", emissiveIntensity: 2.2, tex: "none" });
  b.mat("line", { color: "#e6b800", tex: "none" });
  b.floor("concrete");
  const hx = 30, hz = 42;
  b.perimeter(3, 13, 13.01, ["wallM"], 8);
  b.box(0, 13, 0, hx * 2 + 8, 1, hz * 2 + 8, "ceil", { cast: false, preview: false });

  // ceiling beams and lights
  for (let z = -36; z <= 36; z += 12) b.deco(0, 11.8, z, hx * 2, 1.0, 1.0, "steelD");
  for (const x of [-14, 0, 14])
    for (let z = -34; z <= 34; z += 17) b.box(x, 11.5, z, 2.8, 0.2, 0.8, "lamp", { solid: false, cast: false, preview: false });
  for (let z = -34; z <= 34; z += 17) b.light("#ffd9a8", 70, 0, 9, z, 55, 1.5);

  // pipes
  for (const s of [-1, 1]) {
    b.deco(s * 29.4, 8, 0, 0.7, 0.7, hz * 2, "pipe");
    b.deco(s * 29.4, 10, 0, 0.5, 0.5, hz * 2, "pipe");
    b.deco(0, 8.5, s * 41.4, hx * 2, 0.7, 0.7, "pipe");
  }
  // hazard lanes on floor
  for (const s of [-1, 1]) b.deco(s * 6.5, 0, 0, 0.3, 0.03, hz * 2 - 4, "line");

  // columns
  for (const x of [-12, 12])
    for (const z of [-28, -14, 0, 14, 28]) {
      b.pillar(x, z, 1.4, 13, "steelD");
      b.box(x, 0, z, 1.5, 1.6, 1.5, "hazard");
    }

  // central catwalk
  b.box(0, 2.9, 0, 5, 0.3, 40, "steel");
  for (const x of [-2.2, 2.2]) for (const z of [-19, -6.5, 6.5, 19]) b.pillar(x, z, 0.4, 2.9, "steelD");
  for (const x of [-2.4, 2.4]) b.box(x, 3.2, 0, 0.12, 1.0, 40, "yellow");
  b.stairs(0, 26.4, "nz", 4, 7, 3.2 / 7, 0.914, "steel");
  b.stairs(0, -26.4, "pz", 4, 7, 3.2 / 7, 0.914, "steel");
  b.deco(0, 3.2, 0, 4, 0.02, 40, "hazard");

  // containers
  const cont = (x: number, z: number, along: "x" | "z", mat: string, y = 0) =>
    b.box(x, y, z, along === "z" ? 2.6 : 12, 2.6, along === "z" ? 12 : 2.6, mat);
  const cm = ["cRed", "cBlue", "cGreen", "cOrange", "cGrey"];
  let ci = 0;
  for (const sx of [-1, 1])
    for (const z of [-30, -12, 12, 30]) {
      cont(sx * 19, z, "z", cm[ci++ % 5]);
      if (z === -30 || z === 30) cont(sx * 19.2, z, "z", cm[ci++ % 5], 2.6);
    }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) cont(sx * 8, sz * 37.5, "x", cm[ci++ % 5]);
  b.stairs(12.7, 12, "px", 2, 5, 0.52, 1.0, "crate");
  b.stairs(-12.7, -12, "nx", 2, 5, 0.52, 1.0, "crate");

  // machines, crates, barrels, forklift
  for (const s of [-1, 1]) {
    b.box(s * 24.5, 0, 0, 4, 2.4, 6, "machine");
    b.box(s * 22.45, 1.2, 0, 0.1, 0.8, 3.5, "screen", { solid: false, cast: false, preview: false });
    b.box(s * 24.5, 2.4, -1.5, 1.2, 0.8, 1.2, "yellow");
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      crate(b, sx * 9, sz * 10, 1.5, "crate");
      crate(b, sx * 10.6, sz * 10.3, 1.5, "crate");
      crate(b, sx * 9.8, sz * 10.1, 1.3, "crate", 1.5);
      b.box(sx * 14, 0, sz * 34, 1, 1.4, 1, "barrelR");
      b.box(sx * 15.2, 0, sz * 34.6, 1, 1.4, 1, "barrelB");
      b.box(sx * 14.6, 0, sz * 35.8, 1, 1.4, 1, "barrelR");
      crate(b, sx * 6, sz * 22, 1.8, "crate");
      b.box(sx * 25, 0, sz * 24, 3, 1.4, 3, "machine");
    }
  b.box(-9, 0, 20, 1.8, 1.0, 3.2, "yellow");
  b.box(-9, 1.0, 19.6, 1.6, 1.2, 1.6, "steelD", { solid: false });
  b.box(-9, 0, 18.1, 1.0, 2.6, 0.2, "steelD");
  b.box(-9, 1.8, 18.6, 1.7, 0.1, 1.4, "yellow", { solid: false });
}

/* ------------------------------------------------------------------ */
/* 4. NEON CYBER ARENA                                                 */
/* ------------------------------------------------------------------ */
function buildCyber(b: MapBuilder) {
  b.size(36, 36);
  b.mat("grid", { color: "#ffffff", tex: "grid", tile: 4, rough: 0.35, metal: 0.4, emissive: "#22d3ee", emissiveIntensity: 0.9 });
  b.mat("panel", { color: "#2a3156", tex: "tile", tile: 2, rough: 0.35, metal: 0.55 });
  b.mat("wall", { color: "#161a33", tex: "tile", tile: 4, rough: 0.4, metal: 0.5 });
  b.mat("dark", { color: "#0e1124", tex: "plain", rough: 0.4, metal: 0.6 });
  b.mat("holo", { color: "#22e5ff", additive: true, opacity: 0.16, tex: "none" });
  b.floor("grid");
  b.perimeter(4, 10, 10.01, ["wall"], 6);
  const C = "#22e5ff", M = "#ff2bd6", Y = "#ffe14a", G = "#39ff88";
  // wall neon strips
  const cols = [C, M, C];
  [1, 5, 9].forEach((y, i) => {
    b.neon(0, y, -36 + 0.1, 72, 0.22, 0.1, cols[i]);
    b.neon(0, y, 36 - 0.1, 72, 0.22, 0.1, cols[(i + 1) % 3]);
    b.neon(-36 + 0.1, y, 0, 0.1, 0.22, 72, cols[(i + 1) % 3]);
    b.neon(36 - 0.1, y, 0, 0.1, 0.22, 72, cols[i]);
  });

  // reactor ziggurat
  const tiers: [number, number, string][] = [[18, 0.5, M], [14, 1.0, C], [10, 1.5, M]];
  for (const [s, h, c] of tiers) {
    b.box(0, 0, 0, s, h, s, "panel");
    b.neon(0, h - 0.05, -s / 2, s, 0.08, 0.12, c);
    b.neon(0, h - 0.05, s / 2, s, 0.08, 0.12, c);
    b.neon(-s / 2, h - 0.05, 0, 0.12, 0.08, s, c);
    b.neon(s / 2, h - 0.05, 0, 0.12, 0.08, s, c);
  }
  b.neon(0, 1.5, 0, 2, 9.5, 2, C, true);
  b.neon(0, 4, 0, 4, 0.2, 4, M);
  b.neon(0, 7, 0, 4, 0.2, 4, M);
  b.neon(0, 10.5, 0, 3, 0.3, 3, Y);
  b.light(C, 120, 0, 6, 0, 50, 1.6);

  for (const sx of [-1, 1]) {
    // bridges along z
    b.box(sx * 26, 3.0, 0, 3, 0.5, 43, "panel");
    for (const z of [-20, -10, 0, 10, 20]) b.pillar(sx * 26, z, 1, 3, "dark");
    b.neon(sx * 24.6, 3.5, 0, 0.12, 0.9, 43, sx > 0 ? C : M, true);
    b.neon(sx * 27.4, 3.5, 0, 0.12, 0.9, 43, sx > 0 ? C : M, true);
    for (const sz of [-1, 1]) {
      // towers
      const cx = sx * 26, cz = sz * 26;
      b.box(cx, 3.0, cz, 9, 0.5, 9, "panel");
      for (const ox of [-4, 4]) for (const oz of [-4, 4]) b.pillar(cx + ox, cz + oz, 1, 3, "dark");
      b.stairs(sx * 14.5, cz, sx > 0 ? "px" : "nx", 3, 7, 0.5, 1.0, "panel");
      b.neon(sx * 30.4, 3.5, cz, 0.12, 0.9, 9, sz > 0 ? M : C, true);
      b.neon(cx, 3.5, sz * 30.4, 9, 0.9, 0.12, sz > 0 ? M : C, true);
      b.neon(cx, 4.4, cz, 1.2, 0.2, 1.2, Y);
      // pillars with neon
      for (const [px, pz] of [[sx * 12, sz * 30], [sx * 30, sz * 12]] as [number, number][]) {
        b.pillar(px, pz, 1.6, 9, "dark");
        b.neon(px, 0, pz - 0.82, 0.2, 9, 0.06, G);
        b.neon(px, 0, pz + 0.82, 0.2, 9, 0.06, G);
      }
      // cover cubes
      b.box(sx * 20, 0, sz * 8, 2, 2, 2, "panel");
      b.neon(sx * 20, 2, sz * 8, 2.1, 0.08, 2.1, sz > 0 ? C : M);
      b.box(sx * 8, 0, sz * 20, 2, 2, 2, "panel");
      b.neon(sx * 8, 2, sz * 20, 2.1, 0.08, 2.1, sz > 0 ? M : C);
    }
    // holo arch
    for (const sz of [-1, 1]) {
      const az = sz * 16;
      b.pillar(sx * 3.5, az, 1, 6, "dark");
      if (sx > 0) {
        b.box(0, 6, az, 8, 0.6, 1, "dark");
        b.neon(0, 5.95, az, 7, 0.08, 0.2, C);
        b.deco(0, 6.6, az, 7, 1.8, 0.1, "holo");
      }
    }
  }
  // pinwheel barricades
  const bar: [number, number, number, number][] = [[13, 6, 6, 1], [-6, 13, 1, 6], [-13, -6, 6, 1], [6, -13, 1, 6]];
  bar.forEach(([x, z, w, d], i) => {
    b.box(x, 0, z, w, 1.3, d, "panel");
    b.neon(x, 1.3, z, w, 0.1, d, i % 2 ? C : M);
  });
  // atmosphere beams and floating cubes
  const r = b.rng;
  for (const [x, z] of [[33, 0], [-33, 0], [0, 33], [0, -33]]) b.deco(x, 0, z, 0.6, 24, 0.6, b.haloMat(C));
  for (let i = 0; i < 18; i++) {
    const c = [C, M, Y, G][i % 4];
    b.neon((r() - 0.5) * 66, 14 + r() * 14, (r() - 0.5) * 66, 1 + r() * 1.5, 1 + r() * 1.5, 1 + r() * 1.5, c);
  }
  b.extra((g) => {
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(60, 32, 24),
      new THREE.MeshBasicMaterial({ color: "#6a2fb8", fog: false })
    );
    planet.position.set(-160, 90, -260);
    g.add(planet);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(85, 110, 64),
      new THREE.MeshBasicMaterial({ color: "#ff2bd6", side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false })
    );
    ring.position.copy(planet.position);
    ring.rotation.set(Math.PI / 2.6, 0.2, 0.3);
    g.add(ring);
  });
}

/* ------------------------------------------------------------------ */
/* ice arena                                                        */
/* ------------------------------------------------------------------ */
function buildIce(b: MapBuilder) {
  b.size(36, 36);
  b.mat("floor", { color: "#b3dfff", tex: "tile", tile: 2, rough: 0.1, metal: 0.05 });
  b.mat("snow", { color: "#f4faff", tex: "tile", rough: 0.9 });
  b.mat("ice", { color: "#8fd0ff", tex: "tile", rough: 0.1, metal: 0.1 });
  b.mat("deep", { color: "#3b8fe0", tex: "tile", rough: 0.15 });
  b.mat("dark", { color: "#1f5fa8", tex: "tile", rough: 0.2 });
  b.mat("pink", { color: "#ff5fa8", tex: "tile", rough: 0.4, emissive: "#ff2f8f", emissiveIntensity: 0.3 });
  b.mat("trunk", { color: "#6b4a2b", tex: "plain" });
  b.mat("leaf", { color: "#2f8f55", tex: "plain" });
  b.mat("leafSnow", { color: "#eaf7ff", tex: "plain" });
  b.floor("floor");
  b.perimeter(4, 6, 11, ["deep", "ice", "dark", "ice"]);
  const r = b.rng;
  for (let i = 0; i < 14; i++) b.deco((r() - 0.5) * 60, 0, (r() - 0.5) * 60, 3 + r() * 5, 0.04, 3 + r() * 5, "snow");

  // central platform with stairs and frozen tower
  b.box(0, 0, 0, 14, 1, 14, "snow");
  b.stairs(9.4, 0, "nx", 6, 2, 0.5, 1.2, "ice");
  b.stairs(-9.4, 0, "px", 6, 2, 0.5, 1.2, "ice");
  b.stairs(0, 9.4, "nz", 6, 2, 0.5, 1.2, "ice");
  b.stairs(0, -9.4, "pz", 6, 2, 0.5, 1.2, "ice");
  b.pillar(0, 0, 3.2, 7, "deep", 1);
  b.neon(0, 3, 0, 3.5, 0.2, 3.5, "#3be8ff");
  b.neon(0, 5.4, 0, 3.5, 0.2, 3.5, "#3be8ff");
  b.box(0, 8, 0, 4.2, 0.6, 4.2, "pink");

  // elevated ledges (snipers)
  for (const sz of [-1, 1]) {
    b.box(0, 0, sz * 31.5, 30, 2, 5, "snow");
    b.stairs(19, sz * 31.5, "nx", 4, 4, 0.5, 1, "ice");
    b.stairs(-19, sz * 31.5, "px", 4, 4, 0.5, 1, "ice");
    b.box(-8, 2, sz * 31.5, 1.4, 1.4, 1.4, "pink");
    b.box(8, 2, sz * 31.5, 1.4, 1.4, 1.4, "pink");
    b.box(0, 2, sz * 33.4, 8, 1.0, 1.0, "ice");
  }

  for (const sx of [-1, 1]) {
    // frozen arches
    for (const [ax, az, alongZ] of [[sx * 14, 0, true], [0, sx * 14, false]] as [number, number, boolean][]) {
      const o = 2.5;
      if (alongZ) {
        b.pillar(ax, -o, 1.2, 4.2, "ice");
        b.pillar(ax, o, 1.2, 4.2, "ice");
        b.box(ax, 4.2, 0, 1.2, 1.0, 6.2, "dark");
        b.neon(ax, 4.05, 0, 0.3, 0.1, 5, "#3be8ff");
      } else {
        b.pillar(-o, az, 1.2, 4.2, "ice");
        b.pillar(o, az, 1.2, 4.2, "ice");
        b.box(0, 4.2, az, 6.2, 1.0, 1.2, "dark");
        b.neon(0, 4.05, az, 5, 0.1, 0.3, "#3be8ff");
      }
    }
    for (const sz of [-1, 1]) {
      // igloo bunker
      const cx = sx * 22, cz = sz * 22, S = 4.5, hh = 3.2;
      // walls facing centre have openings
      gapWall(b, "z", cx - sx * S, cz - S, cz + S, cz - 1.5, cz + 1.5, hh, 1.2, "ice");
      gapWall(b, "x", cz * 0 + cz - sz * S, cx - S, cx + S, cx - 1.5, cx + 1.5, hh, 1.2, "ice");
      b.box(cx + sx * S, 0, cz, 1.2, hh, 2 * S, "ice");
      b.box(cx, 0, cz + sz * S, 2 * S, hh, 1.2, "ice");
      b.box(cx + sx * 1.2, hh, cz + sz * 1.2, 5.5, 0.5, 5.5, "snow");
      crate(b, cx - sx * 1, cz - sz * 1, 1.2, "pink");

      // low L barriers, tall walls, cover cubes
      b.box(sx * 11, 0, sz * 10, 6, 1.2, 1.2, "ice");
      b.box(sx * 14, 0, sz * 13, 1.2, 1.2, 6, "ice");
      b.box(sx * 18, 0, sz * 6, 1.4, 3.2, 8, "deep");
      b.box(sx * 6, 0, sz * 18, 8, 3.2, 1.4, "deep");
      b.box(sx * 18, 3.2, sz * 6, 1.4, 1.0, 1.4, "pink");
      b.box(sx * 6, 3.2, sz * 18, 1.4, 1.0, 1.4, "pink");
      b.box(sx * 29, 0, sz * 8, 2, 1.6, 2, "ice");
      b.box(sx * 8, 0, sz * 27, 2, 1.6, 2, "ice");
      tree(b, sx * 33, sz * 14);
      tree(b, sx * 27, sz * 33);
      tree(b, sx * 33.5, sz * 3);
    }
  }
}

/* ------------------------------------------------------------------ */
/* jungle temple                                                       */
/* ------------------------------------------------------------------ */
function buildJungle(b: MapBuilder) {
  b.size(36, 36);
  b.mat("moss", { color: "#3f6b39", tex: "sand", tile: 3, rough: 1 });
  b.mat("grassJ", { color: "#4d7f42", tex: "sand", tile: 4, rough: 1 });
  b.mat("jStone", { color: "#8c8f74", tex: "tile", tile: 3, rough: 0.92 });
  b.mat("jDark", { color: "#5f6549", tex: "tile", tile: 3, rough: 0.95 });
  b.mat("jWood", { color: "#6b4a2c", tex: "plain", rough: 0.9 });
  b.mat("jLeaf", { color: "#2f7d3a", tex: "plain", rough: 1 });
  b.mat("jLeafL", { color: "#57a84a", tex: "plain", rough: 1 });
  b.mat("jVine", { color: "#3e8f46", tex: "none", rough: 1 });
  b.mat("jCliff", { color: "#46583f", tex: "tile", tile: 6, rough: 1 });
  b.mat("jWater", { color: "#2f8f8a", opacity: 0.78, rough: 0.05, metal: 0.2, tex: "none" });
  b.mat("jGold", { color: "#e6c15a", metal: 0.6, rough: 0.35, emissive: "#7a5c00", emissiveIntensity: 0.22, tex: "none" });
  b.mat("torch", { color: "#000", emissive: "#ffb347", emissiveIntensity: 2.8, tex: "none" });
  b.mat("rockJ", { color: "#6d6f5c", tex: "tile", tile: 2, rough: 1 });

  b.floor("moss");
  // dense jungle wall around the arena
  b.perimeter(5, 6, 11, ["jCliff", "jLeaf", "jLeafL", "jCliff"], 6);

  const tree = (x: number, z: number, h = 7, r = 1.1) => {
    b.box(x, 0, z, r, h, r, "jWood");
    for (let i = 0; i < 3; i++) {
      const s = 6.5 - i * 1.5;
      b.deco(x, h - 1.5 + i * 1.6, z, s, 1.5, s, i % 2 ? "jLeafL" : "jLeaf", false);
    }
    // roots
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b.deco(x + dx * 1.1, 0, z + dz * 1.1, 1.1, 0.7, 1.1, "jWood", false);
  };

  const bush = (x: number, z: number, s = 2.4) => {
    b.box(x, 0, z, s, 1.25, s, "jLeaf");
    b.deco(x, 1.25, z, s * 0.8, 0.7, s * 0.8, "jLeafL", false);
  };

  // point lights are expensive on phones: only a couple of torches cast light
  const torch = (x: number, y: number, z: number, withLight = false) => {
    b.box(x, y, z, 0.35, 1.4, 0.35, "jWood");
    b.deco(x, y + 1.4, z, 0.5, 0.45, 0.5, "torch", false);
    if (withLight) b.light("#ffb870", 22, x, y + 1.7, z, 18, 1.8);
  };

  // ---- central stepped pyramid (0.55 m steps: fully walkable) ----
  for (let i = 0; i < 8; i++) {
    const s = 26 - i * 2.4;
    b.box(0, i * 0.55, 0, s, 0.55, s, i % 2 ? "jStone" : "jDark");
  }

  // shrine on the summit
  for (const [sx, sz] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) b.pillar(sx, sz, 1.1, 3.2, "jStone", 4.4);
  b.box(0, 7.6, 0, 11, 0.6, 11, "jDark");
  b.deco(0, 8.2, 0, 9, 0.35, 9, "jStone", false);
  b.deco(0, 4.55, 0, 2.4, 0.2, 2.4, "jGold", false);
  b.deco(0, 4.75, 0, 1.1, 2.1, 1.1, "jGold", false);
  b.light("#ffe9a8", 30, 0, 6.4, 0, 24, 1.7);
  torch(-5.4, 4.4, 0);
  torch(5.4, 4.4, 0);

  // ---- canopy walkways ----
  const deckY = 4.6;
  for (const s of [-1, 1]) {
    // planks across the arena
    b.box(0, deckY, s * 15, 46, 0.35, 3, "jWood", { cast: true });
    b.box(s * 15, deckY, 0, 3, 0.35, 46, "jWood", { cast: true });
    // rope rails
    for (const e of [-1.5, 1.5]) {
      b.deco(0, deckY + 0.35, s * 15 + e, 46, 0.12, 0.12, "jVine", false);
      b.deco(s * 15 + e, deckY + 0.35, 0, 0.12, 0.12, 46, "jVine", false);
    }
    // supports
    for (const x of [-18, -6, 6, 18]) {
      b.pillar(x, s * 15, 0.7, deckY, "jWood");
      b.pillar(s * 15, x, 0.7, deckY, "jWood");
    }
    // bridges from the pyramid summit (4.4 m) out to the canopy ring (4.95 m)
    b.box(s * 10.6, 4.4, 0, 12, 0.35, 2.4, "jWood", { cast: true });
    b.box(0, 4.4, s * 10.6, 2.4, 0.35, 12, "jWood", { cast: true });
  }

  // ---- ruins ----
  for (const s of [-1, 1]) {
    b.box(s * 29, 0, 0, 2.2, 3.4, 14, "jStone");
    b.box(s * 29, 3.4, 0, 2.4, 0.4, 14.4, "jDark", { cast: false });
    for (const z of [-11, -4, 4, 11]) {
      b.pillar(s * 26, z, 1.2, 2.2, "jStone");
      b.deco(s * 26, 2.2, z, 1.3, 0.2, 1.3, "jGold", false);
    }
    b.box(s * 8, 0, s * 30, 10, 1.15, 1.4, "jStone");
    b.box(s * 30, 0, s * 8, 1.4, 1.15, 10, "jStone");
  }

  // ---- lagoon ----
  b.deco(-24, 0.03, 26, 13, 0.12, 10, "jWater", false);
  for (const [x, z] of [[-31, 20], [-17, 31], [-31, 32], [-16, 20]]) b.box(x, 0, z, 2.2, 1.1, 2.2, "rockJ");
  b.deco(-24, 0.1, 26, 15, 0.06, 12, "jWater", false);

  // ---- vegetation & cover ----
  tree(-30, -30, 8, 1.3);
  tree(30, 30, 8, 1.3);
  tree(30, -30, 7, 1.1);
  tree(-30, 30, 7, 1.1);
  tree(-6, 26, 6.5, 1);
  tree(6, -26, 6.5, 1);
  tree(24, 6, 6, 1);
  tree(-24, -6, 6, 1);

  bush(-8, 6, 2.6);
  bush(8, -6, 2.6);
  bush(-14, 16, 2.2);
  bush(14, -16, 2.2);
  bush(20, 20, 2.4);
  bush(-20, -20, 2.4);
  bush(-4, -14, 2.1);
  bush(4, 14, 2.1);

  // hanging vines on the ruin walls
  for (let i = 0; i < 8; i++) b.deco(-12 + i * 3.4, 3.4, -33.4, 0.25, 2.6 + (i % 3) * 0.6, 0.25, "jVine", false);

  torch(-13.6, 0.6, -13.6, true);
  torch(13.6, 0.6, 13.6, true);
  torch(-13.6, 0.6, 13.6);
  torch(13.6, 0.6, -13.6);
  torch(0, 0.6, 33);
  torch(0, 0.6, -33);
}

/* ------------------------------------------------------------------ */
/* 7. HARBOR DOCKS                                                     */
/* ------------------------------------------------------------------ */
function buildHarbor(b: MapBuilder) {
  b.size(38, 34);
  b.mat("plank", { color: "#8a6238", tex: "stripes", tile: 3, rough: 0.85 });
  b.mat("deck", { color: "#6f4f2c", tex: "stripes", tile: 5, rough: 0.9 });
  b.mat("cRed", { color: "#b5472f", tex: "metal", tile: 3, rough: 0.5, metal: 0.4 });
  b.mat("cBlue", { color: "#2f6fb0", tex: "metal", tile: 3, rough: 0.5, metal: 0.4 });
  b.mat("cTeal", { color: "#2f8f86", tex: "metal", tile: 3, rough: 0.5, metal: 0.4 });
  b.mat("steel", { color: "#7b828c", tex: "tile", rough: 0.4, metal: 0.7 });
  b.mat("rust", { color: "#9a5b34", tex: "metal", tile: 2, rough: 0.7, metal: 0.3 });
  b.mat("lamp", { color: "#000", emissive: "#ffcf8a", emissiveIntensity: 2.6, tex: "none" });
  b.floor("plank");

  b.perimeter(2.2, 2.6, 2.7, ["deck"], 6);

  // stacked containers
  const cont = (x: number, z: number, mat: string, y = 0) => b.box(x, y, z, 2.6, 2.6, 12, mat);
  const cm = ["cRed", "cBlue", "cTeal", "rust"];
  let ci = 0;
  for (const sx of [-1, 1])
    for (const z of [-24, -6, 12]) {
      cont(sx * 26, z, cm[ci++ % 4]);
      if (z === -6) cont(sx * 26.3, z, cm[ci++ % 4], 2.6);
    }
  for (const x of [-16, 0, 16]) b.box(x, 0, -27, 12, 2.6, 2.6, cm[ci++ % 4]);
  b.stairs(-26.3, 12.6, "px", 2, 5, 0.52, 1.0, "rust");

  // cranes
  for (const sx of [-1, 1]) {
    b.box(sx * 33, 0, 0, 2.2, 16, 2.2, "steel");
    b.box(sx * 33, 16, 0, 2.4, 0.6, 2.4, "rust", { solid: false });
    b.box(sx * 25, 15.2, 0, 16, 0.8, 1.4, "rust");
    b.box(sx * 25, 10.4, 0, 2.4, 2.0, 2.4, "cBlue");
  }

  // warehouse with a climbable roof
  b.box(0, 0, 22, 24, 6.2, 12, "deck");
  b.box(0, 6.2, 22, 25, 0.4, 13, "steel", { solid: false });
  for (const x of [-9, 0, 9]) b.box(x, 0, 15.8, 4, 4.2, 0.3, "cTeal");
  b.stairs(-13.2, 22, "px", 2.4, 7, 0.66, 0.95, "rust");
  for (const x of [-9, -3, 3, 9]) b.box(x, 6.6, 22, 1.6, 0.9, 1.6, "rust", { solid: false });

  // crates, bollards, drums
  for (const [x, z, sz2] of [[-20, -14, 1.6], [-18.4, -14.4, 1.6], [-19, -12.6, 1.4], [20, -14, 1.6], [21.6, -14.4, 1.4], [-18, 2, 1.6], [18, -2, 1.6], [4, -14, 1.6], [-4, 6, 1.6]]) crate(b, x, z, sz2, "rust");
  for (const x of [-30, -20, -10, 10, 20, 30]) for (const z of [-30, 30]) b.box(x, 0, z, 0.7, 0.9, 0.7, "steel");
  for (let i = 0; i < 3; i++) b.box(-6 + i * 1.3, 0, 8, 1, 1.4, 1, i % 2 ? "cRed" : "cBlue");

  // the tower everybody fights over
  tower(b, 18, 10, "steel", "rust", "deck");

  for (const x of [-24, 0, 24]) {
    b.box(x, 0, -2, 0.5, 8, 0.5, "steel");
    b.box(x, 8, -2, 1.6, 0.3, 1.6, "lamp", { solid: false, cast: false, preview: false });
    b.light("#ffcf8a", 55, x, 7.4, -2, 48, 1.6);
  }
}

/* ------------------------------------------------------------------ */
/* 8. TWIN CITADEL                                                     */
/* ------------------------------------------------------------------ */
function buildCitadel(b: MapBuilder) {
  b.size(34, 34);
  b.mat("stone", { color: "#c8b48c", tex: "tile", tile: 4, rough: 0.9 });
  b.mat("stoneD", { color: "#a8926a", tex: "tile", tile: 3, rough: 0.92 });
  b.mat("sand", { color: "#d9c49a", tex: "sand", tile: 5, rough: 0.95 });
  b.mat("trim", { color: "#e8d9b6", tex: "stripes", tile: 2, rough: 0.8 });
  b.mat("banner", { color: "#b23a3a", tex: "plain", rough: 0.9 });
  b.mat("gold", { color: "#e0b64a", tex: "none", rough: 0.35, metal: 0.6 });
  b.mat("moss", { color: "#7f9460", tex: "plain", rough: 1 });
  b.mat("lamp", { color: "#000", emissive: "#ffb35c", emissiveIntensity: 2.4, tex: "none" });
  b.floor("sand");

  // outer wall with four gates
  const H = 7.5;
  const gap = 5;
  for (const zs of [-1, 1]) {
    b.box(-(gap + 12), 0, zs * 34, 24, H, 2.4, "stone");
    b.box(gap + 12, 0, zs * 34, 24, H, 2.4, "stone");
    b.box(0, 4.4, zs * 34, gap * 2, H - 4.4, 2.4, "stoneD");
  }
  for (const xs of [-1, 1]) {
    b.box(xs * 34, 0, -(gap + 12), 2.4, H, 24, "stone");
    b.box(xs * 34, 0, gap + 12, 2.4, H, 24, "stone");
    b.box(xs * 34, 4.4, 0, 2.4, H - 4.4, gap * 2, "stoneD");
  }

  // battlements
  for (let i = -32; i <= 32; i += 4) {
    b.box(i, H, -34, 1.6, 1.2, 2.6, "trim", { solid: false });
    b.box(i, H, 34, 1.6, 1.2, 2.6, "trim", { solid: false });
    b.box(-34, H, i, 2.6, 1.2, 1.6, "trim", { solid: false });
    b.box(34, H, i, 2.6, 1.2, 1.6, "trim", { solid: false });
  }

  // central dais with four stairways
  b.box(0, 0, 0, 14, 1.5, 14, "stoneD");
  b.box(0, 1.5, 0, 12, 0.2, 12, "trim", { solid: false });
  for (const s of [-1, 1]) {
    b.stairs(s * 7, 0, s > 0 ? "px" : "nx", 3, 4, 0.375, 1.0, "stone");
    b.stairs(0, s * 7, s > 0 ? "pz" : "nz", 3, 4, 0.375, 1.0, "stone");
  }
  for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
    b.pillar(sx * 5, sz2 * 5, 1.2, 6, "stone", 1.5);
    b.box(sx * 5, 7.5, sz2 * 5, 1.6, 0.6, 1.6, "gold", { solid: false });
    b.box(sx * 5, 1.5, sz2 * 5, 2.2, 1.4, 2.2, "stoneD");
  }
  b.box(0, 6.6, 0, 11, 1.4, 11, "banner", { solid: false, cast: false });
  b.box(0, 8.0, 0, 3, 0.4, 3, "gold", { solid: false });

  // the two citadel towers
  tower(b, -20, -20, "stoneD", "stone", "trim");
  tower(b, 20, 20, "stoneD", "stone", "trim");

  // cover: broken walls and tents
  for (const [x, z, w, d] of [[-14, 4, 1.2, 9], [14, -4, 1.2, 9], [4, -16, 10, 1.2], [-4, 16, 10, 1.2]]) {
    b.box(x, 0, z, w, 2.4, d, "stone");
    b.box(x, 2.4, z, w + 0.2, 0.3, d + 0.2, "moss", { solid: false });
  }
  for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
    b.box(sx * 12, 0, sz2 * 12, 4, 0.3, 4, "sand", { solid: false });
    b.box(sx * 12, 2.6, sz2 * 12, 4.4, 0.3, 4.4, "banner", { solid: false });
    for (const px of [-1.6, 1.6]) b.box(sx * 12 + px, 0, sz2 * 12 + 1.8, 0.18, 2.6, 0.18, "gold");
    b.box(sx * 8, 0, sz2 * 8, 1, 1.4, 1, "stoneD");
  }
  for (const [x, z] of [[-26, 26], [26, -26], [0, -24], [0, 24], [-26, 0], [26, 0]]) {
    b.box(x, 0, z, 1.4, 1.6, 1.4, "stoneD");
    b.box(x, 1.6, z, 1.0, 0.3, 1.0, "lamp", { solid: false, cast: false, preview: false });
    b.light("#ffb35c", 40, x, 2.0, z, 26, 1.8);
  }
}

/* ------------------------------------------------------------------ */
/* 9. SHIPMENT (tight container yard)                                  */
/* ------------------------------------------------------------------ */
function buildShipment(b: MapBuilder) {
  b.size(26, 26);
  b.mat("yard", { color: "#5c6068", tex: "tile", tile: 3, rough: 0.95 });
  b.mat("lineY", { color: "#e0b93a", tex: "none" });
  b.mat("cRed", { color: "#9e3b2a", tex: "metal", tile: 2, rough: 0.6, metal: 0.35 });
  b.mat("cBlue", { color: "#2c5f8f", tex: "metal", tile: 2, rough: 0.6, metal: 0.35 });
  b.mat("cGreen", { color: "#3c6b46", tex: "metal", tile: 2, rough: 0.6, metal: 0.35 });
  b.mat("rust", { color: "#8a6040", tex: "metal", tile: 2, rough: 0.8, metal: 0.25 });
  b.mat("steel", { color: "#79808a", tex: "tile", rough: 0.4, metal: 0.7 });
  b.mat("wood", { color: "#a5793f", tex: "plain", rough: 0.85 });
  b.mat("tarp", { color: "#4a6b52", tex: "plain", rough: 0.95 });
  b.floor("yard");

  // low perimeter wall (you can shoot over it but not walk out)
  b.perimeter(1.6, 3.2, 3.0, ["steel"], 6);
  for (let i = -22; i <= 22; i += 6) {
    b.deco(i, 0, 0, 3, 0.03, 0.2, "lineY");
    b.deco(0, 0, i, 0.2, 0.03, 3, "lineY");
  }

  // the four container lanes that define the map
  const lanes: [number, number, string][] = [
    [-10, -9, "cRed"], [-10, 7, "cBlue"], [9, -8, "cGreen"], [10, 8, "cRed"],
    [-16, -2, "cBlue"], [16, 2, "cGreen"],
  ];
  for (const [x, z, mat] of lanes) {
    b.box(x, 0, z, 2.6, 2.7, 11, mat);
    // a walkable step over one lane so you can peek
    b.box(x, 2.7, z, 2.6, 0.15, 11, "rust", { solid: false });
  }
  // stacked pair in the middle
  b.box(0, 0, -14, 2.6, 2.7, 9, "rust");
  b.box(0, 2.7, -14, 2.6, 2.7, 9, "cBlue");
  b.box(0, 0, 15, 2.6, 2.7, 8, "cGreen");

  // crate clusters for cover in the middle
  const spots: [number, number][] = [
    [-5, -4], [-3.6, -4.4], [4, -3], [5.4, -4], [-4, 4], [6, 5], [-14, 14], [13, -14], [14, 13], [-13, -14],
  ];
  for (const [x, z] of spots) crate(b, x, z, 1.6, "wood");
  for (const [x, z] of [[-5, -4], [4, -3], [-4, 4]] as [number, number][]) b.box(x, 1.6, z, 1.3, 1.2, 1.3, "wood");

  // tarps and a small watch platform
  b.box(-16, 0, 14, 5, 0.3, 5, "tarp", { solid: false });
  b.box(16, 0, -14, 5, 0.3, 5, "tarp", { solid: false });
  b.box(0, 0, 0, 3.4, 1.1, 3.4, "steel");
  b.box(0, 1.1, 0, 2.6, 0.2, 2.6, "wood", { solid: false });

  // flood lights
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(sx * 23, 0, sz * 23, 0.5, 9, 0.5, "steel");
    b.box(sx * 23, 9, sz * 23, 1.4, 0.3, 1.4, "steel", { solid: false, cast: false });
    b.light("#e8f1ff", 60, sx * 23, 8.6, sz * 23, 60, 1.4);
  }
}


/* ------------------------------------------------------------------ */
/* 10. VILLA — two-storey house                                        */
/* ------------------------------------------------------------------ */
function buildVilla(b: MapBuilder) {
  b.size(24, 24);
  b.mat("lawn", { color: "#4a7a45", tex: "tile", tile: 4, rough: 0.95 });
  b.mat("path", { color: "#a89f8c", tex: "tile", tile: 2, rough: 0.9 });
  b.mat("stucco", { color: "#e7dcc4", tex: "plain", rough: 0.9 });
  b.mat("stucco2", { color: "#d3c3a4", tex: "plain", rough: 0.9 });
  b.mat("roof", { color: "#8c4a3a", tex: "tile", tile: 2, rough: 0.85 });
  b.mat("woodF", { color: "#a9773f", tex: "plain", rough: 0.8 });
  b.mat("woodF2", { color: "#8d5f31", tex: "plain", rough: 0.8 });
  b.mat("glassV", { color: "#9fd0e0", tex: "none", rough: 0.15, metal: 0.2 });
  b.mat("railV", { color: "#5a4634", tex: "plain", rough: 0.8 });
  b.mat("stoneV", { color: "#9c968a", tex: "tile", tile: 2, rough: 0.9 });
  b.mat("crateV", { color: "#b9884d", tex: "plain", rough: 0.85 });
  b.mat("sofa", { color: "#3f5a86", tex: "plain", rough: 0.9 });
  b.mat("rug", { color: "#8a3b46", tex: "plain", rough: 1 });
  b.mat("lampW", { color: "#000", emissive: "#ffe9c2", emissiveIntensity: 2.6, tex: "none" });
  b.mat("trunk", { color: "#5b4630", tex: "plain", rough: 0.95 });
  b.mat("leaf", { color: "#356b32", tex: "plain", rough: 0.95 });
  b.mat("leafSnow", { color: "#3f7a3a", tex: "plain", rough: 0.95 });
  b.mat("tire", { color: "#1c1f22", tex: "plain", rough: 0.95 });
  b.mat("glass", { color: "#9fd0e0", tex: "none", rough: 0.15, metal: 0.2 });
  b.floor("lawn");

  // garden wall + gate
  b.perimeter(1.2, 2.4, 2.9, ["stoneV"], 6);
  gapWall(b, "z", 24.6, -24, 24, -2.2, 2.2, 2.6, 1.2, "stoneV");
  b.pillar(-2.8, 24.6, 1.1, 3.2, "stoneV");
  b.pillar(2.8, 24.6, 1.1, 3.2, "stoneV");
  b.deco(0, 0, 16, 4, 0.04, 18, "path");
  b.deco(-14, 0, -6, 20, 0.04, 3, "path");

  /* ---------- ground floor shell ---------- */
  const W = 9, D = 7, H = 3.3;
  gapWall(b, "x", D, -W, W, -1.1, 1.1, H, 0.45, "stucco");          // front door
  gapWall(b, "x", -D, -W, W, -1.1, 1.1, H, 0.45, "stucco2");        // back door
  for (const sx of [-1, 1]) {
    const x = sx * W;
    gapWall(b, "z", x, -D, D, -4.2, -2.4, H, 0.45, "stucco");
    gapWall(b, "z", x, -D, D, 2.4, 4.2, H, 0.45, "stucco");
    for (const z of [-3.3, 3.3]) b.deco(x, 0.9, z, 0.14, 1.5, 1.8, "glassV", false);
  }
  b.box(0, 0, 0, W * 2 - 0.9, 0.12, D * 2 - 0.9, "woodF", { solid: false });
  gapWall(b, "z", 2.5, -D + 0.4, D - 0.4, -2.6, 1.2, H, 0.3, "stucco2");

  // staircase in the front-right corner, climbing toward the street
  b.stairs(6.6, -1.4, "pz", 2.2, 11, H / 11, 0.55, "woodF2");
  for (const z of [-1.2, 0.6, 2.4, 3.8]) b.deco(5.45, 0.2, z, 0.14, 0.9, 0.14, "railV", false);

  /* ---------- first floor slabs (leave the stairwell open) ---------- */
  b.box(0, H, -4.6, 17.6, 0.3, 4.6, "woodF2");          // back strip
  b.box(-2.2, H, 2.0, 13.2, 0.3, 8.6, "woodF2");        // left + middle
  b.box(6.6, H, 5.65, 4.4, 0.3, 2.5, "woodF2");         // landing at the top of the stairs
  // railings around the stairwell and the open edge
  b.box(4.4, H + 0.3, 0.8, 0.16, 0.95, 6.2, "railV");
  b.box(-2.2, H + 0.3, 6.3, 13.2, 0.95, 0.16, "railV");
  b.box(6.6, H + 0.3, 6.9, 4.4, 0.95, 0.16, "railV");

  /* ---------- upper storey walls ---------- */
  const H2 = H + 0.3;
  for (const sx of [-1, 1]) {
    b.box(sx * W, H2, 0, 0.45, H - 0.3, D * 2, "stucco");
    for (const z of [-3.3, 1.0, 4.6]) b.deco(sx * W, H2 + 0.8, z, 0.14, 1.4, 1.6, "glassV", false);
  }
  b.box(0, H2, D, W * 2, H - 0.3, 0.45, "stucco");
  b.box(0, H2, -D, W * 2, H - 0.3, 0.45, "stucco2");
  gapWall(b, "z", 0, -D + 0.4, -2.3, -5.4, -4.2, 2.4, 0.3, "stucco2", H2);
  b.deco(0, H2 + 0.9, 4.0, 1.4, 1.2, 0.12, "glassV", false);

  /* ---------- roof ---------- */
  const ROOF = H2 + H - 0.3;
  b.box(0, ROOF, 0, W * 2 + 0.8, 0.4, D * 2 + 0.8, "roof");
  b.box(0, ROOF + 0.4, 0, W * 2 + 0.8, 0.35, 0.3, "stucco");

  /* ---------- furniture ---------- */
  b.box(-4, 0.12, 3.6, 3.4, 0.7, 1.5, "sofa");
  b.box(-4, 0.12, 4.6, 3.4, 0.35, 0.4, "sofa");
  b.deco(1.2, 0.12, 3.4, 3.6, 0.05, 3.0, "rug", false);
  b.box(3.6, 0.12, -4.4, 2.2, 0.85, 1.1, "crateV");
  b.box(-6.2, 0.12, 1.0, 1.2, 1.6, 1.2, "crateV");
  b.box(-6.2, 1.72, 1.0, 1.0, 0.4, 1.0, "crateV", { solid: false });
  // upstairs: bed, desk and a crate stack to hide behind
  b.box(-6.4, H2, -5.2, 3.0, 0.55, 2.2, "crateV");
  b.box(-6.4, H2 + 0.55, -5.2, 2.8, 0.25, 2.0, "sofa");
  b.box(1.6, H2, -5.0, 1.6, 0.85, 1.6, "crateV");
  b.box(7.2, H2, 5.4, 1.4, 1.1, 2.4, "crateV");
  b.box(-2.4, H2, 1.0, 2.2, 0.8, 1.1, "crateV");

  // lights
  for (const [x, z, y] of [[0, 0, H - 0.2], [-2, 1.5, H2 + 2.4], [5, -3, 2.2]] as [number, number, number][]) {
    b.box(x, y, z, 0.5, 0.16, 0.5, "lampW", { solid: false, cast: false, preview: false });
    b.light("#ffe2b0", 28, x, y, z, 18, 1.5);
  }
  // garden
  tree(b, -14, 12);
  tree(b, 14, -12);
  tree(b, -17, -14);
  car(b, 14, 14, "x", "sofa");
  for (const [x, z] of [[-9, 16], [9, 16]] as [number, number][]) {
    b.box(x, 0, z, 0.5, 0.9, 0.5, "stoneV");
    b.box(x, 0.9, z, 0.9, 0.9, 0.9, "sofa", { solid: false });
  }
}

/* ------------------------------------------------------------------ */
/* 11. VAULT — indoor bunker with two bomb rooms                       */
/* ------------------------------------------------------------------ */
function buildVault(b: MapBuilder) {
  b.size(26, 26);
  b.mat("bFloor", { color: "#4e535c", tex: "tile", tile: 3, rough: 0.85 });
  b.mat("bWall", { color: "#59606c", tex: "metal", tile: 4, rough: 0.6, metal: 0.35 });
  b.mat("bWall2", { color: "#3f4652", tex: "metal", tile: 4, rough: 0.6, metal: 0.4 });
  b.mat("bCeil", { color: "#22262d", tex: "plain", rough: 0.95 });
  b.mat("bSteel", { color: "#78818f", tex: "tile", rough: 0.4, metal: 0.75 });
  b.mat("bHazard", { color: "#ffffff", tex: "stripes", tile: 2, rough: 0.7 });
  b.mat("bCrate", { color: "#8f6b3d", tex: "plain", rough: 0.85 });
  b.mat("bCrateG", { color: "#4d6b4a", tex: "metal", tile: 2, rough: 0.6, metal: 0.3 });
  b.mat("bDesk", { color: "#2f3945", tex: "tile", rough: 0.6, metal: 0.4 });
  b.mat("bGlass", { color: "#9ad0e4", tex: "none", rough: 0.2, metal: 0.2 });
  b.mat("bRed", { color: "#000", emissive: "#ff3b52", emissiveIntensity: 2.6, tex: "none" });
  b.mat("bBlue", { color: "#000", emissive: "#38bdf8", emissiveIntensity: 2.6, tex: "none" });
  b.mat("bLamp", { color: "#000", emissive: "#e8f4ff", emissiveIntensity: 3, tex: "none" });
  b.floor("bFloor");

  const H = 9.5;
  b.perimeter(2.4, H, H + 0.01, ["bWall"], 6.5);
  b.box(0, H, 0, 26 * 2 + 10, 1.2, 26 * 2 + 10, "bCeil", { cast: false, preview: false });
  for (let z = -20; z <= 20; z += 10) b.deco(0, H - 0.9, z, 52, 0.7, 0.7, "bSteel");
  for (const [x, z] of [[-13, -13], [13, -13], [-13, 13], [13, 13]] as [number, number][]) {
    b.pillar(x, z, 1.6, H, "bWall2");
    b.box(x, 0, z, 1.8, 1.4, 1.8, "bHazard");
  }

  // two bomb rooms, opening onto the middle lane
  for (const s of [-1, 1]) {
    const x0 = s * 7.2, x1 = s * 20.5;
    const ax = (x0 + x1) / 2, len = Math.abs(x1 - x0);
    // side + end walls
    b.wall(ax, -9.4, ax, 9.4, 0.7, 5.2, "bWall2");
    b.wall(x0, -9.4, x1, -9.4, 0.7, 5.2, "bWall2");
    b.wall(x0, 9.4, x1, 9.4, 0.7, 5.2, "bWall2");
    // the door side has a gap in the middle
    gapWall(b, "z", x0, -9.4, 9.4, -2.6, 2.6, 5.2, 0.7, "bWall2");
    // neon frame around the room opening
    b.neon(x0 + s * 0.5, 5.3, -2.9, 0.25, 0.25, 5.8, s < 0 ? "#ff3b52" : "#38bdf8");
    b.neon(x0 + s * 0.5, 5.3, 2.9, 0.25, 0.25, 5.8, s < 0 ? "#ff3b52" : "#38bdf8");
    b.deco(ax, 0, 0, len - 2, 0.05, len * 0.02 + 5, "bHazard", false);
    // site dressing: crates + a desk
    crate(b, ax - 3, -5.4, 1.7, "bCrate");
    crate(b, ax + 3, 5.4, 1.7, "bCrate");
    b.box(ax, 0, 7.2, 3.2, 0.9, 1.1, "bDesk");
    b.box(ax, 0.9, 7.2, 1.0, 0.5, 0.7, "bLamp", { solid: false, cast: false, preview: false });
    b.light(s < 0 ? "#ff6b7a" : "#7dd3fc", 55, ax, 6.5, 0, 26, 1.6);
    // site lettering on the floor
    b.deco(ax, 0.06, 0, 3.4, 0.03, 0.5, s < 0 ? "bRed" : "bBlue", false);
  }

  // central lane walls + cover
  b.wall(0, -12.4, 0, -3.2, 0.8, 3.4, "bWall");
  b.wall(0, 3.2, 0, 12.4, 0.8, 3.4, "bWall");
  b.box(0, 0, 0, 4.4, 1.2, 4.4, "bSteel");
  b.box(0, 1.2, 0, 3.6, 0.2, 3.6, "bHazard", { solid: false });
  for (const z of [-7.5, 7.5]) {
    crate(b, -2.6, z, 1.5, "bCrateG");
    crate(b, 2.6, z, 1.5, "bCrateG");
    b.light("#e8f4ff", 45, 0, 8.5, z, 24, 1.7);
    b.box(0, 8.9, z, 3.2, 0.16, 0.8, "bLamp", { solid: false, cast: false, preview: false });
  }
  for (const s of [-1, 1]) {
    b.deco(s * 5.4, 0, 0, 0.25, 0.04, 22, "bHazard", false);
    for (const z of [-19, -15, 15, 19]) crate(b, s * 11.5, z, 1.6, "bCrate");
  }
}

/* ------------------------------------------------------------------ */
/* 12. CIRCUIT — open stadium for speed and delivery                   */
/* ------------------------------------------------------------------ */
function buildCircuit(b: MapBuilder) {
  b.size(30, 30);
  b.mat("cAsphalt", { color: "#4b4f57", tex: "tile", tile: 4, rough: 0.95 });
  b.mat("cGrass", { color: "#456b3c", tex: "tile", tile: 5, rough: 1 });
  b.mat("cLine", { color: "#e8e8e8", tex: "none" });
  b.mat("cBarrier", { color: "#cfd3da", tex: "tile", tile: 2, rough: 0.6, metal: 0.2 });
  b.mat("cRed", { color: "#c0392b", tex: "plain", rough: 0.7 });
  b.mat("cSteel", { color: "#767f8c", tex: "tile", rough: 0.4, metal: 0.7 });
  b.mat("cTyre", { color: "#1f2226", tex: "plain", rough: 0.95 });
  b.mat("cStand", { color: "#8f96a3", tex: "tile", tile: 3, rough: 0.85 });
  b.mat("cCyan", { color: "#000", emissive: "#22d3ee", emissiveIntensity: 2.4, tex: "none" });
  b.mat("cPink", { color: "#000", emissive: "#f472b6", emissiveIntensity: 2.4, tex: "none" });
  b.mat("cScreen", { color: "#000", emissive: "#a3e635", emissiveIntensity: 2.2, tex: "none" });
  b.mat("cPlatform", { color: "#5a6068", tex: "tile", tile: 2, rough: 0.7 });
  b.floor("cAsphalt");

  // infield grass + painted track lines
  b.deco(0, 0.02, 0, 24, 0.04, 24, "cGrass", false);
  for (const r of [7.4, 13.4]) {
    b.deco(0, 0.05, r, r * 2, 0.03, 0.28, "cLine", false);
    b.deco(0, 0.05, -r, r * 2, 0.03, 0.28, "cLine", false);
    b.deco(r, 0.05, 0, 0.28, 0.03, r * 2, "cLine", false);
    b.deco(-r, 0.05, 0, 0.28, 0.03, r * 2, "cLine", false);
  }

  // low perimeter with tyre stacks
  b.perimeter(1.4, 1.5, 1.5, ["cBarrier"], 7.5);
  for (let x = -22; x <= 22; x += 7.5) {
    for (const sz of [-1, 1]) {
      for (let k = 0; k < 3; k++) b.deco(x, k * 0.34, sz * 22.4, 1.5, 0.32, 1.5, "cTyre", false);
    }
  }

  // central podium: a raised ring with two stairs
  b.box(0, 0, 0, 9, 1.1, 9, "cPlatform");
  b.box(0, 1.1, 0, 7.6, 0.16, 7.6, "cSteel", { solid: false });
  b.stairs(0, 4.2, "pz", 2.6, 5, 0.22, 0.42, "cPlatform");
  b.stairs(0, -4.2, "nz", 2.6, 5, 0.22, 0.42, "cPlatform");
  for (const s of [-1, 1]) {
    b.neon(s * 4.4, 1.15, 0, 0.22, 0.22, 7.4, "#22d3ee");
    b.neon(0, 1.15, s * 4.4, 7.4, 0.22, 0.22, "#f472b6");
  }
  b.light("#9be8ff", 50, 0, 3.4, 0, 26, 1.6);

  // four corner beacons + screens
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.pillar(sx * 17, sz * 17, 1.5, 9, "cSteel");
    b.box(sx * 17, 9, sz * 17, 3.2, 1.6, 3.2, "cScreen", { solid: false, cast: false });
    b.light(sx < 0 ? "#22d3ee" : "#f472b6", 40, sx * 17, 7.5, sz * 17, 22, 1.7);
    for (const d of [-1, 1]) {
      crate(b, sx * 17 + d * 3.4, sz * 17, 1.5, "cRed");
      crate(b, sx * 17, sz * 17 + d * 3.4, 1.5, "cSteel");
    }
  }

  // grandstands along two sides
  for (const sz of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      b.box(0, i * 0.9, sz * (23.4 + i * 1.1), 34, 0.9, 1.1, "cStand", { solid: true });
    }
    b.deco(0, 5.6, sz * 26, 34, 0.3, 0.3, "cCyan", false);
  }
  // scattered cover on the track
  for (const [x, z] of [[-9.5, 3.2], [9.5, -3.2], [3.4, 10.4], [-3.4, -10.4], [-16, 6], [16, -6]] as [number, number][]) {
    crate(b, x, z, 1.7, "cSteel");
    crate(b, x + 1.5, z + 1.2, 1.3, "cRed");
  }
}

/* ------------------------------------------------------------------ */
/* walkable sniper tower                                               */
/* ------------------------------------------------------------------ */
/**
 * A tower you can actually use: a ground room with a door on the north side,
 * a staircase inside along the east wall, and an open rooftop deck with a low
 * parapet at 4.2 m. Returns the spots a test (or a spawn point) may need.
 */
export function tower(b: MapBuilder, cx: number, cz: number, mat: string, trim: string, rail: string) {
  const W = 10;           // outer footprint
  const T = 0.7;          // wall thickness
  const H = 4.2;          // ground room height == deck height
  const half = W / 2;     // 5
  const inner = half - T; // 4.3
  const door = 1.4;       // half width of the north door

  // ground walls: north side is split so the door gap stays open
  b.box(cx, 0, cz - half, W, H, T, mat);
  b.box(cx - half, 0, cz, T, H, W, mat);
  b.box(cx + half, 0, cz, T, H, W, mat);
  b.box(cx - (door + (W / 2 - door) / 2), 0, cz + half, W / 2 - door, H, T, mat);
  b.box(cx + (door + (W / 2 - door) / 2), 0, cz + half, W / 2 - door, H, T, mat);
  b.box(cx, 2.6, cz + half, door * 2, H - 2.6, T, mat); // lintel over the door

  // interior staircase: starts by the south wall and climbs north along the east side
  const run = 0.86;
  const steps = 10;
  const sx = cx + 3.15;
  b.stairs(sx, cz + inner, "nz", 2.2, steps, H / steps, run, trim);

  // rooftop deck, leaving the staircase corridor open
  b.box(cx - 1.15, H, cz, inner + 2.0, 0.3, inner * 2, trim);
  // parapet ring
  const ph = 1.05;
  b.box(cx, H + 0.3, cz - half + 0.25, W, ph, 0.5, rail);
  b.box(cx, H + 0.3, cz + half - 0.25, W, ph, 0.5, rail);
  b.box(cx - half + 0.25, H + 0.3, cz, 0.5, ph, W, rail);
  b.box(cx + half - 0.25, H + 0.3, cz, 0.5, ph, W, rail);
  // corner posts
  for (const sx2 of [-1, 1])
    for (const sz2 of [-1, 1]) b.box(cx + sx2 * (half - 0.4), 0, cz + sz2 * (half - 0.4), 0.8, H + 3.2, 0.8, trim, { cast: true });
  // ground floor furniture so the inside is not empty
  b.box(cx - 2.6, 0, cz - 2.8, 1.8, 1.1, 1.8, rail);
  b.box(cx - 2.6, 1.1, cz - 2.8, 1.4, 0.9, 1.4, trim, { solid: false });
  return { cx, cz, deck: H + 0.3, stairBase: { x: sx, z: cz + inner - 0.4 } };
}

/* ------------------------------------------------------------------ */
/* definitions                                                         */
/* ------------------------------------------------------------------ */
/* ------------------------------------------------------------------ */
/* Milad Tower — the Tehran landmark at dusk                           */
/* ------------------------------------------------------------------ */
function buildMilad(b: MapBuilder) {
  b.size(34, 34);
  b.mat("mRoad", { color: "#3a3d45", tex: "tile", tile: 4, rough: 0.95 });
  b.mat("mWalk", { color: "#8e8b84", tex: "tile", tile: 2, rough: 0.9 });
  b.mat("mGrass", { color: "#3d5a3a", tex: "tile", tile: 5, rough: 1 });
  b.mat("mConcrete", { color: "#b9b6ad", tex: "tile", tile: 3, rough: 0.85 });
  b.mat("mConcrete2", { color: "#a29e94", tex: "tile", tile: 3, rough: 0.85 });
  b.mat("mSteel", { color: "#cfd4da", tex: "none", rough: 0.45, metal: 0.6 });
  b.mat("mGlass", { color: "#8fc7de", tex: "none", rough: 0.12, metal: 0.3 });
  b.mat("mDark", { color: "#2c3138", tex: "plain", rough: 0.8 });
  b.mat("mLamp", { color: "#000", emissive: "#ffd9a0", emissiveIntensity: 3.2, tex: "none" });
  b.mat("mNeon", { color: "#000", emissive: "#38bdf8", emissiveIntensity: 3.6, tex: "none" });
  b.mat("mRed", { color: "#000", emissive: "#ff3b3b", emissiveIntensity: 4, tex: "none" });
  b.mat("mPlanter", { color: "#7a6a52", tex: "plain", rough: 0.95 });
  b.mat("mLeaf", { color: "#2f6b39", tex: "plain", rough: 0.95 });
  b.floor("mWalk");

  /* ---------- the plaza: a wide ring of paving around the tower ---------- */
  for (const r of [8, 16, 24]) {
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      b.deco(Math.cos(a) * r, 0.02, Math.sin(a) * r, 0.9, 0.04, 0.9, "mConcrete", false);
    }
  }

  /* ---------- the tower itself ---------- */
  // three-legged base, tapering into the shaft
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    const x = Math.cos(a) * 3.4;
    const z = Math.sin(a) * 3.4;
    b.pillar(x, z, 2.6, 9, "mConcrete");
  }
  b.box(0, 8.4, 0, 7.4, 1.6, 7.4, "mConcrete2");
  // shaft: stacked rings that get narrower as they climb
  for (let i = 0; i < 9; i++) {
    const y = 10 + i * 2.6;
    const w = 3.6 - i * 0.22;
    b.box(0, y, 0, w, 2.5, w, i % 3 === 0 ? "mGlass" : "mConcrete");
    if (i % 2 === 0) {
      b.box(0, y + 2.5, 0, w + 0.35, 0.16, w + 0.35, "mSteel", { cast: false });
    }
    if (i % 4 === 1) b.light("#9bd8ff", 1.1, 0, y + 1, 0, 16);
  }
  // the pod: the famous inverted-Y head
  b.box(0, 33.2, 0, 11, 3.2, 11, "mConcrete");
  b.box(0, 36.4, 0, 13.4, 2.6, 13.4, "mGlass");
  b.box(0, 39, 0, 12.4, 1.4, 12.4, "mConcrete2");
  b.box(0, 40.4, 0, 8.2, 1.2, 8.2, "mSteel");
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    b.deco(Math.cos(a) * 6.9, 36.8, Math.sin(a) * 6.9, 0.9, 1.8, 0.9, "mNeon", false);
  }
  // antenna with the blinking aviation light (drawn as a red beacon)
  b.box(0, 42.4, 0, 0.5, 6, 0.5, "mSteel");
  b.box(0, 48.6, 0, 0.9, 0.9, 0.9, "mRed");
  b.light("#ff5b5b", 2.2, 0, 48.6, 0, 26);
  b.light("#bde9ff", 2.6, 0, 37, 0, 34);

  /* ---------- the park that surrounds it ---------- */
  b.mat("mPath", { color: "#c8bda6", tex: "tile", tile: 2, rough: 0.92 });
  for (const [x, z] of [[-18, -18], [18, -18], [-18, 18], [18, 18]]) {
    b.deco(x, 0.03, z, 9, 0.06, 9, "mPath", false);
  }
  // planters with trees, four of them, giving cover on every lane
  for (const [x, z] of [[-11, 0], [11, 0], [0, -11], [0, 11]]) {
    b.box(x, 0, z, 3.4, 0.7, 3.4, "mPlanter");
    b.box(x, 0.7, z, 0.6, 4.6, 0.6, "mDark");
    b.box(x, 4.4, z, 3.6, 1.6, 3.6, "mLeaf", { solid: false });
  }
  // low benches and bollards as waist-high cover
  for (const [x, z, w, d] of [[-6, 5, 3.2, 0.7], [6, -5, 3.2, 0.7], [5, 6, 0.7, 3.2], [-5, -6, 0.7, 3.2]]) {
    b.box(x, 0, z, w, 0.55, d, "mConcrete2");
  }
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    b.box(Math.cos(a) * 13.4, 0, Math.sin(a) * 13.4, 0.45, 1.05, 0.45, "mSteel");
  }
  // lamp posts around the ring
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const x = Math.cos(a) * 20;
    const z = Math.sin(a) * 20;
    b.box(x, 0, z, 0.3, 5.2, 0.3, "mSteel");
    b.box(x, 5.2, z, 1.1, 0.35, 1.1, "mLamp", { solid: false });
    b.light("#ffd9a0", 1.4, x, 5.4, z, 20);
  }

  /* ---------- edge: a ring road with barriers ---------- */
  b.perimeter(1.1, 2.6, 3.4, ["mConcrete2"], 8);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    const x = Math.cos(a) * 26;
    const z = Math.sin(a) * 26;
    b.box(x, 0, z, 1.9, 1.1, 1.1, i % 2 ? "mRed" : "mSteel");
  }

  /* ---------- a low service building for close-quarters fights ---------- */
  b.box(-22, 0, 20, 9, 3.4, 7, "mConcrete");
  b.box(-22, 3.4, 20, 9.6, 0.4, 7.6, "mDark");
  b.deco(-22, 1.4, 23.6, 3.2, 1.5, 0.16, "mGlass", false);
  b.box(-17.2, 0, 20, 0.6, 2.6, 0.6, "mConcrete2");
  b.stairs(12, 14, "pz", 3, 7, 0.42, 0.6, "mConcrete2");

  /* ---------- cars on the ring road ---------- */
  for (const [x, z, rot] of [[26, -6, 0], [-26, 8, 0], [8, 26, 1], [-9, -26, 1]]) {
    const w = rot ? 6.2 : 2.4;
    const d = rot ? 2.4 : 6.2;
    b.box(x, 0.3, z, w, 1.1, d, "mDark");
    b.box(x, 1.4, z, w * 0.72, 0.8, d * 0.72, "mGlass", { solid: false });
    b.light("#ffe6b8", 0.8, x, 0.9, z, 10);
  }
}

function buildRange(b: MapBuilder) {
  b.size(30, 34);
  b.mat("concrete", { color: "#8b8f96", tex: "tile", tile: 4, rough: 0.9 });
  b.mat("pad", { color: "#5b6069", tex: "tile", tile: 3, rough: 0.95 });
  b.mat("sand", { color: "#c9b184", tex: "sand", tile: 4, rough: 1 });
  b.mat("berm", { color: "#7a6446", tex: "tile", rough: 1 });
  b.mat("steel", { color: "#6b7280", metal: 0.8, rough: 0.35, tex: "none" });
  b.mat("hi", { color: "#f59e0b", tex: "none", emissive: "#b45309", emissiveIntensity: 0.4 });
  b.mat("cy", { color: "#22d3ee", tex: "none", emissive: "#0e7490", emissiveIntensity: 0.5 });
  b.mat("wood", { color: "#7b5230", tex: "plain" });
  b.mat("dark", { color: "#3a3f46", tex: "tile", rough: 0.9 });
  b.floor("concrete");
  b.perimeter(3, 4, 9, ["berm", "dark", "berm", "dark"], 5);

  // firing line + covered booths
  b.box(0, 0.05, 6, 34, 0.1, 3.2, "pad");
  b.box(0, 0.12, 4.4, 34, 0.06, 0.25, "hi");
  for (let i = -2; i <= 2; i++) {
    b.pillar(i * 8, 9.5, 0.35, 3.2, "steel");
    b.box(i * 8, 3.25, 8.2, 7.4, 0.22, 3.4, "dark");
    b.box(i * 8, 0.55, 6.8, 3.2, 1.1, 0.5, "wood");
  }

  // distance markers down the lanes
  for (const z of [-4, -19, -34]) {
    b.box(-29, 0.6, z, 0.5, 1.2, 0.5, "cy");
    b.box(29, 0.6, z, 0.5, 1.2, 0.5, "cy");
    b.box(0, 0.05, z, 34, 0.05, 0.16, "cy");
  }

  // berms behind the targets so misses read clearly
  for (let i = -3; i <= 3; i++) b.box(i * 8, 0.8, -30, 7.4, 1.6, 2.4, "berm");
  b.box(0, 0.4, -34, 34, 0.8, 4, "sand");

  // side cover to practice angles
  for (const sx of [-1, 1]) {
    b.box(sx * 20, 0.8, -8, 2.2, 1.6, 2.2, "steel");
    b.box(sx * 20, 0.35, 0.5, 3.4, 0.7, 1.2, "wood");
    b.box(sx * 24, 1.1, -20, 2.0, 2.2, 2.0, "dark");
  }
  // ammo crates you can shoot to feel the impact
  for (const [x, z] of [[-12, -6], [12, -6], [-6, -14], [6, -14]] as [number, number][]) {
    b.box(x, 0.3, z, 1.1, 0.6, 1.1, "wood");
    b.box(x, 0.9, z, 0.9, 0.6, 0.9, "wood");
  }
  b.light("#cfe8ff", 0.8, 0, 12, 2, 60);
}

export const MAPS: MapDef[] = [
  {
    id: "range", name: "Training Range", tagline: "Test every rifle", icon: "target", accent: "#22d3ee", difficulty: "Practice",
    desc: "A clean outdoor range: steel lanes at 10, 25 and 50 metres, covered firing booths and crates to shoot. Nothing fires back.",
    seed: 91, sky: ["#0e2a3d", "#2e6f8e", "#a9d6e5"], fog: "#9dc3d4", fogNear: 70, fogFar: 240,
    sun: { color: "#ffe3b0", intensity: 2.2, dir: [0.42, 0.5, -0.35] },
    hemi: { sky: "#bfe6f5", ground: "#4c5157", intensity: 1.0 }, envIntensity: 0.55, exposure: 1.05,
    weather: { kind: "motes", color: "#dff4ff", count: 120, size: 0.06, speed: 0.1, wind: 0.2 },
    ambient: "desert", clouds: true, sunDisc: "#ffe9c0", build: buildRange,
  },
  {
    id: "milad", name: "Milad Tower", tagline: "Dusk over the capital", icon: "tower", accent: "#a78bfa", difficulty: "Vertical",
    desc: "Tehran's Milad Tower at dusk: the pod lit above a paved ring, planters, benches and a service block for cover.",
    seed: 14, sky: ["#2a1d4a", "#8a4c6a", "#f0a27a"], fog: "#c78a76", fogNear: 55, fogFar: 210,
    sun: { color: "#ffb27a", intensity: 2.1, dir: [0.5, 0.32, -0.55] },
    hemi: { sky: "#b6a8e6", ground: "#4b4340", intensity: 0.95 }, envIntensity: 0.5, exposure: 1.04,
    weather: { kind: "motes", color: "#ffe0c0", count: 220, size: 0.09, speed: 0.12, wind: 0.25 },
    ambient: "city", clouds: true, sunDisc: "#ffc79a", build: buildMilad,
  },

  {
    id: "city", name: "Modern City", tagline: "Downtown showdown", icon: "city", accent: "#fb923c", difficulty: "Open",
    desc: "A sunset downtown with a plaza fountain, parked cars, shops with climbable roofs and towering skyscrapers.",
    seed: 22, sky: ["#2d4a8a", "#ff9a62", "#ffd1a1"], fog: "#e9a37c", fogNear: 45, fogFar: 170,
    sun: { color: "#ffb472", intensity: 2.4, dir: [-0.6, 0.45, 0.5] },
    hemi: { sky: "#9db4e8", ground: "#6b5d63", intensity: 0.9 }, envIntensity: 0.5, exposure: 1.0,
    weather: { kind: "motes", color: "#ffe2c0", count: 260, size: 0.1, speed: 0.15, wind: 0.2 },
    ambient: "city", clouds: true, sunDisc: "#ffd29a", build: buildCity,
  },
  {
    id: "desert", name: "Desert Arena", tagline: "Ruins of the sun", icon: "dunes", accent: "#f59e0b", difficulty: "Long range",
    desc: "A scorching canyon with a stepped pyramid, sandstone ruins, market tents and a hidden oasis.",
    seed: 33, sky: ["#3f8fe0", "#ffd9a0", "#ffeccc"], fog: "#f2d3a0", fogNear: 45, fogFar: 160,
    sun: { color: "#fff0cf", intensity: 3.0, dir: [0.4, 0.85, -0.3] },
    hemi: { sky: "#ffe9c4", ground: "#c99a5e", intensity: 0.95 }, envIntensity: 0.5, exposure: 1.05,
    weather: { kind: "dust", color: "#f3d9a4", count: 420, size: 0.12, speed: 0.1, wind: 2.4 },
    ambient: "desert", clouds: true, sunDisc: "#fff3cf", build: buildDesert,
  },
  {
    id: "industrial", name: "Industrial Building", tagline: "Warehouse warfare", icon: "factory", accent: "#facc15", difficulty: "Tight",
    desc: "A giant warehouse with stacked shipping containers, a central steel catwalk and heavy machinery.",
    seed: 44, sky: ["#14171d", "#262a31", "#262a31"], fog: "#2a2f37", fogNear: 25, fogFar: 110,
    sun: { color: "#cfe0ff", intensity: 0.9, dir: [0.3, 1, 0.2] },
    hemi: { sky: "#9fb0c8", ground: "#3a3f48", intensity: 0.75 }, envIntensity: 0.35, exposure: 1.1,
    weather: { kind: "motes", color: "#ffe9c0", count: 300, size: 0.09, speed: 0.12, wind: 0.1 },
    ambient: "industrial", indoor: true, build: buildIndustrial,
  },
  {
    id: "jungle", name: "Jungle Temple", tagline: "Overgrown ruins", icon: "palms", accent: "#22c55e", difficulty: "Close range",
    desc: "A humid rainforest temple: vine covered ruins, a stepped pyramid, plank walkways through the canopy and a misty lagoon.",
    seed: 77, sky: ["#1d4636", "#7fcf9a", "#e2f6e4"], fog: "#a9d8b5", fogNear: 30, fogFar: 130,
    sun: { color: "#fff2c4", intensity: 2.2, dir: [0.35, 0.9, -0.25] },
    hemi: { sky: "#d6efdd", ground: "#3f6b4a", intensity: 0.95 }, envIntensity: 0.5, exposure: 1.0,
    weather: { kind: "motes", color: "#d7ffb0", count: 140, size: 0.09, speed: 0.3, wind: 0.4 },
    ambient: "wind", clouds: true, sunDisc: "#fffbe6", build: buildJungle,
  },
  {
    id: "ice", name: "Ice Arena", tagline: "Frozen fortress", icon: "snow", accent: "#38bdf8", difficulty: "Balanced",
    desc: "Slippery-looking glaciers, igloo bunkers and a central frozen tower. Sniper ledges on the north and south edges.",
    seed: 11, sky: ["#5aa8ff", "#bfe3ff", "#eaf6ff"], fog: "#cfe8fb", fogNear: 40, fogFar: 150,
    sun: { color: "#fff6e6", intensity: 2.6, dir: [0.5, 0.8, 0.35] },
    hemi: { sky: "#cfe8ff", ground: "#8fb6d8", intensity: 1.0 }, envIntensity: 0.55, exposure: 1.0,
    weather: { kind: "snow", color: "#ffffff", count: 700, size: 0.14, speed: 2.2, wind: 0.7 },
    ambient: "wind", clouds: true, sunDisc: "#fff6d8", build: buildIce,
  },
  {
    id: "cyber", name: "Neon Cyber Arena", tagline: "Grid of the future", icon: "globe", accent: "#e879f9", difficulty: "Vertical",
    desc: "A glowing synthwave arena. Climb the sniper towers, cross the neon bridges and fight around the reactor core.",
    seed: 55, sky: ["#07061a", "#2a0f55", "#4a1a7a"], fog: "#1d0e3d", fogNear: 35, fogFar: 140,
    sun: { color: "#b58cff", intensity: 1.2, dir: [-0.4, 0.8, 0.5] },
    hemi: { sky: "#6a6cff", ground: "#1a1033", intensity: 0.9 }, envIntensity: 0.4, exposure: 1.1,
    weather: { kind: "sparks", color: "#7ef0ff", count: 360, size: 0.12, speed: 0.9, wind: 0.2 },
    ambient: "cyber", stars: true, build: buildCyber,
  },
  {
    id: "harbor", name: "Harbor Docks", tagline: "Cranes and containers", icon: "anchor", accent: "#38bdf8", difficulty: "Vertical",
    desc: "A sea port at dusk: stacked containers, two cranes, a warehouse roof and a steel tower with a rooftop deck.",
    seed: 91, sky: ["#123a5e", "#4d90c0", "#cfe6f5"], fog: "#a9c9dd", fogNear: 42, fogFar: 165,
    sun: { color: "#ffd9a8", intensity: 2.3, dir: [-0.5, 0.6, 0.4] },
    hemi: { sky: "#bcd9ec", ground: "#5c7286", intensity: 0.95 }, envIntensity: 0.5, exposure: 1.02,
    weather: { kind: "motes", color: "#ffe6c2", count: 220, size: 0.1, speed: 0.18, wind: 0.3 },
    ambient: "wind", clouds: true, sunDisc: "#ffd29a", build: buildHarbor,
  },
  {
    id: "citadel", name: "Twin Citadel", tagline: "Siege of the two towers", icon: "castle", accent: "#e0b64a", difficulty: "Balanced",
    desc: "A sun-baked fortress with two climbable towers, a raised central dais and banners everywhere.",
    seed: 63, sky: ["#3c7fc4", "#ffd9a0", "#ffeccc"], fog: "#efd6ab", fogNear: 45, fogFar: 160,
    sun: { color: "#fff1cf", intensity: 2.9, dir: [0.45, 0.8, -0.35] },
    hemi: { sky: "#ffe9c4", ground: "#b99a6a", intensity: 0.95 }, envIntensity: 0.5, exposure: 1.04,
    weather: { kind: "dust", color: "#f0d6a5", count: 320, size: 0.11, speed: 0.12, wind: 2.0 },
    ambient: "desert", clouds: true, sunDisc: "#fff3cf", build: buildCitadel,
  },
  {
    id: "shipment", name: "Shipment", tagline: "Containers at arm's length", icon: "container", accent: "#f59e0b", difficulty: "Tight",
    desc: "A tiny container yard. No long sightlines, no hiding places — everything happens inside 30 metres.",
    seed: 8, sky: ["#243447", "#5d7288", "#c6d4e2"], fog: "#93a3b5", fogNear: 22, fogFar: 90,
    sun: { color: "#e8f1ff", intensity: 2.6, dir: [0.3, 0.85, 0.4] },
    hemi: { sky: "#cfdceb", ground: "#5a6472", intensity: 0.95 }, envIntensity: 0.5, exposure: 1.03,
    weather: { kind: "dust", color: "#cfe2f5", count: 700, size: 0.08, speed: 7, wind: 0.5 },
    ambient: "industrial", clouds: true, sunDisc: "#eaf4ff", build: buildShipment,
  },
  {
    id: "villa", name: "Villa", tagline: "Two floors, one garden", icon: "house", accent: "#e7dcc4", difficulty: "Close",
    desc: "A quiet two-storey house with a garden wall. Stairs to the upper floor, balconies and tight rooms.",
    seed: 9, sky: ["#5fa8d3", "#a7d3ea", "#e8f4fb"], fog: "#cfe4f2", fogNear: 45, fogFar: 190,
    sun: { color: "#fff0d0", intensity: 2.9, dir: [0.55, 0.75, 0.3] },
    hemi: { sky: "#cfe8f7", ground: "#5d6b46", intensity: 1.0 }, envIntensity: 0.6, exposure: 1.05,
    weather: { kind: "motes", color: "#ffe9b0", count: 90, size: 0.05, speed: 0.5, wind: 0.6 },
    ambient: "wind", clouds: true, sunDisc: "#fff6d8", build: buildVilla,
  },
  {
    id: "vault", name: "Vault", tagline: "Two sites, no roof light", icon: "bank", accent: "#59606c", difficulty: "Indoor",
    desc: "An underground bunker cut in two bomb rooms. Every corridor is a choke point.",
    seed: 10, sky: ["#141820", "#1c222c", "#262d38"], fog: "#1b2029", fogNear: 18, fogFar: 80,
    sun: { color: "#dfe9ff", intensity: 1.2, dir: [0.2, 1, 0.1] },
    hemi: { sky: "#5a6b80", ground: "#232830", intensity: 0.7 }, envIntensity: 0.35, exposure: 1.0,
    weather: { kind: "none", color: "#ffffff", count: 1, size: 0.05, speed: 0.1, wind: 0 },
    ambient: "industrial", indoor: true, build: buildVault,
  },
  {
    id: "circuit", name: "Circuit", tagline: "Stadium laps and a podium", icon: "stadium", accent: "#22d3ee", difficulty: "Open",
    desc: "A floodlit stadium track around a raised podium. Long runs, nowhere to hide.",
    seed: 11, sky: ["#2a3f63", "#6a7fa8", "#cbd9f0"], fog: "#9fb2d0", fogNear: 60, fogFar: 220,
    sun: { color: "#e6f0ff", intensity: 2.3, dir: [-0.4, 0.8, 0.35] },
    hemi: { sky: "#d7e5fb", ground: "#4a5147", intensity: 1.05 }, envIntensity: 0.55, exposure: 1.06,
    weather: { kind: "dust", color: "#e8f2ff", count: 200, size: 0.05, speed: 2, wind: 0.7 },
    ambient: "wind", clouds: true, sunDisc: "#f2f8ff", build: buildCircuit,
  },
];

export const MAP_MAP: Record<string, MapDef> = Object.fromEntries(MAPS.map((m) => [m.id, m]));
export const getMap = (id: string) => MAP_MAP[id] || MAPS[0];

export const RANDOM_MAP_ID = "random";
export const isRandomMap = (id: string) => id === RANDOM_MAP_ID;

/** resolve "random" (or an unknown id) into a concrete map id */
export function pickMapId(id: string): string {
  if (isRandomMap(id)) return MAPS[Math.floor(Math.random() * MAPS.length)].id;
  return MAP_MAP[id] ? id : MAPS[0].id;
}

/* ------------------------------------------------------------------ */
/* top-down preview for menus                                          */
/* ------------------------------------------------------------------ */
const previewCache = new Map<string, string>();
export function mapPreviewURL(def: MapDef): string {
  const hit = previewCache.get(def.id);
  if (hit) return hit;
  const b = new MapBuilder(def.seed);
  def.build(b);
  const W = 360, H = Math.round((W * b.hz) / b.hx);
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  const pad = 6;
  const sx = (W - pad * 2) / (b.hx * 2);
  const sz = (H - pad * 2) / (b.hz * 2);
  const bg = b.mats[b.boxes[0].mat];
  const grad = c.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, bg.color);
  grad.addColorStop(1, "#000000");
  c.fillStyle = bg.color;
  c.fillRect(0, 0, W, H);
  c.fillStyle = "rgba(0,0,0,0.25)";
  c.fillRect(0, 0, W, H);
  const list = b.boxes.filter((x) => x.preview && x.y < 5 && x.h > 0.1 && x !== b.boxes[0]).sort((a, d) => a.y + a.h - (d.y + d.h));
  for (const bx of list) {
    const spec = b.mats[bx.mat];
    if (!spec || spec.additive) continue;
    const top = bx.y + bx.h;
    const col = new THREE.Color(spec.emissive && spec.color === "#000000" ? spec.emissive : spec.color);
    const lift = Math.min(0.55, top / 14);
    col.lerp(new THREE.Color("#ffffff"), lift * 0.7);
    const x = pad + (bx.x - bx.w / 2 + b.hx) * sx;
    const y = pad + (bx.z - bx.d / 2 + b.hz) * sz;
    c.fillStyle = "#" + col.getHexString();
    c.fillRect(x, y, Math.max(1.5, bx.w * sx), Math.max(1.5, bx.d * sz));
    if (top > 1.5) {
      c.strokeStyle = "rgba(0,0,0,0.35)";
      c.lineWidth = 1;
      c.strokeRect(x + 0.5, y + 0.5, Math.max(1, bx.w * sx - 1), Math.max(1, bx.d * sz - 1));
    }
  }
  void grad;
  const url = cv.toDataURL();
  previewCache.set(def.id, url);
  return url;
}
