import { HAT_GEAR, PACK_GEAR, type Cosmetics } from "./cosmetics";
import {forge,furniture,uniform} from "./Forge";
import {isMelee,MARKSMEN,getWeapon} from "./weapons";
import {dressMannequin} from "./Showcase";
import * as THREE from "three";
import { drawFace, drawFlag, shade, type SkinDef } from "./skins";

/* ---------- shared caches ---------- */
let noiseTex: THREE.CanvasTexture | null = null;
function getNoise() {
  if (noiseTex) return noiseTex;
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const ctx = c.getContext("2d")!;
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) {
      const v = 222 + Math.floor(rnd() * 33);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(i, j, 1, 1);
    }
  noiseTex = new THREE.CanvasTexture(c);
  noiseTex.magFilter = THREE.NearestFilter;
  noiseTex.minFilter = THREE.NearestFilter;
  noiseTex.colorSpace = THREE.SRGBColorSpace;
  return noiseTex;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function std(color: string, o: { rough?: number; metal?: number; emissive?: string; ei?: number; opacity?: number; noise?: boolean } = {}) {
  const key = [color, o.rough, o.metal, o.emissive, o.ei, o.opacity, o.noise].join("|");
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.rough ?? 0.85,
      metalness: o.metal ?? 0,
      emissive: o.emissive ?? "#000000",
      emissiveIntensity: o.ei ?? 1,
      map: o.noise === false ? null : getNoise(),
      transparent: o.opacity !== undefined,
      opacity: o.opacity ?? 1,
      depthWrite: o.opacity === undefined,
    });
    matCache.set(key, m);
  }
  return m;
}

const geoCache = new Map<string, THREE.BoxGeometry>();
function geo(w: number, h: number, d: number) {
  const k = w + "," + h + "," + d;
  let g = geoCache.get(k);
  if (!g) {
    g = new THREE.BoxGeometry(w, h, d);
    geoCache.set(k, g);
  }
  return g;
}

const faceTexCache = new Map<string, THREE.CanvasTexture>();
function faceTexture(s: SkinDef) {
  const key = s.id + (s.stamp ? "|" + s.stamp : "");
  let t = faceTexCache.get(key);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d")!;
    drawFace(ctx, 128, s, false);
    t = new THREE.CanvasTexture(c);
    t.magFilter = THREE.NearestFilter;
    t.minFilter = THREE.NearestFilter;
    t.colorSpace = THREE.SRGBColorSpace;
    faceTexCache.set(key, t);
  }
  return t;
}

let flashTex: THREE.CanvasTexture | null = null;
export function getFlashTexture() {
  if (flashTex) return flashTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,220,130,0.95)");
  g.addColorStop(0.6, "rgba(255,140,40,0.35)");
  g.addColorStop(1, "rgba(255,100,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = "rgba(255,240,200,0.9)";
  x.fillRect(30, 2, 4, 60);
  x.fillRect(2, 30, 60, 4);
  flashTex = new THREE.CanvasTexture(c);
  flashTex.colorSpace = THREE.SRGBColorSpace;
  return flashTex;
}

function mesh(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, shadow = true) {
  const m = new THREE.Mesh(geo(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = false;
  parent.add(m);
  return m;
}

/* ---------- sniper rifle ---------- */
/** This part of the model takes the player's paint (finish). Everything else
 *  — receiver, barrel, optic — keeps the factory colour. */
const paint = <T extends THREE.Object3D>(m: T): T => { m.userData.paint = true; return m; };

/**
 * Bespoke bodies (the marksman series and the new automatics) are modelled
 * without naming their parts, so the stock is found by position: whatever sits
 * behind the grip and has some depth is the part the paint may recolour.
 */
function markRearward(g: THREE.Group) {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.paint === true) return;
    const geo = m.geometry;
    if (!geo) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) return;
    // the shared box geometries are built around the origin, so the offset
    // lives on the mesh, not in the geometry
    const depth = bb.max.z - bb.min.z;
    if (m.position.z > 0.14 && depth > 0.1) m.userData.paint = true;
  });
}

/** A rifle carried in the world is scaled to a believable length: the models
 *  are drawn 1.5-2 m long and used to be longer than the soldier holding them. */
function fitCarried(root: THREE.Object3D, target = 1.12) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const len = Math.max(0.2, box.max.z - box.min.z);
  if (len > 0.01) root.scale.multiplyScalar(target / len);
}

/** bodies that bring their own furniture and must not borrow the AWM set */
const BESPOKE = new Set(["rail", "heavy", "viper", "nova", "titan", "drake", "tundra", "smg", "ar", "sg", "pistol"]);

/* ---------- sniper rifle ---------- */
export function buildGun(style="awm"){
 const {group:g,muzzle}=baseGun(style);
 furniture(g,style);
 const def=getWeapon(style);
 const detail=std("#8695a4",{rough:.32,metal:.44,noise:false});
 const rubber=std("#1b2230",{rough:.55,noise:false});
 const accent=({falcon:"#9bdd67",tundra:"#83cfff",drake:"#ff485d",lynx:"#30dcff",solstice:"#f59027",ghost:"#b9da6c"} as Record<string,string>)[style];
 const tint=accent||def?.accent||"#feaa37";
 const light=std(tint,{metal:.22,emissive:tint,ei:.38,noise:false});
 // the bespoke bodies and the marksman series are complete on their own; only
 // the classic bolt-action still needs the bolt handle / handguard / rail set.
 // (stacking both sets was what made the guns look broken up close)
 if(!isMelee(style) && !BESPOKE.has(style) && MARKSMEN.indexOf(style)<0){
  // Rear aperture, safety catch and ribbed handguard, independent of the optic.
  for(const side of [-1,1]){
   mesh(g,.009,.044,.142,side*.042,-.005,.145,rubber,false);
   mesh(g,.011,.009,.075,side*.048,.004,.154,detail,false);
  }
  mesh(g,.063,.018,.044,0,.053,.198,detail,false);
  mesh(g,.041,.022,.023,0,.061,.201,rubber,false);
  mesh(g,.014,.007,.015,0,.068,.214,light,false);
  mesh(g,.083,.023,.205,0,.035,-.04,rubber,false);
  for(const z of [-.11,.04])mesh(g,.087,.014,.014,0,.034,z,detail,false);
  mesh(g,.084,.01,.046,0,.015,-.08,light,false);
  mesh(g,.081,.026,.055,0,-.05,.2,rubber,false);
  for(let j=0;j<3;j++)mesh(g,.062,.014,.077,0,-.075-j*.026,.08,detail,false);
  if(accent){
   const coat=std(style==="lynx"?"#acc5cb":style==="solstice"?"#b57d47":"#303947",{metal:.28,rough:.48});

   paint(mesh(g,.088,.09,.33,0,0,-.235,coat));
   for(let j=0;j<5;j++)mesh(g,.092,.039,.023,0,.006,-.34+.046*j,rubber,false);
   mesh(g,.096,.011,.255,0,-.021,-.236,light,false);
   paint(mesh(g,.088,.13,.186,0,-.012,.4,coat));
   mesh(g,.074,.1,.035,0,-.01,.484,light,false);
   mesh(g,.075,.075,.22,0,.012,muzzle.position.z+.13,rubber,false);
   mesh(g,.077,.077,.015,0,.012,muzzle.position.z+.068,light,false);
   if(style==="falcon"){
     paint(mesh(g,.074,.17,.092,0,-.124,.063,coat)).rotation.x=.15;
     mesh(g,.078,.018,.102,0,-.208,.052,light,false);
     for(let j=0;j<3;j++)mesh(g,.087,.02,.016,0,.071,-.2-j*.04,detail,false);
   }
   if(style==="drake"||style==="tundra")for(const sign of [-1,1]){
     paint(mesh(g,.024,.094,.59,sign*.052,.013,-.444,coat));mesh(g,.028,.014,.54,sign*.052,.02,-.44,light);
   }
   if(style==="solstice"){
    paint(mesh(g,.093,.092,.29,0,.122,-.104,coat));
    mesh(g,.075,.07,.012,0,.122,.046,light,false);
    for(let j=-1;j<=1;j+=2)mesh(g,.018,.22,.024,j*.063,-.112,-.34,detail).rotation.z=.37*j;
   }
  }
 }
 // a bespoke body without any painted part yet: take its stock
 if(!isMelee(style)){
  let marked=false;
  g.traverse((o)=>{ if(!marked && (o as THREE.Mesh).isMesh && o.userData.paint===true) marked=true; });
  if(!marked) markRearward(g);
 }
 return {group:g,muzzle};
}
function baseGun(style: string = "awm"): { group: THREE.Group; muzzle: THREE.Object3D } {
  const g = new THREE.Group();
  if(isMelee(style))return forge(style,g);
  const series=MARKSMEN.indexOf(style);
  if(series>=0)return [buildTitan,buildRail,buildHeavy,buildViper,buildNova][series%5](g);
  if(style==="drake")return buildRail(g);
  if(style==="tundra")return buildHeavy(g);
  if (style === "rail") return buildRail(g);
  if (style === "heavy") return buildHeavy(g);
  if (style === "viper") return buildViper(g);
  if (style === "nova") return buildNova(g);
  if (style === "titan") return buildTitan(g);
  if (style === "smg") return buildSmg(g);
  if (style === "ar") return buildAr(g);
  if (style === "sg") return buildShotgun(g);
  if (style === "pistol") return buildPistol(g);


  const dark = std("#23272e", { rough: 0.4, metal: 0.7, noise: false });
  const mid = std("#3a414d", { rough: 0.45, metal: 0.6, noise: false });
  const wood = std("#5b3d24", { rough: 0.8, noise: true });
  const lens = std("#6ad0ff", { rough: 0.05, metal: 0.2, emissive: "#2a90ff", ei: 0.7, noise: false });
  mesh(g, 0.07, 0.1, 0.5, 0, 0, 0, dark);
  mesh(g, 0.035, 0.035, 0.75, 0, 0.012, -0.6, mid);
  mesh(g, 0.055, 0.055, 0.09, 0, 0.012, -0.98, dark);
  paint(mesh(g, 0.06, 0.13, 0.34, 0, -0.025, 0.42, wood));
  paint(mesh(g, 0.05, 0.1, 0.08, 0, -0.09, 0.08, mid));
  mesh(g, 0.06, 0.06, 0.34, 0, 0.1, -0.05, dark);
  mesh(g, 0.075, 0.075, 0.05, 0, 0.1, -0.24, dark);
  mesh(g, 0.06, 0.06, 0.012, 0, 0.1, -0.268, lens, false);
  mesh(g, 0.04, 0.04, 0.05, 0, 0.055, -0.15, dark);
  mesh(g, 0.04, 0.04, 0.05, 0, 0.055, 0.08, dark);
  mesh(g, 0.05, 0.1, 0.08, 0, -0.09, 0.08, mid);
  mesh(g, 0.05, 0.12, 0.06, 0, -0.1, 0.24, dark);
  mesh(g, 0.012, 0.1, 0.012, 0.035, -0.07, -0.6, dark);
  mesh(g, 0.012, 0.1, 0.012, -0.035, -0.07, -0.6, dark);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.012, -1.05);
  g.add(muzzle);
  return { group: g, muzzle };
}

