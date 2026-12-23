import * as THREE from "three";

/* ------------------------------------------------------------------ */
/* weapon finishes (cosmetic only, no stats, no coins)                 */
/* ------------------------------------------------------------------ */
export interface FinishDef {
  id: string;
  name: string;
  fa: string;
  /** tint the whole body towards this colour */
  color: string;
  /** 0 = leave the gun exactly as modelled */
  blend: number;
  metal?: number;
  rough?: number;
  emissive?: string;
  /** little swatch gradient for the buttons */
  swatch: [string, string];
}

export const FINISHES: FinishDef[] = [
  { id: "stock", name: "Factory", fa: "کارخانه", color: "#ffffff", blend: 0, swatch: ["#5b6470", "#2a2f37"] },
  { id: "jungle", name: "Jungle", fa: "جنگلی", color: "#4d6b3a", blend: 0.78, rough: 0.85, swatch: ["#6d8a4a", "#3a4a28"] },
  { id: "desert", name: "Desert", fa: "شنی", color: "#c9a464", blend: 0.74, rough: 0.8, swatch: ["#e0c38c", "#a8813f"] },
  { id: "carbon", name: "Carbon", fa: "کربن", color: "#1b1f26", blend: 0.82, metal: 0.55, rough: 0.38, swatch: ["#3a4048", "#12151a"] },
  { id: "chrome", name: "Chrome", fa: "کروم", color: "#dfe8f2", blend: 0.62, metal: 1, rough: 0.14, swatch: ["#eef4fa", "#9fb0c0"] },
  {id:"diamond",name:"Diamond",fa:"الماسی",color:"#9fefff",blend:.83,metal:.75,rough:.12,emissive:"#174b78",swatch:["#a8feff","#5e5bb6"]},
  { id: "gold", name: "Gold", fa: "طلایی", color: "#e6b64a", blend: 0.66, metal: 1, rough: 0.26, swatch: ["#ffe08a", "#b8862a"] },
  { id: "neon", name: "Neon", fa: "نئون", color: "#2fd4e8", blend: 0.6, emissive: "#0ea5e9", swatch: ["#5ff0ff", "#0b6ea8"] },
  { id: "crimson", name: "Crimson", fa: "سرخابی", color: "#b3263a", blend: 0.7, emissive: "#7f1020", swatch: ["#e04a5c", "#6d1020"] },
];

export const getFinish = (id?: string | null): FinishDef => FINISHES.find((f) => f.id === id) || FINISHES[0];

/**
 * Recolour a freshly built viewmodel. Materials are cloned first so two guns
 * with different finishes never share a colour.
 */
export function applyFinish(root: THREE.Object3D, f: FinishDef | string | undefined) {
  const fin = typeof f === "string" || f === undefined ? getFinish(f) : f;
  if (fin.blend <= 0 && !fin.emissive && fin.metal === undefined && fin.rough === undefined) return;
  const tint = new THREE.Color(fin.color);
  // A finish paints the furniture only — stock, handguard, grip — never the
  // whole rifle. Models that mark no parts fall back to the old whole-body tint.
  let parts = false;
  root.traverse((o) => {
    if (parts) return;
    const m = o as THREE.Mesh;
    if (m.isMesh && m.userData?.paint === true) parts = true;
  });
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    if (parts && m.userData?.paint !== true) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const out = mats.map((mat) => {
      const s = mat as THREE.MeshStandardMaterial;
      if (!s || !s.isMeshStandardMaterial) return mat;
      const c = s.clone();
      // always tint from the colour the gun was modelled with, so re-applying
      // a finish never stacks on top of the previous one
      const base = typeof s.userData?.baseColor === "number" ? s.userData.baseColor : s.color.getHex();
      if (fin.blend > 0) c.color.setHex(base).lerp(tint, fin.blend);
      c.userData.baseColor = base;
      if (fin.metal !== undefined) c.metalness = fin.metal;
      if (fin.rough !== undefined) c.roughness = fin.rough;
      if (fin.emissive) {
        c.emissive = new THREE.Color(fin.emissive);
        c.emissiveIntensity = 0.75;
      }
      return c;
    });
    m.material = Array.isArray(m.material) ? out : out[0];
  });
}