/* ------------------------------------------------------------------ */
/* automatic weapons: submachine gun, assault rifle, shotgun, pistol   */
/* ------------------------------------------------------------------ */
/** compact SMG — very fast cycle, short barrel, wire stock */
function buildSmg(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#232a36", { rough: 0.45, metal: 0.55, noise: false });
  const mid = std("#3a4552", { rough: 0.5, metal: 0.45, noise: false });
  const poly = std("#171c25", { rough: 0.62, noise: false });
  const glow = std("#3ef5c4", { rough: 0.1, metal: 0.2, emissive: "#12b892", ei: 0.9, noise: false });
  mesh(g, 0.072, 0.088, 0.4, 0, 0, -0.02, dark);
  mesh(g, 0.05, 0.02, 0.32, 0, 0.055, -0.04, mid, false);
  for (let i = 0; i < 5; i++) mesh(g, 0.052, 0.012, 0.022, 0, 0.068, -0.17 + i * 0.065, poly, false);
  mesh(g, 0.038, 0.038, 0.26, 0, 0.008, -0.3, mid);
  mesh(g, 0.05, 0.05, 0.07, 0, 0.008, -0.44, dark);
  mesh(g, 0.052, 0.016, 0.05, 0, 0.008, -0.42, glow, false);
  mesh(g, 0.046, 0.17, 0.07, 0, -0.115, 0.02, poly).rotation.x = -0.1;
  paint(mesh(g, 0.042, 0.115, 0.055, 0, -0.09, 0.15, mid)).rotation.x = 0.3;
  for (const s of [-1, 1]) mesh(g, 0.012, 0.012, 0.18, s * 0.026, 0.012, 0.26, poly, false);
  paint(mesh(g, 0.07, 0.075, 0.02, 0, 0.012, 0.35, poly));
  mesh(g, 0.048, 0.048, 0.13, 0, 0.1, -0.03, dark, false);
  mesh(g, 0.06, 0.06, 0.02, 0, 0.1, -0.1, glow, false);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.008, -0.48);
  g.add(muzzle);
  return { group: g, muzzle };
}

/** assault rifle — the all-round automatic */
function buildAr(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#282f3a", { rough: 0.42, metal: 0.6, noise: false });
  const mid = std("#3d4753", { rough: 0.5, metal: 0.45, noise: false });
  const poly = std("#1a1f27", { rough: 0.6, noise: false });
  const glow = std("#ffb54a", { rough: 0.12, metal: 0.25, emissive: "#ff8a1f", ei: 0.85, noise: false });
  mesh(g, 0.076, 0.092, 0.46, 0, 0, -0.04, dark);
  paint(mesh(g, 0.058, 0.058, 0.32, 0, 0.004, -0.4, mid));
  for (let i = 0; i < 4; i++) mesh(g, 0.062, 0.012, 0.026, 0, -0.026, -0.32 - i * 0.06, poly, false);
  mesh(g, 0.028, 0.028, 0.24, 0, 0.012, -0.62, dark);
  mesh(g, 0.046, 0.046, 0.07, 0, 0.012, -0.72, poly);
  mesh(g, 0.048, 0.014, 0.05, 0, 0.012, -0.7, glow, false);
  mesh(g, 0.05, 0.05, 0.3, 0, 0.06, -0.06, poly, false);
  for (let i = 0; i < 6; i++) mesh(g, 0.054, 0.01, 0.018, 0, 0.09, -0.19 + i * 0.055, mid, false);
  mesh(g, 0.045, 0.15, 0.08, 0, -0.1, -0.02, poly).rotation.x = -0.06;
  paint(mesh(g, 0.042, 0.12, 0.055, 0, -0.095, 0.13, mid)).rotation.x = 0.3;
  paint(mesh(g, 0.052, 0.075, 0.24, 0, 0.002, 0.3, poly));
  mesh(g, 0.03, 0.03, 0.06, 0, 0.002, 0.42, mid, false);
  mesh(g, 0.05, 0.05, 0.16, 0, 0.105, -0.08, dark, false);
  mesh(g, 0.064, 0.064, 0.02, 0, 0.105, -0.17, glow, false);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.012, -0.78);
  g.add(muzzle);
  return { group: g, muzzle };
}

/** pump shotgun — a cone of pellets at close range */
function buildShotgun(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#2a2118", { rough: 0.45, metal: 0.55, noise: false });
  const steel = std("#4a5361", { rough: 0.38, metal: 0.68, noise: false });
  const poly = std("#191d24", { rough: 0.62, noise: false });
  const glow = std("#ff7a3c", { rough: 0.12, metal: 0.2, emissive: "#ff5a1f", ei: 0.8, noise: false });
  mesh(g, 0.08, 0.09, 0.36, 0, 0, 0, dark);
  mesh(g, 0.046, 0.046, 0.52, 0, 0.022, -0.44, steel);
  mesh(g, 0.036, 0.036, 0.42, 0, -0.05, -0.38, steel);
  paint(mesh(g, 0.062, 0.062, 0.16, 0, -0.048, -0.34, poly));
  mesh(g, 0.062, 0.016, 0.05, 0, 0.052, -0.66, glow, false);
  mesh(g, 0.042, 0.11, 0.05, 0, -0.09, 0.11, poly).rotation.x = 0.28;
  paint(mesh(g, 0.058, 0.09, 0.28, 0, -0.012, 0.3, dark));
  mesh(g, 0.062, 0.05, 0.03, 0, -0.03, 0.45, poly, false);
  mesh(g, 0.02, 0.02, 0.16, 0, 0.06, -0.05, steel, false);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.022, -0.72);
  g.add(muzzle);
  return { group: g, muzzle };
}

/** sidearm — light, quick, single shot */
function buildPistol(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#242b36", { rough: 0.42, metal: 0.62, noise: false });
  const steel = std("#59636f", { rough: 0.34, metal: 0.72, noise: false });
  const poly = std("#171b22", { rough: 0.6, noise: false });
  const glow = std("#5cf0ff", { rough: 0.1, metal: 0.2, emissive: "#21b8d8", ei: 0.8, noise: false });
  mesh(g, 0.046, 0.062, 0.26, 0, 0.028, -0.05, dark);
  mesh(g, 0.04, 0.05, 0.18, 0, -0.01, 0.02, steel);
  mesh(g, 0.026, 0.026, 0.06, 0, 0.028, -0.2, poly);
  mesh(g, 0.028, 0.012, 0.04, 0, 0.028, -0.18, glow, false);
  paint(mesh(g, 0.044, 0.135, 0.062, 0, -0.075, 0.09, poly)).rotation.x = 0.22;
  mesh(g, 0.03, 0.035, 0.05, 0, 0.022, 0.09, dark, false);
  mesh(g, 0.008, 0.014, 0.012, 0, 0.062, -0.16, steel, false);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.028, -0.23);
  g.add(muzzle);
  return { group: g, muzzle };
}

function makeFlash(size: number) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: getFlashTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })
  );
  m.visible = false;
  const m2 = m.clone();
  m2.rotation.y = Math.PI / 2;
  m.add(m2);
  return m;
}

export interface AnimState {
  speed: number;
  onGround: boolean;
  pitch: number;
  dir: number;
  dead: boolean;
  time: number;
  /** seconds into an emote dance, -1 (or missing) when not dancing */
  dance?: number;
  /** which emote is playing (see dances.ts) */
  danceKind?: string;
  /** planted the bomb / defusing it: arms go down, knees bend */
  pose?: "plant" | "defuse" | "none";
  /** 0..1 blend for the pose */
  poseMix?: number;
}

/* ---------- character ---------- */
export class Character {
  root = new THREE.Group();
  body = new THREE.Group();
  upper = new THREE.Group();
  head = new THREE.Group();
  armL = new THREE.Group();
  armR = new THREE.Group();
  legL = new THREE.Group();
  legR = new THREE.Group();
  gunPivot = new THREE.Group();
  muzzle: THREE.Object3D;
  flash: THREE.Mesh;
  tag: THREE.Sprite;
  tagMat: THREE.SpriteMaterial;
  tagTex: THREE.CanvasTexture;
  phase = Math.random() * 6;
  recoil = 0;
  flashT = 0;
  deadT = 0;
  skin: SkinDef;
  private releaseKit?:()=>void;

  equip(id:string) {
    this.gunPivot.clear();
    const gun=buildGun(id);
    fitCarried(gun.group, isMelee(id) ? 0.82 : 1.12);
    this.gunPivot.add(gun.group);
    this.muzzle=gun.muzzle;
    this.muzzle.add(this.flash);
    return gun.group;
  }

  constructor(skin: SkinDef, name: string, shadows = true, weapon?:string, cos?: Cosmetics) {
    this.skin = skin;
    // worn gear replaces the skin's own helmet/backpack so nothing doubles up
    const s = cos
      ? { ...skin, gear: skin.gear.filter((g) => !HAT_GEAR.includes(g) && !PACK_GEAR.includes(g)) }
      : skin;
    const sh = shadows;
    this.root.add(this.body);

    // legs
    for (const side of [-1, 1]) {
      const leg = side < 0 ? this.legL : this.legR;
      const fem = s.build === "female";
      leg.position.set(side * (fem ? 0.11 : 0.125), 0.7, 0);
      mesh(leg, fem ? 0.21 : 0.25, 0.5, fem ? 0.22 : 0.25, 0, -0.25, 0, std(side < 0 ? s.pants : shade(s.pants, -0.08)), sh);
      mesh(leg, fem ? 0.23 : 0.26, 0.2, 0.3, 0, -0.6, -0.025, std(s.shoes, { rough: 0.6 }), sh);
      mesh(leg,.215,.115,.036,0,-.385,-.122,std(shade(s.pants,.1)),false);
      mesh(leg,.225,.03,.295,0,-.685,-.03,std(shade(s.shoes,.18)),false);
      this.body.add(leg);
    }

    // upper body
    this.upper.position.set(0, 0.7, 0);
    this.body.add(this.upper);
    const fw = s.build === "female";
    mesh(this.upper, fw ? 0.42 : 0.5, 0.7, fw ? 0.23 : 0.26, 0, 0.35, 0, std(s.shirt), sh);
    mesh(this.upper, fw ? 0.46 : 0.51, 0.08, fw ? 0.25 : 0.27, 0, 0.04, 0, std(s.accent));
    mesh(this.upper, 0.2, 0.2, 0.02, 0, 0.47, fw ? -0.12 : -0.135, std(s.accent), false);
    mesh(this.upper, fw ? 0.44 : 0.5, 0.1, fw ? 0.25 : 0.27, 0, 0.64, 0, std(shade(s.shirt, 0.12)), false);

    // Harness follows each outfit's original palette. Keep faces, insignia and hair unobstructed.
    const trim=std(shade(s.shirt,-.23),{metal:.18,rough:.68}),seam=std(shade(s.accent,.09),{metal:.21});
    for(const sign of [-1,1]){
      mesh(this.upper,.056,.51,.027,sign*(fw?.137:.163),.356,fw?-.124:-.14,trim,false);
      mesh(this.upper,.062,.052,.034,sign*(fw?.137:.163),.5,fw?-.139:-.154,seam,false);
      mesh(this.upper,.115,.133,.071,sign*.122,.123,-.151,std(shade(s.pants,.11)),false);
    }
    mesh(this.upper,.105,.069,.026,0,.055,-.155,seam,false);
    // head
    this.head.position.set(0, 0.7, 0);
    this.upper.add(this.head);
    const hs = std(s.skin);
    const hairBack = s.hairStyle !== "none" ? std(s.hair) : hs;
    const faceMat = new THREE.MeshStandardMaterial({ map: faceTexture(s), roughness: 0.9 });
    const headMats = [hs, hs, s.hairStyle !== "none" ? std(s.hair) : hs, std(shade(s.skin, -0.15)), hairBack, faceMat];
    const hm = new THREE.Mesh(geo(0.5, 0.5, 0.5), headMats);
    hm.position.y = 0.25;
    hm.castShadow = sh;
    this.head.add(hm);
    this.addHair(s);
    this.addGear(s);
    if (cos) this.addCosmetics(cos, s);
    if (s.flag) {
      const cv = document.createElement("canvas");
      cv.width = 30;
      cv.height = 20;
      const ctx = cv.getContext("2d")!;
      drawFlag(ctx, 0, 0, 30, 20, s.flag);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.11), new THREE.MeshBasicMaterial({ map: tex }));
      patch.position.set(-0.15, 0.5, -0.135);
      this.upper.add(patch);
    }

    // arms (holding the rifle)
    for (const side of [-1, 1]) {
      const arm = side < 0 ? this.armL : this.armR;
      arm.rotation.order = "YXZ";
      arm.position.set(side * 0.37, 0.66, 0);
      mesh(arm, 0.24, 0.45, 0.24, 0, -0.225, 0, std(s.shirt), sh);
      mesh(arm, 0.22, 0.27, 0.22, 0, -0.575, 0, std(s.skin), sh);
      mesh(arm,.237,.055,.237,0,-.51,0,std(s.accent),false);
      mesh(arm,.226,.083,.226,0,-.642,0,std(s.shoes),false);
      if(s.id==="dusk"){
        mesh(arm,.277,.155,.278,0,-.11,0,std(s.gearColor,{metal:.32}),false);
        mesh(this.upper,.098,.48,.045,side*.15,.36,-.135,std(shade(s.pants,.14)));
        mesh(this.upper,.09,.065,.055,side*.15,.44,-.15,std(s.accent),false);
        mesh(this.head,.08,.186,.13,side*.283,.255,.025,std(s.shoes),false);
      }
      this.upper.add(arm);
    }
    this.armR.rotation.set(Math.PI / 2 - 0.05, 0.5, 0);
    this.armL.rotation.set(Math.PI / 2 - 0.1, -0.55, 0);

    // gun
    const gun = buildGun(weapon||s.gun);
    fitCarried(gun.group, isMelee(weapon||s.gun) ? 0.82 : 1.12);
    // every body is authored around its own origin, so the rifle is seated on
    // the pivot from its real bounding box: stock at the shoulder, body centred
    // between the gloves. Fixed offsets left the new rifles floating.
    gun.group.updateMatrixWorld(true);
    const gb = new THREE.Box3().setFromObject(gun.group);
    const gs = gb.getSize(new THREE.Vector3());
    gun.group.position.set(
      -(gb.min.x + gs.x / 2),
      -(gb.min.y + gs.y * 0.35),
      -(gb.max.z - 0.1)
    );
    this.gunPivot.position.set(0.07, 0.62, -0.55);
    this.gunPivot.add(gun.group);
    this.upper.add(this.gunPivot);
    this.muzzle = gun.muzzle;
    this.flash = makeFlash(0.7);
    this.flash.position.set(0, 0, -0.1);
    this.muzzle.add(this.flash);

    // name tag
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 64;
    this.tagTex = new THREE.CanvasTexture(cv);
    this.tagTex.colorSpace = THREE.SRGBColorSpace;
    this.tagMat = new THREE.SpriteMaterial({ map: this.tagTex, transparent: true, depthWrite: false, depthTest: true });
    this.tag = new THREE.Sprite(this.tagMat);
    this.tag.position.y = 2.28;
    this.tag.renderOrder = 20;
    this.root.add(this.tag);
    this.setName(name);
    if(["glacier","flamewing","novaops","onyx","mako","solaris","lotus","forge","striker","pulse","shale","aurora"].includes(s.id))this.releaseKit=dressMannequin(this);
    uniform(this);
  }

  /** "self" | "ally" | "enemy" — allies are blue and visible through walls */
  private tagStyle = "";
  setName(name: string) {
    this.tagName = name;
    this.paintTag();
  }

  setTagStyle(style: "self" | "ally" | "enemy") {
    if (style === this.tagStyle) return;
    this.tagStyle = style;
    // squad mates glow through geometry so you can always tell who is with you
    this.tagMat.depthTest = style !== "ally";
    this.paintTag();
  }

  private tagName = "";
  private paintTag() {
    const cv = this.tagTex.image as HTMLCanvasElement;
    const c = cv.getContext("2d")!;
    const name = this.tagName || "";
    const ally = this.tagStyle === "ally";
    const enemy = this.tagStyle === "enemy";
    c.clearRect(0, 0, 256, 64);
    const pill = (x: number, y: number, w: number, h: number, r: number) => {
      c.beginPath();
      if (typeof c.roundRect === "function") c.roundRect(x, y, w, h, r);
      else c.rect(x, y, w, h);
      c.fill();
    };
    // pill so friend and foe never look alike
    if (ally || enemy) {
      c.globalAlpha = 0.92;
      c.fillStyle = ally ? "#38bdf8" : "#ff4d6a";
      pill(12, 6, 232, 44, 12);
      c.globalAlpha = 1;
    }
    c.fillStyle = "rgba(0,0,0,0.55)";
    pill(18, 11, 220, 34, 9);
    let fs = 34;
    c.font = `800 ${fs}px Nunito, system-ui, sans-serif`;
    while (c.measureText(name).width > 236 && fs > 14) {
      fs -= 2;
      c.font = `800 ${fs}px Nunito, system-ui, sans-serif`;
    }
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = 6;
    c.strokeStyle = "rgba(0,0,0,0.9)";
    c.strokeText(name, 128, 29);
    c.fillStyle = ally ? "#bae6fd" : enemy ? "#ffd8de" : "#ffffff";
    c.fillText(name, 128, 29);
    this.tagTex.needsUpdate = true;
    this.tag.scale.set(1.9, 0.475, 1);
  }

  setTagScale(k: number) {
    this.tag.scale.set(1.9 * k, 0.475 * k, 1);
    this.tag.position.y = 2.2 + 0.1 * k;
  }

  private addHair(s: SkinDef) {
    const hair = std(s.hair);
    const h = this.head;
    switch (s.hairStyle) {
      case "short":
        mesh(h, 0.53, 0.14, 0.53, 0, 0.45, 0, hair);
        mesh(h, 0.53, 0.34, 0.06, 0, 0.31, 0.235, hair);
        break;
      case "long":
        mesh(h, 0.53, 0.14, 0.53, 0, 0.45, 0, hair);
        mesh(h, 0.54, 0.7, 0.07, 0, 0.17, 0.235, hair);
        mesh(h, 0.07, 0.5, 0.4, 0.26, 0.2, 0.05, hair);
        mesh(h, 0.07, 0.5, 0.4, -0.26, 0.2, 0.05, hair);
        break;
      case "spiky":
        mesh(h, 0.53, 0.1, 0.53, 0, 0.46, 0, hair);
        for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [0, 0], [-0.15, 0.15], [0.15, 0.15]]) mesh(h, 0.12, 0.16, 0.12, x, 0.58, z, hair);
        break;
      case "hood":
        mesh(h, 0.6, 0.6, 0.09, 0, 0.26, 0.27, hair);
        mesh(h, 0.6, 0.09, 0.6, 0, 0.55, 0, hair);
        mesh(h, 0.09, 0.6, 0.6, 0.28, 0.25, 0, hair);
        mesh(h, 0.09, 0.6, 0.6, -0.28, 0.25, 0, hair);
        break;
      default:
        break;
    }
  }

  /** hat / mask / backpack chosen by the player */
  private addCosmetics(cos: Cosmetics, s: SkinDef) {
    const h = this.head;
    const cloth = std(s.gearColor || s.shirt, { rough: 0.7, metal: 0.1 });
    const dark = std("#12161f", { rough: 0.6, metal: 0.3 });
    const metal = std(shade(s.gearColor || "#8b98ab", 0.1), { rough: 0.35, metal: 0.85 });
    const glow = std("#0b1018", { rough: 0.3, metal: 0.4, emissive: s.accent, ei: 0.9 });
    switch (cos.hat) {
      case "cap":
        mesh(h, 0.56, 0.13, 0.56, 0, 0.52, 0, cloth);
        mesh(h, 0.5, 0.06, 0.22, 0, 0.47, -0.34, cloth, false);
        mesh(h, 0.12, 0.06, 0.12, 0, 0.59, 0.16, std(s.accent), false);
        break;
      case "helmet":
        mesh(h, 0.6, 0.2, 0.6, 0, 0.53, 0, metal);
        mesh(h, 0.62, 0.06, 0.62, 0, 0.43, 0, std(shade(s.gearColor || "#8b98ab", -0.3)));
        mesh(h, 0.1, 0.24, 0.4, 0.31, 0.36, 0.04, metal, false);
        mesh(h, 0.1, 0.24, 0.4, -0.31, 0.36, 0.04, metal, false);
        mesh(h, 0.22, 0.1, 0.06, 0.16, 0.55, -0.28, glow, false);
        break;
      case "crown":
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          mesh(h, 0.07, 0.18, 0.07, Math.cos(a) * 0.22, 0.62, Math.sin(a) * 0.22, std("#fbbf24", { metal: 0.9, rough: 0.25 }), false);
        }
        mesh(h, 0.5, 0.06, 0.5, 0, 0.53, 0, std("#f59e0b", { metal: 0.9, rough: 0.3 }), false);
        break;
      case "astro":
        mesh(h, 0.62, 0.62, 0.62, 0, 0.32, 0, std("#dbeafe", { rough: 0.1, metal: 0.2 }), false);
        mesh(h, 0.5, 0.34, 0.5, 0, 0.26, 0.02, glow, false);
        break;
      case "kabuto":
        mesh(h, 0.64, 0.18, 0.64, 0, 0.54, 0, metal);
        mesh(h, 0.7, 0.08, 0.3, 0, 0.5, -0.3, std(s.accent), false);
        mesh(h, 0.16, 0.1, 0.16, 0, 0.64, 0.1, std("#f2c14e", { metal: 0.9, rough: 0.3 }), false);
        break;
      case "tricorn":
        mesh(h, 0.72, 0.08, 0.56, 0, 0.5, 0, dark);
        mesh(h, 0.52, 0.16, 0.52, 0, 0.58, 0, dark);
        mesh(h, 0.2, 0.05, 0.2, 0, 0.5, -0.3, std(s.accent), false);
        break;
      default:
        break;
    }
    switch (cos.mask) {
      case "balaclava":
        mesh(h, 0.54, 0.34, 0.54, 0, 0.24, 0, dark);
        mesh(h, 0.42, 0.1, 0.03, 0, 0.3, -0.28, std("#0b0f16"), false);
        break;
      case "visor":
        mesh(h, 0.52, 0.12, 0.05, 0, 0.33, -0.27, glow, false);
        mesh(h, 0.54, 0.05, 0.08, 0, 0.27, -0.26, std("#0b1018", { metal: 0.8, rough: 0.3 }), false);
        break;
      case "gas":
        mesh(h, 0.5, 0.2, 0.16, 0, 0.26, -0.24, dark);
        {
          const filter = mesh(h, 0.16, 0.2, 0.16, 0, 0.16, -0.32, std("#4b5563", { metal: 0.7, rough: 0.4 }));
          filter.rotation.x = 0.4;
        }
        mesh(h, 0.42, 0.1, 0.04, 0, 0.36, -0.27, std("#22d3ee", { rough: 0.2, metal: 0.3, emissive: "#0e7490", ei: 0.7 }), false);
        break;
      default:
        break;
    }
    const u = this.upper;
    switch (cos.pack) {
      case "backpack":
        mesh(u, 0.46, 0.5, 0.24, 0, 0.36, 0.26, cloth);
        mesh(u, 0.4, 0.12, 0.06, 0, 0.2, 0.4, std(shade(s.gearColor || "#6b7280", -0.3)), false);
        mesh(u, 0.08, 0.34, 0.06, 0.17, 0.42, -0.16, dark, false);
        mesh(u, 0.08, 0.34, 0.06, -0.17, 0.42, -0.16, dark, false);
        break;
      case "radio":
        mesh(u, 0.4, 0.34, 0.2, 0, 0.34, 0.28, dark);
        mesh(u, 0.02, 0.4, 0.02, 0.15, 0.62, 0.28, std("#cbd5e1", { metal: 0.9 }), false);
        mesh(u, 0.14, 0.08, 0.1, 0, 0.4, 0.4, std("#22d3ee", { metal: 0.2, rough: 0.4, emissive: "#0e7490", ei: 0.8 }), false);
        break;
      case "cape":
        mesh(u, 0.56, 0.95, 0.06, 0, 0.1, 0.3, std(s.accent, { rough: 0.85 }));
        mesh(u, 0.5, 0.1, 0.1, 0, 0.58, 0.26, std(shade(s.accent, -0.3)), false);
        break;
      default:
        break;
    }
  }

  private addGear(s: SkinDef) {
    const h = this.head;
    const gc = std(s.gearColor, { rough: 0.6, metal: 0.2 });
    for (const g of s.gear) {
      switch (g) {
        case "helmet":
          mesh(h, 0.6, 0.22, 0.6, 0, 0.55, 0, gc);
          mesh(h, 0.6, 0.38, 0.08, 0, 0.34, 0.28, gc);
          mesh(h, 0.08, 0.3, 0.44, 0.29, 0.38, 0.04, gc);
          mesh(h, 0.08, 0.3, 0.44, -0.29, 0.38, 0.04, gc);
          mesh(h, 0.62, 0.05, 0.62, 0, 0.44, 0, std(shade(s.gearColor, -0.35)));
          break;
        case "antenna":
          mesh(h, 0.04, 0.24, 0.04, 0.12, 0.62, 0, std("#9ca3af", { metal: 0.8, rough: 0.3 }));
          mesh(h, 0.1, 0.1, 0.1, 0.12, 0.78, 0, std("#000000", { emissive: s.gearColor, ei: 2, noise: false }), false);
          mesh(h, 0.54, 0.06, 0.54, 0, 0.51, 0, std("#7b8794", { metal: 0.7, rough: 0.4 }));
          break;
        case "tricorn":
          mesh(h, 0.52, 0.16, 0.52, 0, 0.58, 0, gc);
          mesh(h, 0.82, 0.05, 0.82, 0, 0.5, 0, gc);
          mesh(h, 0.24, 0.05, 0.24, 0, 0.5, -0.45, gc);
          mesh(h, 0.1, 0.1, 0.01, 0, 0.58, -0.265, std("#f5f5f4", { noise: false }), false);
          break;
        case "astro":
          mesh(h, 0.68, 0.68, 0.68, 0, 0.25, 0, std("#bfeeff", { opacity: 0.22, rough: 0.05, metal: 0.1, noise: false }), false);
          mesh(h, 0.64, 0.09, 0.64, 0, -0.06, 0, std("#f8fafc", { rough: 0.4, metal: 0.2 }));
          mesh(h, 0.4, 0.04, 0.02, 0, 0.5, -0.34, std("#000000", { emissive: "#ffe28a", ei: 1.2, noise: false }), false);
          break;
        case "kabuto":
          mesh(h, 0.6, 0.22, 0.6, 0, 0.55, 0, gc);
          mesh(h, 0.62, 0.12, 0.1, 0, 0.12, 0.29, gc);
          mesh(h, 0.08, 0.3, 0.46, 0.29, 0.36, 0.03, gc);
          mesh(h, 0.08, 0.3, 0.46, -0.29, 0.36, 0.03, gc);
          mesh(h, 0.06, 0.16, 0.34, 0, 0.72, 0, std("#f5c542", { metal: 0.8, rough: 0.3, noise: false }));
          {
            const hornL = mesh(h, 0.06, 0.32, 0.06, -0.14, 0.8, -0.2, std("#f5c542", { metal: 0.8, rough: 0.3, noise: false }));
            hornL.rotation.z = 0.5;
            const hornR = mesh(h, 0.06, 0.32, 0.06, 0.14, 0.8, -0.2, std("#f5c542", { metal: 0.8, rough: 0.3, noise: false }));
            hornR.rotation.z = -0.5;
          }
          break;
        case "crown": {
          const gold = std(s.gearColor, { metal: 0.7, rough: 0.3, emissive: s.gearColor, ei: 0.25, noise: false });
          mesh(h, 0.54, 0.1, 0.54, 0, 0.55, 0, gold);
          for (const [x, z] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22], [0, -0.23], [0, 0.23], [-0.23, 0], [0.23, 0]])
            mesh(h, 0.08, 0.14, 0.08, x, 0.65, z, gold);
          mesh(h, 0.06, 0.06, 0.02, 0, 0.55, -0.275, std("#ef4444", { emissive: "#ef4444", ei: 1, noise: false }), false);
          break;
        }
        case "headband":
          mesh(h, 0.54, 0.07, 0.54, 0, 0.4, 0, gc);
          mesh(h, 0.07, 0.2, 0.04, 0.1, 0.34, 0.3, gc);
          mesh(h, 0.07, 0.24, 0.04, -0.05, 0.31, 0.3, gc);
          break;
        case "cape": {
          const capeColor = s.id === "frost" ? "#2563eb" : "#b91c1c";
          const cape = mesh(this.upper, 0.52, 0.85, 0.04, 0, 0.3, 0.17, std(capeColor, { rough: 0.9 }));
          cape.rotation.x = 0.08;
          mesh(this.upper, 0.54, 0.06, 0.12, 0, 0.68, 0.14, std(shade(capeColor, 0.3)), false);
          break;
        }
        case "backpack":
          mesh(this.upper, 0.38, 0.5, 0.18, 0, 0.38, 0.22, std(shade(s.gearColor === "#f5c542" ? "#e5e7eb" : s.gearColor, -0.25), { rough: 0.7 }));
          mesh(this.upper, 0.3, 0.12, 0.04, 0, 0.5, 0.325, std(s.accent));
          break;
        default:
          break;
      }
    }
  }

  fire() {
    this.recoil = 1;
    this.flashT = 0.07;
    this.flash.visible = true;
    this.flash.rotation.z = Math.random() * 3;
  }

  update(dt: number, st: AnimState) {
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) this.flash.visible = false;
    }
    this.recoil = Math.max(0, this.recoil - dt * 4.5);

    if (st.dead) {
      this.deadT += dt;
      const k = Math.min(this.deadT / 0.55, 1);
      const e = 1 - Math.pow(1 - k, 3);
      this.body.rotation.x = e * (Math.PI / 2);
      this.body.position.y = e * 0.13;
      this.legL.rotation.x = e * 0.3;
      this.legR.rotation.x = -e * 0.2;
      this.armL.rotation.x = Math.PI / 2 + e * 0.9;
      this.armR.rotation.x = Math.PI / 2 + e * 1.1;
      if (this.deadT > 2.2) this.root.visible = false;
      return;
    }
    this.deadT = 0;
    this.body.rotation.x = 0;
    this.body.position.y = 0;
    this.root.visible = true;

    // emote: the chosen dance drives the whole rig, gun tucked away
    // bomb work: kneeling, both hands busy, rifle slung
    if (st.pose && st.pose !== "none") {
      const k = Math.max(0, Math.min(1, st.poseMix ?? 1));
      const w = Math.sin(st.time * (st.pose === "plant" ? 9 : 6));
      const w2 = Math.cos(st.time * (st.pose === "plant" ? 9 : 6));
      this.body.position.x = 0;
      this.body.position.y = -0.34 * k;
      this.body.position.z = 0;
      this.body.rotation.y = 0;
      this.upper.position.set(0, 0.7, 0);
      this.upper.rotation.set(0.72 * k, 0, 0);
      this.head.rotation.set(0.34 * k, 0, 0);
      this.legL.rotation.set(-0.95 * k, 0, 0.12 * k);
      this.legR.rotation.set(0.55 * k, 0, -0.12 * k);
      this.armR.rotation.set(Math.PI / 2 - 0.42 + w * 0.26, 0.16, -0.3);
      this.armL.rotation.set(Math.PI / 2 - 0.42 + w2 * 0.26, -0.16, 0.3);
      this.gunPivot.position.z = -0.26;
      this.gunPivot.rotation.x = -0.55;
      this.recoil = 0;
      return;
    }

    if (st.dance !== undefined && st.dance >= 0) {
      const d = st.dance;
      const kind = st.danceKind || "classic";
      const b1 = Math.sin(d * 8.4);
      const b2 = Math.cos(d * 4.2);
      const b3 = Math.sin(d * 4.2);
      this.phase += dt * 8;
      this.gunPivot.position.z = -0.3;
      this.gunPivot.rotation.x = 0;
      this.recoil = 0;
      this.body.position.x = 0;
      this.body.position.z = 0;
      this.body.rotation.y = 0;
      this.upper.position.set(0, 0.7, 0);
      this.upper.rotation.set(0, 0, 0);
      this.head.rotation.set(0, 0, 0);
      this.legL.rotation.set(0, 0, 0);
      this.legR.rotation.set(0, 0, 0);
      this.armL.rotation.set(0, 0, 0);
      this.armR.rotation.set(0, 0, 0);

      switch (kind) {
        case "robot": {
          // staccato steps: quantised angles instead of smooth sines
          const q = Math.round(Math.sin(d * 5) * 2) / 2;
          const q2 = Math.round(Math.cos(d * 5) * 2) / 2;
          this.upper.position.y = 0.7 + Math.abs(q) * 0.03;
          this.head.rotation.y = q * 0.5;
          this.upper.rotation.z = q2 * 0.08;
          this.armR.rotation.set(Math.PI / 2 - 1.4 + q * 0.9, 0.2, q2 * 0.5);
          this.armL.rotation.set(Math.PI / 2 - 1.4 - q * 0.9, -0.2, -q2 * 0.5);
          this.legL.rotation.x = q * 0.25;
          this.legR.rotation.x = -q * 0.25;
          break;
        }
        case "floss": {
          // arms sweep side to side, hips counter-swing
          const sw = Math.sin(d * 9);
          this.body.rotation.y = sw * 0.35;
          this.upper.rotation.y = -sw * 0.55;
          this.upper.position.y = 0.7 + Math.abs(sw) * 0.04;
          this.armR.rotation.set(0.2, 0, -1.2 + sw * 0.9);
          this.armL.rotation.set(0.2, 0, 1.2 + sw * 0.9);
          this.head.rotation.y = sw * 0.25;
          break;
        }
        case "spin": {
          this.body.rotation.y = d * 6;
          this.upper.rotation.z = Math.sin(d * 6) * 0.1;
          this.armR.rotation.set(Math.PI / 2 - 1.5, 0, -0.6);
          this.armL.rotation.set(Math.PI / 2 - 1.5, 0, 0.6);
          this.body.position.y = Math.abs(Math.sin(d * 6)) * 0.06;
          break;
        }
        case "guitar": {
          const strum = Math.sin(d * 12);
          this.upper.rotation.x = 0.12;
          this.armL.rotation.set(Math.PI / 2 - 0.9, 0.1, 1.1);
          this.armR.rotation.set(Math.PI / 2 - 0.55 + strum * 0.28, 0.05, -0.7);
          this.head.rotation.x = 0.18 + strum * 0.06;
          this.legR.rotation.x = -0.12;
          this.body.rotation.y = Math.sin(d * 3) * 0.12;
          break;
        }
        case "kick": {
          const k = Math.max(0, Math.sin(d * 7));
          this.legR.rotation.x = -k * 1.5;
          this.upper.rotation.x = -0.18 + k * 0.2;
          this.armR.rotation.set(Math.PI / 2 - 1.2 - k * 0.9, 0.3, 0);
          this.armL.rotation.set(Math.PI / 2 - 1.2 + k * 0.9, -0.3, 0);
          this.body.position.z = -k * 0.12;
          break;
        }
        case "moonwalk": {
          const m = Math.sin(d * 6);
          this.body.position.z = -0.35 + ((d * 0.35) % 0.7);
          this.legL.rotation.x = 0.28 + m * 0.3;
          this.legR.rotation.x = -0.28 - m * 0.3;
          this.upper.rotation.x = 0.1;
          this.armR.rotation.set(Math.PI / 2 - 0.3, 0, -0.9);
          this.armL.rotation.set(Math.PI / 2 - 0.3, 0, 0.9);
          this.head.rotation.y = m * 0.2;
          break;
        }
        default: {
          // the original signature move
          this.upper.position.y = 0.7 + Math.abs(b3) * 0.05;
          this.upper.rotation.x = -0.06 + b2 * 0.1;
          this.upper.rotation.y = b3 * 0.3;
          this.head.rotation.x = 0.05 + b1 * 0.08;
          this.head.rotation.y = -b3 * 0.35;
          this.legL.rotation.x = b2 * 0.16;
          this.legR.rotation.x = -b2 * 0.16;
          this.armR.rotation.x = Math.PI / 2 - 1.15 + b1 * 0.85;
          this.armL.rotation.x = Math.PI / 2 - 1.15 - b1 * 0.85;
          this.body.position.x = b3 * 0.04;
          break;
        }
      }
      return;
    }
    this.upper.rotation.y = 0;
    this.head.rotation.y = 0;
    this.body.position.x = 0;

    const sp = st.speed;
    const running = sp > 5.2;
    this.phase += dt * sp * 2.3 * (st.dir < 0 ? -1 : 1);
    const amp = st.onGround ? Math.min(1, sp / 3.2) * (running ? 0.95 : 0.62) : 0;
    let l = Math.sin(this.phase) * amp;
    let r = -l;
    if (!st.onGround) {
      l = 0.65;
      r = -0.45;
    }
    this.legL.rotation.x = l;
    this.legR.rotation.x = r;
    const bob = st.onGround ? Math.abs(Math.sin(this.phase)) * 0.05 * Math.min(1, sp / 3) * (running ? 1.4 : 1) : 0;
    const breathe = Math.sin(st.time * 2 + this.phase) * 0.006;
    this.upper.position.y = 0.7 + bob + breathe;
    const lean = running ? 0.14 : sp > 0.5 ? 0.05 : 0;
    const k = this.recoil;
    this.upper.rotation.x = st.pitch * 0.5 - lean + k * 0.07;
    this.head.rotation.x = st.pitch * 0.5 - k * 0.04;
    const sway = Math.sin(this.phase) * 0.05 * Math.min(1, sp / 3);
    this.armR.rotation.x = Math.PI / 2 - 0.05 + sway + k * 0.12;
    this.armL.rotation.x = Math.PI / 2 - 0.1 - sway + k * 0.1;
    this.gunPivot.position.z = -0.55 + k * 0.09;
    this.gunPivot.rotation.x = k * 0.1;
  }

  dispose() {
    this.releaseKit?.();this.root.removeFromParent();
    this.tagMat.dispose();
    this.tagTex.dispose();
    this.flash.geometry.dispose();
    (this.flash.material as THREE.Material).dispose();
  }
}

/* ---------- first-person viewmodel ---------- */
export interface Viewmodel {
  group: THREE.Group;
  gun: THREE.Group;
  muzzle: THREE.Object3D;
  flash: THREE.Mesh;
  /** resting place of the rifle: the sway/recoil animation moves around it */
  home: THREE.Vector3;
}

/**
 * Every gun is built at a different length (a knife is 0.7 m, a sniper is 2 m),
 * so the first-person model is normalised: the weapon is scaled to one readable
 * length and its stock is parked just in front of the eye. Before this, long
 * rifles ran through the camera and filled the whole screen.
 */
function fitViewmodel(gun: THREE.Group, model: THREE.Object3D, melee: boolean) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const centre = box.getCenter(new THREE.Vector3());
  const length = Math.max(0.2, size.z);
  const k = Math.max(0.4, Math.min(1, (melee ? 0.52 : 0.7) / length));
  gun.scale.setScalar(k);
  // rear-most point of the weapon, in camera space
  const rear = 0.3;
  gun.position.set(
    (melee ? 0.15 : 0.155) - centre.x * k,
    (melee ? -0.16 : -0.235) - centre.y * k,
    -(rear + box.max.z * k)
  );
  return { k, box };
}

/**
 * Where the hands belong on the fitted weapon, in camera space. The arms used
 * to be parked at fixed guesses, so any body with a different silhouette left
 * the glove floating beside the rifle; these two points are read off the real
 * bounding box of whatever model is fitted.
 */
function handTargets(gun: THREE.Group, box: THREE.Box3) {
  gun.updateMatrixWorld(true);
  const size = box.getSize(new THREE.Vector3());
  const at = (fy: number, fz: number) =>
    new THREE.Vector3(
      box.min.x + size.x * 0.5,
      box.min.y + size.y * fy,
      box.min.z + size.z * fz
    ).applyMatrix4(gun.matrixWorld);
  // rear-bottom is the pistol grip, the forward third is the handguard
  return { rear: at(0.2, 0.8), front: at(0.42, 0.28) };
}

/** park an arm so the glove lands on a point of the weapon */
function handAt(arm: THREE.Group, local: THREE.Vector3, target: THREE.Vector3) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(arm.rotation.x, arm.rotation.y, arm.rotation.z));
  arm.position.copy(target).sub(local.clone().applyQuaternion(q));
}

export function createViewmodel(skin: SkinDef, weapon: string = "awm"): Viewmodel {
  const group = new THREE.Group();
  const gun = new THREE.Group();
  const g = buildGun(weapon);
  const melee = isMelee(weapon);
  // a knife is held across the body instead of pointing down the sights
  if (melee) g.group.rotation.set(0.42, -0.18, 0.62);
  gun.add(g.group);
  gun.rotation.set(melee ? 0 : -0.02, melee ? -0.12 : 0.105, 0);
  const fitted = fitViewmodel(gun, g.group, melee);
  group.add(gun);
  const hands = handTargets(gun, fitted.box);
  const sleeve = std(skin.shirt);
  const skinMat = std(skin.skin);
  // right arm — the hand on the grip
  const ar = new THREE.Group();
  mesh(ar, 0.1, 0.1, 0.26, 0, 0, 0, sleeve, false);
  mesh(ar, 0.095, 0.095, 0.12, 0, 0, -0.2, skinMat, false);
  const glove=std(shade(skin.pants,-.1),{rough:.56}),trim=std(skin.accent,{metal:.34,rough:.42});
  mesh(ar,.115,.118,.05,0,0,-.15,glove,false);
  mesh(ar,.12,.121,.012,0,0,-.126,trim,false);
  mesh(ar,.095,.06,.11,0,-.018,-.215,glove,false);
  // the arm is placed by its hand: the sleeve then runs back out of frame
  ar.rotation.set(0.55, 0.34, 0);
  handAt(ar, new THREE.Vector3(0, -0.018, -0.215), melee ? new THREE.Vector3(0.185, -0.2, -0.44) : hands.rear);
  group.add(ar);
  // left arm — the support hand under the handguard
  const al = new THREE.Group();
  mesh(al, 0.098, 0.098, 0.3, 0, 0, 0, sleeve, false);
  mesh(al, 0.09, 0.09, 0.12, 0, 0, -0.24, skinMat, false);
  al.name="reload-hand";
  mesh(al,.108,.108,.07,0,0,-.2,glove,false);
  mesh(al,.11,.112,.016,0,0,-.183,trim,false);
  mesh(al,.06,.024,.065,0,.062,-.196,glove,false);
  mesh(al,.048,.01,.042,0,.075,-.196,trim,false);
  al.rotation.set(0.5, -0.22, 0);
  handAt(al, new THREE.Vector3(0, 0, -0.2), melee ? new THREE.Vector3(0.09, -0.19, -0.62) : hands.front);
  if(!melee)group.add(al);
  g.group.traverse((o) => {
    o.castShadow = false;
  });
  const flash = makeFlash(0.75);
  g.muzzle.add(flash);
  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.frustumCulled = false;
  });
  return { group, gun, muzzle: g.muzzle, flash, home: gun.position.clone() };
}

function buildViper(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#1c2a24", { rough: 0.45, metal: 0.6, noise: false });
  const mid = std("#2f4a3c", { rough: 0.5, metal: 0.45, noise: true });
  const glow = std("#34d399", { rough: 0.05, metal: 0.1, emissive: "#22c55e", ei: 1.5, noise: false });
  const lens = std("#c6ffe6", { rough: 0.02, metal: 0.1, emissive: "#34d399", ei: 1.1, noise: false });
  // short bullpup body
  mesh(g, 0.08, 0.11, 0.95, 0, 0, -0.05, dark);
  mesh(g, 0.05, 0.05, 0.45, 0, 0.02, -0.72, mid);
  mesh(g, 0.075, 0.075, 0.1, 0, 0.02, -0.98, dark);
  mesh(g, 0.085, 0.085, 0.03, 0, 0.02, -1.04, glow, false);
  // side fins
  for (const s of [-1, 1]) {
    mesh(g, 0.012, 0.05, 0.3, s * 0.055, 0.03, -0.35, mid);
    mesh(g, 0.014, 0.014, 0.22, s * 0.06, 0.06, -0.35, glow, false);
  }
  // compact scope
  mesh(g, 0.07, 0.07, 0.24, 0, 0.11, -0.12, dark);
  mesh(g, 0.085, 0.085, 0.04, 0, 0.11, -0.24, mid);
  mesh(g, 0.062, 0.062, 0.012, 0, 0.11, -0.262, lens, false);
  // grip + cheek pad
  mesh(g, 0.045, 0.12, 0.07, 0, -0.1, 0.12, mid);
  mesh(g, 0.06, 0.05, 0.3, 0, 0.07, 0.2, mid);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.02, -1.08);
  g.add(muzzle);
  return { group: g, muzzle };
}

/* long-range energy lance */
function buildNova(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#241a38", { rough: 0.4, metal: 0.7, noise: false });
  const mid = std("#3b2a5c", { rough: 0.45, metal: 0.55, noise: false });
  const glow = std("#a78bfa", { rough: 0.05, metal: 0.1, emissive: "#8b5cf6", ei: 1.9, noise: false });
  const lens = std("#efe6ff", { rough: 0.02, metal: 0.1, emissive: "#a78bfa", ei: 1.4, noise: false });
  // very long thin barrel with energy rings
  mesh(g, 0.06, 0.08, 0.4, 0, 0, 0, dark);
  for (let i = 0; i < 6; i++) {
    mesh(g, 0.085, 0.085, 0.028, 0, 0, -0.26 - i * 0.15, glow, false);
    mesh(g, 0.03, 0.03, 0.12, 0, 0, -0.33 - i * 0.15, mid);
  }
  mesh(g, 0.035, 0.035, 0.2, 0, 0, -1.24, mid);
  mesh(g, 0.055, 0.055, 0.05, 0, 0, -1.36, dark);
  // stock + grip
  mesh(g, 0.05, 0.11, 0.36, 0, -0.02, 0.42, mid);
  mesh(g, 0.045, 0.12, 0.06, 0, -0.1, 0.2, dark);
  // long scope with light hood
  mesh(g, 0.07, 0.07, 0.38, 0, 0.11, -0.06, dark);
  mesh(g, 0.09, 0.09, 0.05, 0, 0.11, -0.26, mid);
  mesh(g, 0.062, 0.062, 0.012, 0, 0.11, -0.288, lens, false);
  mesh(g, 0.02, 0.02, 0.1, 0, 0.17, -0.1, glow, false);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, -1.4);
  g.add(muzzle);
  return { group: g, muzzle };
}

/* premium all-round anti-materiel rifle */
function buildTitan(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#1a1d24", { rough: 0.4, metal: 0.75, noise: false });
  const mid = std("#38404e", { rough: 0.45, metal: 0.6, noise: true });
  const gold = std("#f0b429", { rough: 0.25, metal: 0.9, noise: false });
  const lens = std("#ffe6a8", { rough: 0.05, metal: 0.2, emissive: "#f59e0b", ei: 1.2, noise: false });
  // heavy receiver + long barrel
  mesh(g, 0.1, 0.13, 0.7, 0, 0, 0, dark);
  mesh(g, 0.055, 0.055, 0.85, 0, 0.015, -0.78, mid);
  mesh(g, 0.09, 0.09, 0.12, 0, 0.015, -1.22, gold, false);
  // skeletal stock
  mesh(g, 0.06, 0.15, 0.44, 0, -0.02, 0.5, mid);
  mesh(g, 0.07, 0.05, 0.24, 0, 0.08, 0.34, dark);
  // gold inlays
  mesh(g, 0.104, 0.03, 0.5, 0, 0.055, 0, gold, false);
  mesh(g, 0.104, 0.03, 0.5, 0, -0.055, 0, gold, false);
  // big scope
  mesh(g, 0.075, 0.075, 0.44, 0, 0.145, -0.1, dark);
  mesh(g, 0.095, 0.095, 0.05, 0, 0.145, -0.3, gold, false);
  mesh(g, 0.065, 0.065, 0.012, 0, 0.145, -0.328, lens, false);
  // bipod hint
  for (const s of [-1, 1]) mesh(g, 0.014, 0.13, 0.014, s * 0.05, -0.09, -0.72, mid);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.015, -1.3);
  g.add(muzzle);
  return { group: g, muzzle };
}

function buildRail(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#1b2330", { rough: 0.35, metal: 0.8, noise: false });
  const mid = std("#2c3b52", { rough: 0.4, metal: 0.7, noise: false });
  const glow = std("#7ef0ff", { rough: 0.05, metal: 0.1, emissive: "#28d8ff", ei: 1.6, noise: false });
  const lens = std("#bffcff", { rough: 0.02, metal: 0.1, emissive: "#7ef0ff", ei: 1.2, noise: false });
  // long slim barrel
  mesh(g, 0.055, 0.075, 0.34, 0, 0, 0, dark);
  for (let i = 0; i < 4; i++) {
    mesh(g, 0.09, 0.09, 0.035, 0, 0, -0.28 - i * 0.18, glow, false);
    mesh(g, 0.028, 0.028, 0.14, 0, 0, -0.36 - i * 0.18, mid);
  }
  mesh(g, 0.03, 0.03, 0.26, 0, 0, -1.05, mid);
  mesh(g, 0.045, 0.045, 0.04, 0, 0, -1.2, dark);
  // stock + grip
  mesh(g, 0.05, 0.11, 0.3, 0, -0.03, 0.36, mid);
  mesh(g, 0.05, 0.12, 0.06, 0, -0.1, 0.2, dark);
  // scope
  mesh(g, 0.065, 0.065, 0.3, 0, 0.105, -0.06, dark);
  mesh(g, 0.078, 0.078, 0.05, 0, 0.105, -0.23, dark);
  mesh(g, 0.062, 0.062, 0.012, 0, 0.105, -0.258, lens, false);
  mesh(g, 0.02, 0.02, 0.06, 0, 0.16, -0.02, glow, false);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0, -1.24);
  g.add(muzzle);
  return { group: g, muzzle };
}

function buildHeavy(g: THREE.Group): { group: THREE.Group; muzzle: THREE.Object3D } {
  const dark = std("#2a2118", { rough: 0.5, metal: 0.55, noise: true });
  const mid = std("#4a3b28", { rough: 0.55, metal: 0.4, noise: true });
  const steel = std("#8b8f96", { rough: 0.3, metal: 0.85, noise: false });
  const brass = std("#d9a441", { rough: 0.3, metal: 0.9, noise: false });
  const lens = std("#ffd28a", { rough: 0.05, metal: 0.2, emissive: "#ffb12e", ei: 0.6, noise: false });
  // chunky receiver
  mesh(g, 0.11, 0.14, 0.62, 0, 0, 0, dark);
  mesh(g, 0.06, 0.06, 0.78, 0, 0.02, -0.7, steel);
  // big muzzle brake
  mesh(g, 0.095, 0.095, 0.14, 0, 0.02, -1.12, steel);
  mesh(g, 0.12, 0.12, 0.05, 0, 0.02, -1.22, dark);
  // wooden stock + cheek rest
  mesh(g, 0.09, 0.17, 0.42, 0, -0.04, 0.46, mid);
  mesh(g, 0.07, 0.05, 0.2, 0, 0.1, 0.3, mid, false);
  // scope (long, brass rings)
  mesh(g, 0.07, 0.07, 0.42, 0, 0.14, -0.08, dark);
  mesh(g, 0.09, 0.09, 0.04, 0, 0.14, -0.28, brass, false);
  mesh(g, 0.09, 0.09, 0.04, 0, 0.14, 0.1, brass, false);
  mesh(g, 0.062, 0.062, 0.012, 0, 0.14, -0.302, lens, false);
  // bipod
  mesh(g, 0.022, 0.22, 0.022, 0.07, -0.2, -0.62, steel);
  mesh(g, 0.022, 0.22, 0.022, -0.07, -0.2, -0.62, steel);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.02, -1.3);
  g.add(muzzle);
  return { group: g, muzzle };
}
