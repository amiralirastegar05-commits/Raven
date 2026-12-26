import {AfterField} from "./AfterField";
import {evolve,evolveRifle,uniform} from "./Forge";
import {isRoyale} from "./modes";
import {isMelee,REACH,MARKSMEN} from "./weapons";
import {StormField} from "./StormField";
import { Crowd, canopy, type Landing } from "./Royale";
import { completeRound } from "./NightProgress";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MapBuilder, type BuiltMap } from "./mapBuilder";
import type { MapDef } from "./maps";
import { World, rayAABB } from "./world";
import { Character, createViewmodel, type Viewmodel } from "./character";
import { FX, Weather, Sky } from "./fx";
import { PostFX } from "./postfx";
import { SKINS, getSkin, shade, type SkinDef } from "./skins";
import { sfx } from "./audio";
import type { Cosmetics } from "./cosmetics";
import { addCoins, addXp, addStats, recordBest, type Settings, type Difficulty } from "./storage";

import { trackDaily } from "./progress";
import { addGems,getSave } from "./storage";
import { AUTO,LADDER,ammoSpec as baseAmmo, getWeapon, type WeaponDef } from "./weapons";
import { attachmentsOf, DEFAULT_ATTACH, getCharm, getScope, getSticker, type AttachmentSet } from "./attachments";
import { blastDamage, soakArmor } from "./combat";
import { applyFinish } from "./finishes";
import { TEAM_SCORE_LIMIT, teamOf } from "./teams";
import { asMode, isHorde, isLastStand, isTeamMode, type MatchMode } from "./modes";

/* ------------------------------------------------------------------ */
/* public types                                                        */
/* ------------------------------------------------------------------ */
export interface ScoreRow {
  id: string;
  name: string;
  kills: number;
  deaths: number;
  skinId: string;
  isPlayer: boolean;
  alive: boolean;
  streak: number;
  /** team index in team deathmatch, -1 in free for all */
  team: number;
}

export interface HudState {
  phase: "countdown" | "playing" | "ended";
  timeLeft: number;
  streak: number;
  health: number;
  alive: boolean;
  kills: number;
  deaths: number;
  rows: ScoreRow[];
  rank: number;
  cooldown: number; // 0 ready .. 1 just fired
  charge: number; // 0..1 hold-to-zoom charge
  protect: boolean;
  /** armor plates left (0..100) */
  armor: number;
  /** grenades left */
  grenades: number;
  mode: MatchMode;
  /** my team index (-1 in free for all) */
  myTeam: number;
  /** [blue, red] kills */
  teamKills: [number, number];
  /** per-mode extras (waves, zones, bounty, zone radius) */
  meta: ModeMeta;
  fps: number;
  /** id of the map being played (drives the minimap artwork) */
  mapId: string;
  weaponId:string;
  /** rounds in the magazine right now */
  mag: number;
  /** magazine size of the equipped rifle */
  magSize: number;
  /** spare rounds carried */
  reserve: number;
  /** 0..1 reload progress, 0 when not reloading */
  reload: number;
  /** playing from behind the shoulder */
  thirdPerson: boolean;
  /** seconds left in the "watch the survivors" camera after a royale death */
  spectate?: number;
  spectateName?: string;
  spectateKills?: number;
}

export interface FeedEntry {
  id: number;
  killer: string;
  victim: string;
  killerSkin: string;
  victimSkin: string;
  head: boolean;
  mine: boolean;
  died: boolean;
}

export interface DeathInfo {
  killer: string;
  killerSkin: string;
  head: boolean;
  kills: number;
  deaths: number;
  lostStreak: number;
  earned: number;
}

export interface ModeMeta {
  /** players still standing (battle royale) */
  alive: number;
  wave: number;
  /** mode score: zone radius / capture points / bounties taken */
  mine: number;
  /** enemy capture points */
  theirs: number;
  /** true while inside the shrinking circle */
  safe: boolean;
  bounty: string;
  bountyKills: number;
  /** one short objective line for the HUD chip (already symbol driven) */
  obj: string;
  /** 0..1 objective progress: plant, repair, checkpoints, capture */
  pct: number;
  /** battle royale: which circle we are on (1..4) */
  zone: number;
  /** battle royale: plane → freefall → parachute → ground */
  drop: "plane" | "fall" | "chute" | "ground";
  radar?: {x:number;z:number;heading:number;circle:number;countdown:number};
  /** where the tactical map may be tapped, in world units */
  bounds?: {x0:number;x1:number;z0:number;z1:number};
  /** my marker: world spot, distance in metres and the turn needed to face it */
  wp?: {x:number;z:number;dist:number;rel:number};
  /** my own position and heading, so the map can draw me without the radar */
  me?: {x:number;z:number;heading:number};
  /** metres above the ground while dropping */
  alt: number;
}

export interface MatchResult {
  replay?:import("./AfterField").Replay;
  rows: ScoreRow[];
  rank: number;
  kills: number;
  deaths: number;
  headshots: number;
  bestStreak: number;
  coins: number;
  xp: number;
  won: boolean;
  duration: number;
  mode: MatchMode;
  /** [blue, red] kills in team deathmatch */
  teamKills: [number, number];
  myTeam: number;
  /** mode extras for the results screen */
  meta: ModeMeta;
}

export interface EngineCallbacks {
  onHud: (h: HudState) => void;
  onFeed: (f: FeedEntry) => void;
  onDeath: (d: DeathInfo) => void;
  onEnd: (r: MatchResult) => void;
  onPopup: (text: string, kind: "coin" | "head" | "streak" | "info" | "armor" | "warn") => void;
  onHitMarker: (head: boolean, kill: boolean) => void;
  onDamage: (angle: number) => void;
  onCountdown: (t: string) => void;
  onRespawn: () => void;
}

export interface EngineConfig {
  container: HTMLElement;
  /** selected sniper rifle id */
  weapon?: string;
  map: MapDef;
  duration: number;
  skin: SkinDef;
  name: string;
  difficulty: Difficulty;
  botCount: number;
  settings: Settings;
  cb: EngineCallbacks;
  mode?: MatchMode;
  /** my team in team deathmatch (0 blue, 1 red) */
  team?: number;
  /** cosmetic weapon finish id (see finishes.ts) */
  finish?: string;
  /** weapon upgrade tier, 1..5 (see storage.weaponLevel) */
  weaponLevel?: number;
  /** scope + charm + sticker already bolted to the equipped rifle */
  attachments?: AttachmentSet;
  /** start the match behind the shoulder */
  thirdPerson?: boolean;
  /** hat / mask / backpack worn over the skin */
  cos?: Cosmetics;
  /** online room or nearby Wi-Fi match: humans instead of bots */
  net?: {
    self: string;
    players: { id: string; name: string; skin: string; team?: number }[];
    send: (m: import("./net").GameMsg) => void;
    on: (cb: (from: string, m: import("./net").GameMsg) => void) => () => void;
  };
}

/* ------------------------------------------------------------------ */
/* constants                                                           */
/* ------------------------------------------------------------------ */
const EYE = 1.65;
const BASE_FOV = 72;
const ZOOM_DELAY = 0.02; // aim-down-sights latency (was 250 ms — felt laggy)
const WALK = 3.6;
const RUN = 7.0;

const SKILL = {
  easy: { aimErr: 0.062, interval: 2.2, turn: 3.4, react: 0.9, dmg: 13, speed: 4.6, range: 48 },
  normal: { aimErr: 0.028, interval: 1.28, turn: 6.2, react: 0.45, dmg: 24, speed: 5.7, range: 60 },
  nightmare: {aimErr:.005,interval:.52,turn:14,react:.12,dmg:47,speed:7.3,range:119},
  hard: { aimErr: 0.01, interval: 0.6, turn: 12, react: 0.15, dmg: 36, speed: 7, range: 92 },
};

/** one shot = one kill. Body or head, the sniper always drops the target. */
const SHOT_DAMAGE = 100;
const HEAD_DAMAGE = 150;
/** armor plate cap and how often a used pad comes back */
const ARMOR_MAX = 100;
const ARMOR_RESPAWN = 16;
/** grenade: fuse, blast radius and the damage curve inside it */
const NADE_FUSE = 2.1;
const NADE_RADIUS = 8;
const NADE_START = 2;

const BOT_NAMES = [
  "itfunnehfan37", "matte_beast", "AdamTheDe", "polak387", "ashleyec10", "adhfafh", "TheMasterMike", "NoScope_Nate",
  "PixelPanda", "CreeperSlayer9", "ShadowFox", "Blocky_Bob", "ZaneTheGreat", "LunaStrike", "Orbit77", "KittyKat_22",
  "DuskRider", "FrostByte", "Quill_X", "BigBen_0", "Nova_Girl", "SamTheLam", "xX_Sn1per_Xx", "Jake", "Ernyildogan",
  "Whisperer", "TacoTuesday", "RedDragon_9", "Skylar_J", "Gh0stPepper", "MegaMango", "ByteMe_44",
];

const wrap = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------------ */
/* fighters                                                            */
/* ------------------------------------------------------------------ */
interface BotAI {
  target: Fighter | null;
  scanT: number;
  goalX: number;
  goalZ: number;
  goalT: number;
  steer: number;
  steerT: number;
  sign: number;
  strafe: number;
  strafeT: number;
  cd: number;
  react: number;
  lx: number;
  lz: number;
  checkT: number;
  jump: boolean;
  stepT: number;
  /** zombie waves: run at the player and claw instead of shooting */
  zombie?: boolean;
  /** seconds until the next claw */
  claw?: number;
}

function ammoSpec(w:WeaponDef){
 const a=baseAmmo(w);
 return getSave().storm.magazine&&!isMelee(w.id)?{...a,mag:Math.ceil(a.mag*1.25),reload:a.reload*1.09}:a;
}
export class Fighter {
 squad=-1;down=0;revive=0;blind=0;downBy?:Fighter;boss=false;
 marker?:THREE.Mesh;
 car:StormField["ride"]=null;cover?:{x:number;z:number;t:number};
  landing:Landing|null=null;
  place=0;spent=false;
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  onGround = false;
  radius = 0.32;
  height = 1.85;
  yaw = 0;
  pitch = 0;
  health = 100;
  /** 0..100 — soaks body shots before health, headshots ignore it */
  armor = 0;
  alive = false;
  /** driven by another device over the room socket */
  remote = false;
  kills = 0;
  deaths = 0;
  streak = 0;
  headshots = 0;
  protectUntil = 0;
  respawnAt = 0;
  lastHurt = -99;
  char: Character | null = null;
  ai: BotAI | null = null;
  /** 0 = blue, 1 = red, -1 = free for all */
  team = -1;
  /** coloured ring under the feet in team deathmatch */
  teamRing: THREE.Mesh | null = null;
  /** bounty hunt: this one is the marked target */
  marked = false;
  constructor(public id: string, public name: string, public skin: SkinDef, public isPlayer: boolean) {}
}

/* ------------------------------------------------------------------ */
/* engine                                                              */
/* ------------------------------------------------------------------ */
export class Engine {
  field:StormField;after:AfterField;
  cfg: EngineConfig;
  cb: EngineCallbacks;
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  built: BuiltMap;
  world: World;
  fx: FX;
  sky: Sky;
  weather: Weather;
  sun: THREE.DirectionalLight;
  sunDir: THREE.Vector3;
  /** cool fill from the opposite side of the sun: separates silhouettes */
  rim: THREE.DirectionalLight;
  private shadowAnchor = new THREE.Vector3(1e9, 0, 0);
  vm: Viewmodel;
  pmrem: THREE.PMREMGenerator;
  envTex: THREE.Texture | null = null;
  /** bloom + grade stack (null on the "low" preset) */
  post: PostFX | null = null;
  private hurtT = 0;
  private flashT = 0;

  fighters: Fighter[] = [];
  player: Fighter;
  skill = SKILL.normal;
  mode: MatchMode = "ffa";
  /** upgrade tier of the equipped rifle (1..5) */
  weaponLevel = 1;
  /** slide / dive state */
  slideT = 0;
  slideCd = 0;
  /** lying flat on the floor */
  prone = false;
  /** seconds into the dance emote, -1 when not dancing */
  danceT = -1;
  /** which owned emote plays (see dances.ts) */
  danceKind = "classic";
  /** 0 = standing, 1 = fully down (smoothed) */
  crouch = 0;
  /* ---- mode state ---- */
  /** zombie wave counter */
  wave = 1;
  /** battle royale safe circle */
  zoneR = 60;
  private zoneMesh: THREE.Mesh | null = null;
  private zoneT = 0;
  /** control points: my / their score */
  scoreMine = 0;
  scoreTheirs = 0;
  private zonePads: { x: number; z: number; r: number; mesh: THREE.Mesh; owner: number }[] = [];
  /** bounty hunt */
  bounty: Fighter | null = null;
  bountyKills = 0;
  private modeObjs: THREE.Object3D[] = [];
  /* ---- objective state (bomb / rescue / speed / build / deliver / story) ---- */
  /** target bomb site centre + radius */
  private site = { x: 0, z: 0, r: 4.6, label: "A" };
  bombPlanted = false;
  /** seconds left on the fuse once planted */
  bombFuse = 0;
  private plantT = 0;
  /** planted bomb fuse beep stamp */
  private bombBeepAt = 0;
  /** amber/green ground ring that shows plant or defuse progress */
  private workRing: THREE.Mesh | null = null;
  private defuseT = 0;
  /** rescue: how many downed people are back up, and the current one */
  rescued = 0;
  rescueSpot: { x: number; z: number; objs: THREE.Object3D[] } = { x: 0, z: 0, objs: [] };
  rescueT = 0;
  /** speed run: checkpoint index + clock */
  cpIdx = 0;
  cpTotal = 5;
  private cpT = 0;
  private cpPts: { x: number; z: number }[] = [];
  /** build & defend: reactor health + salvage */
  coreHp = 100;
  core = { x: 0, z: 0 };
  private coreMesh: THREE.Mesh | null = null;
  private coreBeam: THREE.Mesh | null = null;
  private repairT = 0;
  materials = 0;
  /** delivery: carrying the package, how many made it home, package world position */
  carrying = false;
  delivered = 0;
  private packPos = new THREE.Vector3();
  private packMesh: THREE.Mesh | null = null;
  private packBeam: THREE.Mesh | null = null;
  private home = { x: 0, z: 0, r: 5.5 };
  /** story: mission index + timers */
  storyStep = 0;
  storyKills = 0;
  private storyT = 0;
  private storyGoal = { x: 0, z: 0 };
  /** set once the mode objective has been completed (used for the victory check) */
  objDone = false;
  weapon: WeaponDef = getWeapon("awm");
  freePoints: { x: number; y: number; z: number }[] = [];

  // match state
  phase: HudState["phase"] = "countdown";
  time = 0;
  timeLeft: number;
  countdown = 3.99;
  lastCount = 4;
  paused = false;
  disposed = false;
  earned = 0;
  xpEarned = 0;
  bestStreak = 0;
  feedId = 1;
  hudT = 0;
  fpsAcc = 0;
  fpsFrames = 0;
  fps = 60;
  /** consecutive slow half-seconds before the renderer drops its resolution */
  slowRuns = 0;
  perfZoomedOut = false;

  // input
  joy = { x: 0, y: 0 };
  keys = { f: 0, b: 0, l: 0, r: 0, shift: false };
  pendingYaw = 0;
  pendingPitch = 0;
  aimHeld = false;
  fire = { held: false, t: 0, zoomed: false, cd: 0, pending: false, pendingScoped: false };
  jumpQueued = 0;
  coyote = 0;

  // ammo: loaded rounds + spares, kept per rifle across swaps
  private ammo = new Map<string, { mag: number; reserve: number }>();
  reloadT = 0;
  private reloadTotal = 1;
  /** what is bolted to the current rifle */
  attach: AttachmentSet = DEFAULT_ATTACH;
  /** behind-the-shoulder camera */
  thirdPerson = false;
  /** online room: my id, the socket to the others and their fighters */
  private netSelf = "";
  private netSend: ((m: import("./net").GameMsg) => void) | null = null;
  private netOff: (() => void) | null = null;
  private netPeers = new Map<string, Fighter>();
  private remoteTarget = new Map<string, { x: number; y: number; z: number; yaw: number; pitch: number; vx: number; vz: number; at: number }>();
  private remoteWeapon = new Map<string, string>();
  private netT = 0;
  /** explosion / landing camera shake, decays every frame */
  private shake = 0;
  crowd:Crowd|null=null;
  private flightTime=0;
  private warningAt=0;
  // battle royale drop
  private drop: "plane" | "fall" | "chute" | "ground" = "ground";
  private dropT = 0;
  private plane = new THREE.Vector3();
  private planeVel = new THREE.Vector3();
  private planeObj: THREE.Object3D | null = null;
  private chuteObj: THREE.Object3D | null = null;
  private zonePhase = 0;
  private zoneHold = 10;
  private zoneTarget = 0;
  private loot: { mesh: THREE.Object3D; x: number; z: number; kind: string; spin: number }[] = [];
  private blasts: { flash: THREE.Mesh; wave: THREE.Mesh; t: number; dur: number; x: number; y: number; z: number }[] = [];
  private blastLights: { light: THREE.PointLight; t: number }[] = [];

  // grenades + armor pads
  nadeCount = NADE_START;
  nadeCd = 0;
  private nadeId = 0;
  private armorPads: { mesh: THREE.Mesh; x: number; y: number; z: number; ready: boolean; respawnAt: number }[] = [];
  private nades: { mesh: THREE.Object3D; pos: THREE.Vector3; vel: THREE.Vector3; fuse: number; mine: boolean; k: string }[] = [];

  // camera state
  scopeT = 0;
  scopedPrev = false;
  recoilPitch = 0;
  vmRecoil = 0;
  vmFlashT = 0;
  swayX = 0;
  swayY = 0;
  bobPhase = 0;
  deathT = 0;
  stepAcc = 0;
  lastGround = true;
  assistFactor = 1;
  assistT = 0;
  scopeEl: HTMLElement | null = null;
  hipEl: HTMLElement | null = null;
  killer: Fighter | null = null;

  private frameClock=0;
  /** pixel ratio this device could use, before the adaptive governor trims it */
  private baseDpr = 1;
  private fastRuns = 1;
  private dropQuality = false;
  private raf = 0;
  private last = 0;
  private ro: ResizeObserver | null = null;
  private tmpV = new THREE.Vector3();

  constructor(cfg: EngineConfig) {
    this.cfg = cfg;
    this.cb = cfg.cb;
    this.timeLeft = cfg.duration;
    this.skill = SKILL[cfg.difficulty] || SKILL.normal;
    this.mode = asMode(cfg.mode);
    this.weaponLevel = Math.max(1, Math.min(5, Math.round(cfg.weaponLevel ?? 1)));
    this.weapon = getWeapon(this.mode==="gungame"?LADDER[0]:cfg.weapon);
    this.attach = { ...DEFAULT_ATTACH, ...(cfg.attachments || {}) };
    this.thirdPerson = cfg.thirdPerson === true;
    const q = cfg.settings.quality;
    const def = cfg.map;

    this.renderer = new THREE.WebGLRenderer({ antialias: q !== "low", powerPreference: "high-performance" });
    const dpr = window.devicePixelRatio || 1;
    /* the sharpest ratio this device can ask for; the governor below trims it
       whenever a frame budget is missed, so a quality bump never turns into lag */
    this.baseDpr = (getSave().storm.scale || 1) * Math.min(dpr,
      q === "low" ? 1 : isRoyale(this.mode) ? (q === "ultra" ? 1.75 : q === "medium" ? 1.25 : 1.5)
        : q === "ultra" ? 2.5 : q === "medium" ? 1.5 : 2);
    this.renderer.setPixelRatio(this.baseDpr);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = def.exposure;
    const vivid = cfg.settings.vivid !== false;
    this.renderer.shadowMap.enabled = q !== "low"&&getSave().storm.shadows!==false;
    this.renderer.shadowMap.type = q === "low" || q === "medium" ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    const cv = this.renderer.domElement;
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none;";
    cfg.container.appendChild(cv);

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.04, 900);
    this.camera.rotation.order = "YXZ";
    this.scene.add(this.camera);

    // environment lighting
    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = def.envIntensity * (vivid ? 1.15 : 1);
    this.scene.background = new THREE.Color(def.sky[1]);
    this.scene.fog = new THREE.Fog(def.fog, def.fogNear, def.fogFar);

    this.scene.add(new THREE.HemisphereLight(def.hemi.sky, def.hemi.ground, def.hemi.intensity * (vivid ? 1.12 : 1)));
    this.sunDir = new THREE.Vector3(...def.sun.dir).normalize();
    this.sun = new THREE.DirectionalLight(def.sun.color, def.sun.intensity * (vivid ? 1.08 : 1));
    this.sun.castShadow = this.renderer.shadowMap.enabled;
    this.sun.position.copy(this.sunDir).multiplyScalar(80);
    const ms = q==="ultra"?3072:q === "high" ? 2048 : 1024;
    this.sun.shadow.mapSize.set(ms, ms);
    const sc = this.sun.shadow.camera;
    sc.left = -34;
    sc.right = 34;
    sc.top = 34;
    sc.bottom = -34;
    sc.near = 1;
    sc.far = 160;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    if (q === "high" || q === "ultra") {
      /* soft contact shadows instead of hard stair-stepped edges */
      this.sun.shadow.radius = 2.4;
      this.sun.shadow.blurSamples = 12;
    }
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    /* rim + fill lights: one accent light opposite the sun lifts the shadows
       just enough to read silhouettes against the sky */
    const rimCol = def.sunDisc || def.accent || "#9fd8ff";
    this.rim = new THREE.DirectionalLight(rimCol, (q === "low" ? 0.35 : 0.62) * (vivid ? 1 : 0.8));
    this.rim.position.set(-this.sunDir.x * 60, 40, -this.sunDir.z * 60);
    this.scene.add(this.rim);
    const bounce = new THREE.DirectionalLight("#bcd6ff", q === "low" ? 0.12 : 0.22);
    bounce.position.set(0, -40, 0);
    this.scene.add(bounce);

    // map
    const mb = new MapBuilder(def.seed);
    def.build(mb);
    this.built = mb.build();
    this.scene.add(this.built.group);
    for (const l of this.built.lights) {
      const pl = new THREE.PointLight(l.color, l.intensity, l.distance, l.decay);
      pl.position.set(l.x, l.y, l.z);
      this.scene.add(pl);
    }
    this.world = new World(this.built.solids, this.built.bounds);

    this.sky = new Sky(this.scene, def);
    this.weather = new Weather(this.scene, def.weather, q === "low" ? 0.5 : 1);
    this.fx = new FX(this.scene);
    /* cinematic stack — skipped on the low preset so old phones keep their fps */
    if (q !== "low") {
      const cv0 = this.renderer.domElement;
      this.post = new PostFX(this.renderer, this.scene, this.camera,
        { w: cv0.clientWidth || 960, h: cv0.clientHeight || 540 }, q === "ultra" ? 0.6 : 0.42);
      this.post.setBloom(q === "ultra" || q === "high");
      this.post.setPixelRatio(this.baseDpr);
    }

    // viewmodel
    this.vm = createViewmodel(cfg.skin, this.weapon.id);
    applyFinish(this.vm.gun, cfg.finish);evolveRifle(this.vm.gun,this.weapon.id,this.weaponLevel);
    this.dressViewmodel();
    this.resetAmmo();
    this.camera.add(this.vm.group);

    this.computeFreePoints();
    this.buildArmorPads();

    // fighters
    this.player = new Fighter("player", cfg.name, cfg.skin, true);
    this.player.team = isTeamMode(this.mode) ? (cfg.team === 1 ? 1 : 0) : -1;
    // the local player owns a body too: it is hidden in first person and only
    // shown while the emote camera orbits around it
    this.player.char = new Character(cfg.skin, cfg.name, q !== "low",this.weapon.id, cfg.cos);
    applyFinish(this.player.char.gunPivot.children[0],cfg.finish);
    this.player.char.tag.visible = false;
    this.player.char.root.visible = false;
    this.scene.add(this.player.char.root);
    this.fighters.push(this.player);
    const skins = SKINS.filter((s) => s.id !== cfg.skin.id);
    const names = BOT_NAMES.filter((n) => n.toLowerCase() !== cfg.name.toLowerCase()).sort(() => Math.random() - 0.5);
    // a duel is exactly one rival; every other solo mode fills the lobby
    const nBots = cfg.net ? 0 : this.mode==="range"?0:this.mode==="tournament"?15:this.mode==="prop"?5:isRoyale(this.mode)?99:this.mode === "duel" ? 1 : clamp(cfg.botCount, 3, 9);
    const shuffled = [...skins].sort(() => Math.random() - 0.5);
    if(isRoyale(this.mode))this.crowd=new Crowd(this.scene);
    for (let i = 0; i < nBots; i++) {
      // zombie waves dress the whole bot roster up as the undead
      const skin = isHorde(this.mode) ? getSkin("zombie") : shuffled[i % shuffled.length];
      const f = new Fighter("bot" + i, names[i%names.length]+(i>=names.length?"_"+(i+1):""), skin, false);
      // team deathmatch splits everybody evenly: player is blue, bots alternate
      f.team = isTeamMode(this.mode) ? (i % 2 === 0 ? 1 : 0) : -1;
      if(!this.crowd){
        f.char = new Character(skin, f.name, q !== "low");
        f.char.root.visible = false;
        this.scene.add(f.char.root);
      }
      f.ai = {
        target: null, scanT: Math.random() * 0.3, goalX: 0, goalZ: 0, goalT: 0, steer: 0, steerT: 0,
        sign: Math.random() < 0.5 ? 1 : -1, strafe: 1, strafeT: 0, cd: 1 + Math.random(), react: 0,
        lx: 0, lz: 0, checkT: 0, jump: false, stepT: 0,
      };
      this.fighters.push(f);
    }
    /* ---- online / nearby humans ---- */
    if (cfg.net) {
      this.netSelf = cfg.net.self;
      this.netSend = cfg.net.send;
      for (const p of cfg.net.players) {
        if (!p || !p.id || p.id === cfg.net.self) continue;
        // one malformed roster entry must never take the whole match down
        try {
          const pskin = getSkin(String(p.skin || ""));
          const pname = String(p.name || "Player").slice(0, 18);
          const f = new Fighter(`net:${p.id}`, pname, pskin, false);
          f.team = isTeamMode(this.mode) ? (p.team === 1 ? 1 : 0) : -1;
          f.remote = true;
          f.char = new Character(pskin, pname, q !== "low");
          f.char.root.visible = false;
          this.scene.add(f.char.root);
          this.fighters.push(f);
          this.netPeers.set(p.id, f);
        } catch (err) {
          console.warn("net player skipped", p, err);
        }
      }
      this.netOff = cfg.net.on((from, m) => this.applyNet(from, m));
    }

    if (isTeamMode(this.mode)) for (const f of this.fighters) this.addTeamRing(f);
    const size=getSave().storm.size||1;
    if(this.crowd)this.fighters.forEach((f,i)=>f.squad=Math.floor(i/size));
    if(this.crowd&&size>1&&getSave().storm.clan)this.fighters.slice(1,size).forEach((a,i)=>a.name=["Shadow","Nika","Ramin"][i]);
    this.setupMode();
    for (const f of this.fighters) this.spawn(f, true);
    this.player.protectUntil = 0;
    if(this.crowd){
      this.countdown=1.4;
      this.player.pos.copy(this.plane);
      this.player.yaw=Math.atan2(-this.planeVel.x,-this.planeVel.z);
      this.player.pitch=0;
      this.fighters.slice(1).forEach((f,i)=>{
        // Golden-angle spacing gives every pilot a different landing sector.
        const group=f.squad,ang=group*2.399963+this.built.bounds.x1,rad=Math.sqrt((group+.5)*size/100)*352;
        const x=Math.cos(ang)*rad+(i%size)*2.1,z=Math.sin(ang)*rad+(i%size)*1.9;
        const dst=this.snap(x,z);
        f.landing={x:dst.x,y:dst.y,z:dst.z,delay:Math.max(.4,Math.min(13.8,(dst.x+348)/49.6)),flight:0,start:null};
        if(!f.squad)f.landing.delay=Infinity;
        f.pos.copy(this.plane);
        f.protectUntil=Infinity;
      });
    }

    uniform(this.player.char!,getSave().storm.accessory,true);
    evolve(this.player.char!,getSave().storm.evolution?.[cfg.skin.id]||1);
    evolveRifle(this.player.char!.gunPivot,this.weapon.id,this.weaponLevel);
    this.field=new StormField(this);this.after=new AfterField(this);
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(cfg.container);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.releaseAll);

    sfx.resume();
    sfx.setVolume(cfg.settings.volume);
    sfx.ambientEnabled = cfg.settings.ambient;
    sfx.startAmbient(def.ambient);

    (window as unknown as { __engine?: Engine }).__engine = this;
    this.renderer.compile(this.scene, this.camera);
    this.last = performance.now();
    this.loop();
    this.cb.onCountdown("3");
    sfx.beep();
  }

  /* ---------------------------------------------------------------- */
  /* setup helpers                                                    */
  /* ---------------------------------------------------------------- */
  resize() {
    const el = this.cfg.container;
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    this.renderer.setSize(w, h, false);
    this.post?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setOverlayEls(scope: HTMLElement | null, hip: HTMLElement | null) {
    this.scopeEl = scope;
    this.hipEl = hip;
  }

  private computeFreePoints() {
    const b = this.world.bounds;
    const pts: { x: number; y: number; z: number }[] = [];
    const spacing=isRoyale(this.mode)?5:2;
    for (const r of [0.85, 0.5]) {
      for (let x = b.x0 + 1.5; x <= b.x1 - 1.5; x += spacing) {
        for (let z = b.z0 + 1.5; z <= b.z1 - 1.5; z += spacing) {
          const y = this.world.standY(x, z, r, 0.7);
          if (!Number.isNaN(y)) pts.push({ x, y, z });
        }
      }
      if (pts.length > 60) break;
    }
    this.freePoints = pts;
  }

  private pickSpawn(who: Fighter): { x: number; y: number; z: number } {
    const pts = this.freePoints;
    if(isRoyale(this.mode))return pts[Math.floor(Math.random()*pts.length)]||{x:0,y:0,z:0};
    let best = pts[0];
    let bestScore = -Infinity;
    const others = this.fighters.filter((o) => o !== who && o.alive);
    for (let k = 0; k < 40; k++) {
      const c = pts[Math.floor(Math.random() * pts.length)];
      if (!this.world.isFree(c.x, c.y + 0.01, c.z, 0.4, 1.85)) continue;
      let minD = 60;
      let seen = 0;
      for (const o of others) {
        const d = Math.hypot(o.pos.x - c.x, o.pos.z - c.z);
        if (d < minD) minD = d;
        if (d < 45 && this.world.hasLOS(c.x, c.y + 1.6, c.z, o.pos.x, o.pos.y + 1.2, o.pos.z)) seen++;
      }
      const score = minD - seen * 12 + Math.random() * 6;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  /* ---------------------------------------------------------------- */
  /* mode setup                                                       */
  /* ---------------------------------------------------------------- */
  private get bots(): Fighter[] {
    return this.fighters.filter((f) => !f.isPlayer);
  }

  private modeBotCount(): number {
    return this.bots.filter((f) => f.alive).length;
  }


  /* ---- objective helpers -------------------------------------------- */

  /** nearest walkable point to (x,z) */
  snap(x: number, z: number) {
    let best = this.freePoints[0] ?? { x, y: 0, z };
    let bd = Infinity;
    for (const p of this.freePoints) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /** a random walkable point at least `min` metres from the player */
  private farPoint(min = 12) {
    const pts = this.freePoints;
    for (let i = 0; i < 60; i++) {
      const c = pts[Math.floor(Math.random() * pts.length)];
      if (Math.hypot(c.x - this.player.pos.x, c.z - this.player.pos.z) > min) return c;
    }
    return pts[Math.floor(Math.random() * pts.length)];
  }

  /** flat ring on the floor */
  private ring(x: number, z: number, r: number, color: string, opacity = 0.75) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(r - 0.28, r, 44),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.06, z);
    this.scene.add(m);
    this.modeObjs.push(m);
    return m;
  }

  /** thin pillar of light over a point */
  private beacon(x: number, z: number, r: number, h: number, color: string) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 20, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    );
    m.position.set(x, h / 2, z);
    this.scene.add(m);
    this.modeObjs.push(m);
    return m;
  }

  /** a body on the floor for search & rescue */
  private downedProp(x: number, z: number) {
    const g = new THREE.Group();
    const suit = new THREE.MeshStandardMaterial({ color: "#3b5ba5", roughness: 0.8 });
    const dark = new THREE.MeshStandardMaterial({ color: "#20293c", roughness: 0.9 });
    const skinMat = new THREE.MeshStandardMaterial({ color: "#e6c3a1", roughness: 0.85 });
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number, rx = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      m.rotation.set(rx, 0, rz);
      m.castShadow = true;
      g.add(m);
    };
    add(new THREE.BoxGeometry(0.5, 0.34, 1.0), suit, 0, 0.19, 0);
    add(new THREE.BoxGeometry(0.28, 0.28, 0.28), skinMat, 0, 0.22, 0.62);
    add(new THREE.BoxGeometry(0.16, 0.16, 0.62), dark, 0.16, 0.12, -0.2);
    add(new THREE.BoxGeometry(0.16, 0.16, 0.62), dark, -0.16, 0.12, -0.2);
    add(new THREE.BoxGeometry(0.13, 0.13, 0.6), suit, 0.34, 0.16, 0.34, 0, 0.35);
    g.position.set(x, 0, z);
    g.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(g);
    this.modeObjs.push(g);
    return g;
  }

  /** per-mode scenery and starting state */
  private setupMode() {
    const b = this.world.bounds;
    const half = Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2;
    if (isRoyale(this.mode)) {
      this.zoneR = half * 0.98;
      const geo = new THREE.CylinderGeometry(1, 1, 1, 64, 1, true);
      const mat = new THREE.MeshBasicMaterial({ color: "#38bdf8", transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(this.zoneR, 26, this.zoneR);
      m.position.set(0, 13, 0);
      this.scene.add(m);
      this.zoneMesh = m;
      this.modeObjs.push(m);
      this.lightBeam("#38bdf8", 4, 1.5);

      // ---- the drop: a plane crosses the island, the player jumps out ----
      const b2 = this.world.bounds;
      const plane = makePlane();
      plane.visible = false;
      this.scene.add(plane);
      this.planeObj = plane;
      this.modeObjs.push(plane);

      // parachute canopy, shown once the chute opens
      const chute = canopy();
      chute.visible = false;
      chute.traverse((o) => {
        o.frustumCulled = false;
      });
      this.scene.add(chute);
      this.chuteObj = chute;
      this.modeObjs.push(chute);

      this.plane.set((b2.x0+b2.x1)*.5-348,122,-76);
      this.planeVel.set(49.6,0,10.9);
      this.drop = "plane";
      this.dropT = 0;
      this.zonePhase = 0;
      this.zoneHold = 36;
      this.zoneTarget = this.zoneR;
      plane.visible = true;
    } else if (this.mode === "zombie"||this.mode==="survival"||this.mode==="cityz") {
      // everybody else is one of the undead: no guns, just claws
      for (const f of this.bots) {
        if (!f.ai) continue;
        f.ai.zombie = true;
        f.ai.claw = 0.6;
      }
      this.wave = 1;
    } else if (this.mode === "point") {
      const spots: [number, number][] = [
        [-half * 0.55, -half * 0.4],
        [half * 0.55, -half * 0.4],
        [0, half * 0.55],
      ];
      for (const [x, z] of spots) {
        const r = 5;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(r - 0.22, r, 48),
          new THREE.MeshBasicMaterial({ color: "#9ca3af", transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, 0.06, z);
        this.scene.add(ring);
        this.modeObjs.push(ring);
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(r - 0.3, r - 0.3, 6, 24, 1, true),
          new THREE.MeshBasicMaterial({ color: "#22d3ee", transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
        );
        beam.position.set(x, 3, z);
        this.scene.add(beam);
        this.modeObjs.push(beam);
        this.zonePads.push({ x, z, r, mesh: ring, owner: -1 });
      }
      this.scoreMine = 0;
      this.scoreTheirs = 0;
    } else if (this.mode === "bounty") {
      this.pickBounty();
    } else if (this.mode === "bomb") {
      // two sites, one of them live this round
      const sites = [
        { x: -half * 0.52, z: -half * 0.42, label: "A" },
        { x: half * 0.52, z: half * 0.42, label: "B" },
      ];
      const pick = sites[Math.random() < 0.5 ? 0 : 1];
      const s0 = this.snap(pick.x, pick.z);
      this.site = { x: s0.x, z: s0.z, r: 4.6, label: pick.label };
      this.ring(this.site.x, this.site.z, this.site.r, "#f43f5e");
      this.beacon(this.site.x, this.site.z, this.site.r - 0.5, 9, "#f43f5e");
    } else if (this.mode === "rescue") {
      this.rescued = 0;
      this.placeRescue();
    } else if (this.mode === "speed") {
      this.cpIdx = 0;
      this.cpT = 0;
      const pool = [...this.freePoints].sort(() => Math.random() - 0.5);
      const chosen: { x: number; z: number }[] = [];
      for (const c of pool) {
        if (chosen.length >= this.cpTotal) break;
        if (chosen.every((o) => Math.hypot(o.x - c.x, o.z - c.z) > 13)) chosen.push({ x: c.x, z: c.z });
      }
      while (chosen.length < this.cpTotal) {
        const c = pool[chosen.length % Math.max(1, pool.length)] ?? { x: 0, z: 0 };
        chosen.push({ x: c.x + Math.random() * 6 - 3, z: c.z + Math.random() * 6 - 3 });
      }
      this.cpPts = chosen;
      this.showCheckpoint();
    } else if (this.mode === "build") {
      this.coreHp = 100;
      this.materials = 0;
      this.wave = 1;
      this.repairT = 0;
      const c = this.snap(half * 0.25, -half * 0.25);
      this.core = { x: c.x, z: c.z };
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.7, 1.3),
        new THREE.MeshStandardMaterial({ color: "#fbbf24", emissive: "#f59e0b", emissiveIntensity: 1.5, roughness: 0.35, metalness: 0.2 })
      );
      mesh.position.set(c.x, 0.9, c.z);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.modeObjs.push(mesh);
      this.coreMesh = mesh;
      this.coreBeam = this.beacon(c.x, c.z, 1.6, 14, "#fbbf24");
      this.ring(c.x, c.z, 4.6, "#fbbf24", 0.5);
      const light = new THREE.PointLight("#fbbf24", 40, 22, 2);
      light.position.set(c.x, 2.4, c.z);
      this.scene.add(light);
      this.modeObjs.push(light);
    } else if (this.mode === "deliver") {
      this.delivered = 0;
      this.carrying = false;
      const mid = this.snap(0, 0);
      this.packPos.set(mid.x, 0.55, mid.z);
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.7, 0.8),
        new THREE.MeshStandardMaterial({ color: "#c2410c", emissive: "#f97316", emissiveIntensity: 0.8, roughness: 0.6 })
      );
      pack.position.copy(this.packPos);
      this.scene.add(pack);
      this.modeObjs.push(pack);
      this.packMesh = pack;
      this.packBeam = this.beacon(mid.x, mid.z, 1.1, 12, "#f97316");
      // home zone: the walkable point farthest from the middle
      let far = this.freePoints[0] ?? { x: 0, z: 0 };
      let fd = -1;
      for (const c of this.freePoints) {
        const d = Math.hypot(c.x - mid.x, c.z - mid.z);
        if (d > fd) {
          fd = d;
          far = c;
        }
      }
      this.home = { x: far.x, z: far.z, r: 5.5 };
      this.ring(this.home.x, this.home.z, this.home.r, "#38bdf8", 0.55);
      this.beacon(this.home.x, this.home.z, 1.4, 12, "#38bdf8");
    } else if (this.mode === "story") {
      this.storyStep = 0;
      this.storyKills = 0;
      this.storyT = 0;
    }
  }

  /** rescue: drop a new downed operative somewhere far from the player */
  private placeRescue() {
    for (const o of this.rescueSpot.objs) {
      o.removeFromParent();
      this.modeObjs = this.modeObjs.filter((x) => x !== o);
    }
    const c = this.farPoint(16);
    const body = this.downedProp(c.x, c.z);
    const ring = this.ring(c.x, c.z, 2.4, "#a78bfa", 0.7);
    const beam = this.beacon(c.x, c.z, 0.8, 10, "#a78bfa");
    this.rescueSpot = { x: c.x, z: c.z, objs: [body, ring, beam] };
    this.rescueT = 0;
  }

  /** speed run: only the active checkpoint is drawn */
  private showCheckpoint() {
    const dead = this.modeObjs.filter((o) => o.name === "cp");
    for (const o of dead) {
      o.removeFromParent();
      this.modeObjs = this.modeObjs.filter((x) => x !== o);
    }
    const cp = this.cpPts[this.cpIdx];
    if (!cp) return;
    const ring = this.ring(cp.x, cp.z, 3.2, "#34d399", 0.85);
    ring.name = "cp";
    const beam = this.beacon(cp.x, cp.z, 1.0, 16, "#34d399");
    beam.name = "cp";
  }

  /** a thin column of light that marks something from far away */
  private lightBeam(color: string, r: number, h: number) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 16, 1, true),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
    );
    m.position.set(0, h / 2, 0);
    this.scene.add(m);
    this.modeObjs.push(m);
  }

  private pickBounty() {
    const alive = this.bots.filter((f) => f.alive && !f.marked);
    this.bounty = alive.length ? alive[Math.floor(Math.random() * alive.length)] : null;
    for (const f of this.fighters) {
      if (!f.char) continue;
      const had = f.marked;
      const isNow = f === this.bounty;
      f.marked = isNow;
      if (isNow && !had) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.55, 0.06, 8, 24),
          new THREE.MeshBasicMaterial({ color: "#facc15" })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 2.15;
        ring.name = "bountyRing";
        f.char.root.add(ring);
      } else if (!isNow && had) {
        const old = f.char.root.getObjectByName("bountyRing");
        if (old) f.char.root.remove(old);
      }
    }
  }

  /** soft coloured ring under a team-mate / enemy so teams read at a glance */
  private addTeamRing(f: Fighter) {
    if (!f.char || f.isPlayer || f.team < 0) return;
    const t = teamOf(f.team);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.64, 24),
      new THREE.MeshBasicMaterial({ color: t.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    f.char.root.add(ring);
    f.teamRing = ring;
  }

  /** total kills per team (only counts fighters that are on a team) */
  teamKills(): [number, number] {
    const k: [number, number] = [0, 0];
    for (const f of this.fighters) if (f.team === 0 || f.team === 1) k[f.team] += f.kills;
    return k;
  }

  spawn(f: Fighter, initial = false) {
    const s = this.pickSpawn(f);
    f.pos.set(s.x, s.y + 0.02, s.z);
    f.vel.set(0, 0, 0);
    f.onGround = false;
    f.health = 100;
    f.armor = this.crowd?(f.isPlayer?45:32):0;
    f.down=f.revive=f.blind=0;if(f.spent)f.char?.equip("awm");f.spent=false;
    f.boss=this.mode==="cityz"&&f.id==="bot0"&&this.wave===7||this.mode==="survival"&&f.id==="bot0"&&(this.wave===3||this.wave===5);
    if(f.boss){f.health=this.wave*130;f.armor=100;this.cb.onPopup("BOSS   /   "+f.health+" HP","warn");}
    if(f.char)f.char.root.scale.setScalar(f.boss?1.62:1);
    f.alive = true;
    f.yaw = Math.atan2(s.x, s.z) + (Math.random() - 0.5) * 0.8;
    f.pitch = 0;
    // keep respawn invulnerability short so a well-aimed shot always lands
    f.protectUntil = this.time + (initial ? 0.8 : 0.9);
    f.lastHurt = -99;
    // stand back up when you respawn
    if (f.isPlayer) {
      this.prone = false;
      this.slideT = 0;
      this.slideCd = 0;
      this.crouch = 0;
      this.danceT = -1;
    }
    if (f.char) {
      f.char.root.visible = true;
      f.char.deadT = 0;
      f.char.root.position.copy(f.pos);
    }
    if (f.ai) {
      f.ai.target = null;
      f.ai.goalT = 0;
      f.ai.lx = f.pos.x;
      f.ai.lz = f.pos.z;
      f.ai.react = 0.5;
    }
    if (f.isPlayer) {
      this.pendingYaw = 0;
      this.pendingPitch = 0;
    }
  }

  /* ---------------------------------------------------------------- */
  /* input API                                                        */
  /* ---------------------------------------------------------------- */
  setMove(x: number, y: number) {
    this.joy.x = x;
    this.joy.y = y;
  }
  addLook(dx: number, dy: number) {
    // scoped shots need a slower camera, and the player can tune that separately
    const k = this.scopeT > 0.5 ? (this.cfg.settings.scopeSens ?? 1) : 1;
    this.pendingYaw += dx * k;
    this.pendingPitch += dy * k;
  }
  releaseTrigger(){this.fire.held=false;this.fire.pending=false;this.fire.zoomed=false;this.aimHeld=false;this.reloadT=0;this.jumpQueued=0}
  get canAct() {
    return this.phase === "playing" && this.player.alive && !this.paused && !this.dropBusy && !this.player.down && !this.field?.ride && !this.after?.locked;
  }
  fireDown() {
    if (!this.canAct || this.fire.held) return;
    this.fire.held = true;
    if((AUTO.has(this.weapon.id)||isMelee(this.weapon.id))&&this.fire.cd<=0)this.shootPlayer(this.scopeT>.6);
    this.fire.t = 0;
    this.fire.zoomed = false;
  }
  /** Release-to-shoot: exactly one bullet, zoom deactivates immediately. */
  fireUp() {
    if (!this.fire.held) return;
    const scoped = this.scopeT > 0.6;
    this.fire.held = false;
    this.fire.zoomed = false;
    this.fire.t = 0;
    if (!this.canAct) return;
    if((AUTO.has(this.weapon.id)||isMelee(this.weapon.id)))return;
    if (this.fire.cd <= 0) this.shootPlayer(scoped);
    else if (this.fire.cd < 0.3) {
      this.fire.pending = true;
      this.fire.pendingScoped = scoped;
    } else sfx.tick();
  }
  aimDown() {
    this.aimHeld = true;
  }
  aimUp() {
    this.aimHeld = false;
  }
  jump() {
    this.jumpQueued = 0.15;
  }

  /** dive forward along the floor; Ghost slides noticeably longer */
  slide() {
    const p = this.player;
    if (!this.canAct || !p.onGround || this.slideCd > 0 || this.prone) return;
    const hs = Math.hypot(p.vel.x, p.vel.z);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    // standing still still works: the dive pushes you forward
    const dx = hs > 1.2 ? p.vel.x / hs : fx;
    const dz = hs > 1.2 ? p.vel.z / hs : fz;
    const boost = this.cfg.skin.ability === "slide" ? 12.5 : 10.5;
    p.vel.x = dx * boost;
    p.vel.z = dz * boost;
    this.slideT = this.cfg.skin.ability === "slide" ? 0.95 : 0.7;
    this.slideCd = 1.9;
    this.prone = false;
    sfx.jump();
  }

  /** flat on the floor: tiny target, slow, steadier shots */
  toggleProne() {
    if (!this.canAct) return;
    this.prone = !this.prone;
    if (this.prone) this.slideT = 0;
    sfx.click();
  }

  /** signature dance: third-person emote, cancelled as soon as you move or shoot */
  dance(kind?: string) {
    if (!this.canAct) return;
    if (kind) this.danceKind = kind;
    this.danceT = 0;
    this.prone = false;
    this.slideT = 0;
    this.fire.held = false;
    this.fire.zoomed = false;
    this.aimHeld = false;
    this.jumpQueued = 0;
    sfx.click();
  }

  /** lob a grenade where the camera points */
  throwGrenade() {
    if(this.mode==="melee"||this.mode==="oneshot"||this.mode==="infection"&&this.player.team===1)return;
    if(this.mode==="gungame"){this.field.note("در نبرد سلاح‌ها فقط با سلاح مرحله پیش برو","Use your current weapon to advance");return;}
    if (!this.canAct || this.dropBusy || this.nadeCount <= 0 || this.nadeCd > 0) return;
    this.nadeCount -= 1;
    this.nadeCd = 0.85;
    const p = this.player;
    const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    const fx = -Math.sin(p.yaw) * cp, fy = sp, fz = -Math.cos(p.yaw) * cp;
    const x = this.camera.position.x + fx * 0.9;
    const y = this.camera.position.y + fy * 0.9 - 0.12;
    const z = this.camera.position.z + fz * 0.9;
    const vx = fx * 19 + p.vel.x * 0.6;
    const vy = fy * 19 + 3.6;
    const vz = fz * 19 + p.vel.z * 0.6;
    const k = `pn${++this.nadeId}`;
    this.spawnNade(x, y, z, vx, vy, vz, true, k);
    this.netSend?.({ t: "nade", f: this.netSelf, k, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2), vx: +vx.toFixed(2), vy: +vy.toFixed(2), vz: +vz.toFixed(2) });
    sfx.click();
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (p) this.releaseAll();
    else this.last = performance.now();
  }
  releaseAll = () => {
    this.fire.held = false;
    this.fire.zoomed = false;
    this.aimHeld = false;
    this.joy.x = this.joy.y = 0;
    this.keys = { f: 0, b: 0, l: 0, r: 0, shift: false };
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if ((e.target as HTMLElement)?.tagName === "INPUT") return;
    switch (e.code) {
      case "KeyW": case "ArrowUp": this.keys.f = 1; break;
      case "KeyS": case "ArrowDown": this.keys.b = 1; break;
      case "KeyA": case "ArrowLeft": this.keys.l = 1; break;
      case "KeyD": case "ArrowRight": this.keys.r = 1; break;
      case "ShiftLeft": case "ShiftRight": this.keys.shift = true; break;
      case "Space": if(this.dropBusy)this.jumpFromPlane();else this.jump();break;
      case "KeyG": this.throwGrenade(); break;
      case "KeyR": this.reload(); break;
      case "KeyV": this.toggleThirdPerson(); break;
      case "KeyF": if(this.after.prompt())this.after.action();else if(this.dropBusy)this.jumpFromPlane();else this.field.action(isRoyale(this.mode)?"ride":this.mode==="prop"?"prop":"torch");break;
      case "KeyN":this.field.action("nv");break;
      case "KeyI":this.field.action("inspect");break;
      case "KeyT":this.field.action("nade");break;
      case "KeyZ":this.field.action("left");break;
      case "KeyX":this.field.action("right");break;
      case "KeyH":this.field.action("heal");break;
      case "KeyB": this.dance(); break;
      default: return;
    }
    e.preventDefault();
  };
  private onKeyUp = (e: KeyboardEvent) => {
    switch (e.code) {
      case "KeyW": case "ArrowUp": this.keys.f = 0; break;
      case "KeyS": case "ArrowDown": this.keys.b = 0; break;
      case "KeyA": case "ArrowLeft": this.keys.l = 0; break;
      case "KeyD": case "ArrowRight": this.keys.r = 0; break;
      case "ShiftLeft": case "ShiftRight": this.keys.shift = false; break;
      default: return;
    }
  };

  /* ---------------------------------------------------------------- */
  /* main loop                                                        */
  /* ---------------------------------------------------------------- */
  /** "vivid" colour grade – punchy saturation like a stylised poster */
  private vividState: boolean | null = null;

  /** render at the sharpest ratio that still fits the frame budget */
  private applyResolution() {
    let f = this.perfZoomedOut ? 0.66 : 1;
    if (this.dropQuality) f = Math.min(f, 0.7);
    const ratio = Math.max(0.55, this.baseDpr * f);
    this.renderer.setPixelRatio(ratio);
    this.post?.setPixelRatio(ratio);
  }

  /** the plane / chute segment covers the whole island, so shadows and pixels
   *  are frozen for its few seconds and restored the moment boots hit dirt.
   *  That is what keeps the drop gliding instead of stuttering frame by frame. */
  private syncDropQuality() {
    const busy = this.dropBusy;
    if (busy === this.dropQuality) return;
    this.dropQuality = busy;
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.autoUpdate = !busy;
      if (!busy) this.renderer.shadowMap.needsUpdate = true;
    }
    this.post?.setBloom(!busy);
    this.applyResolution();
  }

  private applyGrade() {
    const vivid = this.cfg.settings.vivid !== false;
    if (vivid === this.vividState) return;
    this.vividState = vivid;
    const cv = this.renderer.domElement;
    // the CSS filter is skipped on the "low" preset to protect the frame rate;
    // tone mapping + the palette boost still give the same look there
    const cheap = this.cfg.settings.quality === "low";
    cv.style.filter = vivid && !cheap ? "saturate(1.38) contrast(1.07) brightness(1.04)" : "";
    // Neutral tone mapping keeps the punch that ACES washes out
    this.renderer.toneMapping = vivid ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.cfg.map.exposure * (vivid ? 1.1 : 1);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (typeof document !== "undefined" && document.hidden) {
      this.last = performance.now();
      return;
    }
    const now = performance.now();
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt <= 0) return;
    this.fpsAcc += Math.min(.35,(now-(this.frameClock||now))*.001);this.frameClock=now;
    this.fpsFrames++;
    if (this.fpsAcc >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsAcc);
      this.fpsAcc = 0;
      this.fpsFrames = 0;
      // adaptive resolution with hysteresis: prevents slowRuns sticking between 45–55 fps
      if (this.fps < 44) {
        this.slowRuns++;
        this.fastRuns = 0;
      } else if (this.fps > 56) {
        this.fastRuns++;
        this.slowRuns = 0;
      } else {
        this.slowRuns = Math.max(0, this.slowRuns - 1);
        this.fastRuns = 0;
      }
      /* post stack costs the most, so it is the first thing to go when the
         frame budget is missed — and the first back when the device copes */
      if (this.post && this.slowRuns >= 2 && this.post.bloomOn) this.post.setBloom(false);
      if (this.post && this.post.enabled && this.slowRuns >= 4) this.post.enabled = false;
      if (this.post && !this.post.enabled && this.fastRuns >= 4 && this.cfg.settings.quality !== "low") {
        this.post.enabled = true;
        this.post.setBloom(true);
      }
      if (!this.perfZoomedOut && this.slowRuns >= 3) {
        this.perfZoomedOut = true;
        this.fastRuns = 0;
        this.applyResolution();
      } else if (this.perfZoomedOut && this.fastRuns >= 6) {
        this.perfZoomedOut = false;
        this.fastRuns = 0;
        this.applyResolution();
      }
    }
    this.syncDropQuality();
    if (!this.paused) this.update(dt);
    this.applyGrade();
    if (this.post && this.post.enabled) {
      if (this.hurtT > 0) this.hurtT = Math.max(0, this.hurtT - dt * 1.9);
      if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt * 3.4);
      this.post.feedback(this.hurtT, this.flashT);
      this.post.render(dt);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  };

  /** keep the shadow frustum centred on the action instead of the map origin:
   *  same cost, far sharper contact shadows across the whole arena */
  private followShadows() {
    if (!this.renderer.shadowMap.enabled) return;
    const p = this.player.pos;
    const ax = Math.round(p.x * 2) / 2;
    const az = Math.round(p.z * 2) / 2;
    if (Math.abs(ax - this.shadowAnchor.x) < 3 && Math.abs(az - this.shadowAnchor.z) < 3) return;
    this.shadowAnchor.set(ax, 0, az);
    this.sun.target.position.set(ax, 0, az);
    this.sun.position.set(ax + this.sunDir.x * 80, this.sunDir.y * 80, az + this.sunDir.z * 80);
    this.sun.target.updateMatrixWorld();
  }

  private update(dt: number) {
    this.time += dt;
    this.followShadows();
    this.after.tick(dt);this.field.begin(dt);
    if (this.phase === "countdown") {
      this.countdown -= dt;
      const n = Math.ceil(this.countdown);
      if (n !== this.lastCount && n >= 1) {
        this.lastCount = n;
        this.cb.onCountdown(String(n));
        sfx.beep();
      }
      if (this.countdown <= 0) {
        this.phase = "playing";
        if(!this.crowd)this.cb.onCountdown("FIGHT!");
        if (this.mode === "story") this.cb.onPopup(getSave().lang==="fa"?"مأموریت اول • ۶ دشمن را حذف کن":"MISSION 1: CLEAR THE SQUAD", "streak");
        if (this.mode === "bomb") this.cb.onPopup(`PLANT AT SITE ${this.site.label}`, "info");
        if (this.mode === "speed") this.cb.onPopup("RUN THE CHECKPOINTS", "info");
        if (this.mode === "build") this.cb.onPopup("DEFEND THE REACTOR", "info");
        if (this.mode === "deliver") this.cb.onPopup("MOVE THE PACKAGE HOME", "info");
        if (this.mode === "rescue") this.cb.onPopup("REVIVE THREE DOWNED OPERATIVES", "info");
        sfx.beep(true);
        for (const f of this.fighters) if(!f.landing)f.protectUntil = this.time + 1.5;
      }
    } else if (this.phase === "playing") {
      this.timeLeft -= dt;
      if (this.timeLeft <= 10 && Math.ceil(this.timeLeft) !== Math.ceil(this.timeLeft + dt)) sfx.tick();
      if(!this.after.duel)this.modeTick(dt);
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.finish();
      } else if (this.mode === "tdm") {
        const tk = this.teamKills();
        if (Math.max(tk[0], tk[1]) >= TEAM_SCORE_LIMIT) this.finish();
      } else if (this.mode === "duel") {
        let best = 0;
        for (const f of this.fighters) if (f.kills > best) best = f.kills;
        if (best >= 5) this.finish();
      }
    }

    if(this.crowd&&this.phase==="playing")this.flightTime+=dt;
    this.updatePlayer(dt);
    this.updateArmorPads(dt);
    this.updateNades(dt);
    for (const f of this.fighters) if (!f.isPlayer && !f.remote && f.ai) this.updateBot(f, dt);
    this.netTick(dt);
    this.syncCharacters(dt);
    this.field.view(dt,this.reloadT/this.reloadTotal);this.after.view(dt,this.reloadT/this.reloadTotal);

    this.fx.update(dt);
    this.updateBlasts(dt);
    this.weather.update(dt, this.camera.position);
    this.sky.update(dt, this.camera.position);
    if (!this.dropQuality) this.updateSun();

    this.hudT -= dt;
    if (this.hudT <= 0) {
      this.hudT = 0.12;
      this.cb.onHud(this.hudState());
    }
  }

  /* ---------------------------------------------------------------- */
  /* armor pads                                                        */
  /* ---------------------------------------------------------------- */
  /** glowing plates on the ground: grab one and body shots stop hurting */
  private buildArmorPads() {
    const shuffled = [...this.freePoints].sort(() => Math.random() - 0.5);
    const chosen: { x: number; y: number; z: number }[] = [];
    for (const p of shuffled) {
      if (chosen.length >= 3) break;
      if (chosen.every((c) => Math.hypot(c.x - p.x, c.z - p.z) > 16)) chosen.push(p);
    }
    if (!chosen.length && this.freePoints.length) chosen.push(this.freePoints[0]);
    const geo = new THREE.BoxGeometry(0.62, 0.78, 0.14);
    for (const c of chosen) {
      const mat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.85, metalness: 0.65, roughness: 0.28 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(c.x, c.y + 1.0, c.z);
      mesh.castShadow = true;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.8, 0.05, 6, 22),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.45 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -0.55;
      mesh.add(ring);
      this.scene.add(mesh);
      this.armorPads.push({ mesh, x: c.x, y: c.y, z: c.z, ready: true, respawnAt: 0 });
    }
  }

  private updateArmorPads(dt: number) {
    const p = this.player;
    for (const pad of this.armorPads) {
      if (pad.ready) {
        pad.mesh.rotation.y += dt * 1.7;
        pad.mesh.position.y = pad.y + 1.0 + Math.sin(this.time * 2 + pad.x) * 0.08;
        if (p.alive && this.phase === "playing" && p.armor < ARMOR_MAX) {
          const d = Math.hypot(p.pos.x - pad.x, p.pos.z - pad.z);
          if (d < 1.7 && Math.abs(p.pos.y - pad.y) < 2.2) {
            pad.ready = false;
            pad.mesh.visible = false;
            pad.respawnAt = this.time + ARMOR_RESPAWN;
            p.armor = ARMOR_MAX;
            // a plate also tops up the grenade pouch
            if (this.nadeCount < NADE_START) this.nadeCount += 1;
            sfx.armor();
            this.cb.onPopup("+ARMOR", "armor");
            this.fx.burst(pad.x, pad.y + 1.1, pad.z, ["#7dd3fc", "#38bdf8", "#e0f2fe"], 14, 4, 0.1, 0.6, 0, 1, 0, 1);
          }
        }
      } else if (this.time >= pad.respawnAt) {
        pad.ready = true;
        pad.mesh.visible = true;
      }
    }
  }

  /* ---------------------------------------------------------------- */
  /* grenades                                                          */
  /* ---------------------------------------------------------------- */
  private spawnNade(x: number, y: number, z: number, vx: number, vy: number, vz: number, mine: boolean, k: string) {
    // proper frag grenade: ribbed body, top cap, spoon lever and a pull ring
    const mesh = new THREE.Group();
    const shellMat = new THREE.MeshStandardMaterial({ color: "#3d4a3a", metalness: 0.5, roughness: 0.55 });
    const ribMat = new THREE.MeshStandardMaterial({ color: "#26301f", metalness: 0.7, roughness: 0.4 });
    const steel = new THREE.MeshStandardMaterial({ color: "#9aa3ad", metalness: 0.9, roughness: 0.28 });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), shellMat);
    shell.scale.set(1, 1.16, 1);
    shell.castShadow = true;
    mesh.add(shell);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.124 - Math.abs(i - 1.5) * 0.006, 0.0075, 6, 20), ribMat);
      rib.rotation.x = Math.PI / 2;
      rib.position.y = -0.075 + i * 0.05;
      mesh.add(rib);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.058, 0.055, 14), steel);
    cap.position.y = 0.152;
    mesh.add(cap);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.135, 0.012), steel);
    lever.position.set(0.05, 0.155, 0);
    lever.rotation.z = -0.22;
    mesh.add(lever);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0075, 6, 16), new THREE.MeshStandardMaterial({ color: "#e8b64c", metalness: 0.9, roughness: 0.25 }));
    ring.position.set(-0.055, 0.205, 0);
    ring.rotation.y = Math.PI / 2;
    mesh.add(ring);
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), new THREE.MeshBasicMaterial({ color: "#ff3b30" }));
    led.name = "led";
    led.position.set(0, 0.185, 0);
    mesh.add(led);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    mesh.userData.kind=this.field.grenade;
    this.nades.push({ mesh, pos: new THREE.Vector3(x, y, z), vel: new THREE.Vector3(vx, vy, vz), fuse: NADE_FUSE, mine, k });
  }

  private updateNades(dt: number) {
    this.nadeCd = Math.max(0, this.nadeCd - dt);
    for (let i = this.nades.length - 1; i >= 0; i--) {
      const g = this.nades[i];
      g.vel.y -= 26 * dt;
      const nx = g.pos.x + g.vel.x * dt;
      const nz = g.pos.z + g.vel.z * dt;
      // a wall stops the throw instead of letting it fly through geometry
      if (this.world.isFree(nx, g.pos.y, nz, 0.16, 0.3)) {
        g.pos.x = nx;
        g.pos.z = nz;
      } else {
        g.vel.x *= -0.3;
        g.vel.z *= -0.3;
      }
      g.pos.y += g.vel.y * dt;
      const gy = this.world.standY(g.pos.x, g.pos.z, 0.15, g.pos.y + 0.5);
      if (!Number.isNaN(gy) && g.pos.y <= gy + 0.14) {
        g.pos.y = gy + 0.14;
        if (g.vel.y < -1.4) {
          g.vel.y *= -0.34;
          g.vel.x *= 0.55;
          g.vel.z *= 0.55;
        } else {
          g.vel.set(g.vel.x * 0.8, 0, g.vel.z * 0.8);
        }
      }
      g.mesh.position.copy(g.pos);
      g.mesh.rotation.x += dt * 7;
      g.mesh.rotation.z += dt * 5;
      g.fuse -= dt;
      // the fuse light blinks, faster as the timer runs out
      const led = g.mesh.getObjectByName("led");
      if (led) led.visible = g.fuse > 0.9 || Math.floor(g.fuse * (g.fuse < 0.4 ? 22 : 12)) % 2 === 0;
      if (g.fuse > 0) continue;
      this.scene.remove(g.mesh);
      this.nades.splice(i, 1);
      if (!g.mine){const owner=this.fighters.find(x=>x.id===g.k);if(owner){this.boomFx(g.pos.x,g.pos.y,g.pos.z);this.blastDamage(owner,g.pos.x,g.pos.y,g.pos.z)}continue}
      if(g.mesh.userData.kind){this.field.grenadeFx(g.pos,g.mesh.userData.kind);continue;}
      this.boomFx(g.pos.x, g.pos.y, g.pos.z);
      this.blastDamage(this.player, g.pos.x, g.pos.y, g.pos.z);
    }
  }

  /** visual + audio part of an explosion */
  boomFx(x: number, y: number, z: number) {
    // fireball, sparks, dust, plus a light flash and a ground shockwave
    this.fx.burst(x, y + 0.25, z, ["#fff3b0", "#ffcf5a", "#ff8a1f", "#ff3b1f"], 60, 15, 0.34, 0.95, 0, 1, 0, 1.9, 4);
    this.fx.burst(x, y + 0.15, z, ["#f8fafc", "#cbd5e1", "#94a3b8"], 26, 7.5, 0.26, 1.5, 0, 1, 0, 1.5, 1.4);
    this.fx.burst(x, y + 0.05, z, ["#4b5563", "#374151", "#1f2937"], 22, 4.2, 0.36, 2.2, 0, 1, 0, 1.1, -0.6);
    this.fx.burst(x, y + 0.2, z, ["#ffd9a0", "#ffb347"], 18, 11, 0.12, 0.8, 0, 1, 0, 1.2, 9);

    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: "#ffe9b0", transparent: true, opacity: 0.9, depthWrite: false })
    );
    flash.position.set(x, y + 0.3, z);
    flash.scale.setScalar(0.4);
    this.scene.add(flash);
    const wave = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.9, 32),
      new THREE.MeshBasicMaterial({ color: "#ffd9a0", transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
    );
    wave.rotation.x = -Math.PI / 2;
    wave.position.set(x, y + 0.06, z);
    this.scene.add(wave);
    this.blasts.push({ flash, wave, t: 0, dur: 0.55, x, y, z });

    const light = new THREE.PointLight("#ffb347", 90, 16, 2);
    light.position.set(x, y + 0.6, z);
    this.scene.add(light);
    this.blastLights.push({ light, t: 0 });

    const d = Math.hypot(x - this.camera.position.x, z - this.camera.position.z);
    if (d < 60) sfx.boom();
    this.shake = Math.max(this.shake, clamp(1 - d / 26, 0, 1));
  }
  private updateBlasts(dt: number) {
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.t += dt;
      const k = b.t / b.dur;
      if (k >= 1) {
        this.scene.remove(b.flash);
        this.scene.remove(b.wave);
        (b.flash.material as THREE.Material).dispose();
        b.flash.geometry.dispose();
        (b.wave.material as THREE.Material).dispose();
        b.wave.geometry.dispose();
        this.blasts.splice(i, 1);
        continue;
      }
      const s = 0.5 + k * 5.4;
      b.flash.scale.setScalar(s);
      (b.flash.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k) * (1 - k);
      const w = 0.6 + k * 7.5;
      b.wave.scale.setScalar(w);
      (b.wave.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k);
    }
    for (let i = this.blastLights.length - 1; i >= 0; i--) {
      const l = this.blastLights[i];
      l.t += dt;
      const k = l.t / 0.32;
      if (k >= 1) {
        this.scene.remove(l.light);
        l.light.dispose();
        this.blastLights.splice(i, 1);
        continue;
      }
      l.light.intensity = 90 * (1 - k) * (1 - k);
    }
  }

  /** radial damage; every victim sees it through its own health */
  private blastDamage(attacker: Fighter, x: number, y: number, z: number) {
    for (const f of this.fighters) {
      if (!f.alive) continue;
      const d = Math.hypot(f.pos.x - x, f.pos.y + 0.9 - y, f.pos.z - z);
      if (d > NADE_RADIUS) continue;
      if (!this.world.hasLOS(x, y + 0.35, z, f.pos.x, f.pos.y + 1.0, f.pos.z)) continue;
      const dmg = blastDamage(d, NADE_RADIUS);
      this.damage(f,attacker,dmg,false,true);
    }
  }

  private updateSun() {
    const p = this.player.pos;
    const step = 68 / this.sun.shadow.mapSize.x;
    const tx = Math.round(p.x / step) * step;
    const tz = Math.round(p.z / step) * step;
    this.sun.target.position.set(tx, 0, tz);
    this.sun.position.set(tx + this.sunDir.x * 70, this.sunDir.y * 70, tz + this.sunDir.z * 70);
    this.sun.target.updateMatrixWorld();
  }

  /* ---------------------------------------------------------------- */
  /* player                                                           */
  /* ---------------------------------------------------------------- */
  private updatePlayer(dt: number) {
    const p = this.player;
    const cam = this.camera;
    const st = this.cfg.settings;

    // --- hold-to-zoom state machine ---
    if (this.fire.held) {
      if (!this.canAct) {
        this.fire.held = false;
        this.fire.zoomed = false;
      } else {
        this.fire.t += dt;
        if((AUTO.has(this.weapon.id)||isMelee(this.weapon.id))){
          if(this.fire.cd<=0&&this.reloadT<=0)this.shootPlayer(this.scopeT>.6);
        } else if (this.fire.t >= ZOOM_DELAY) this.fire.zoomed = true;
      }
    }
    this.fire.cd = Math.max(0, this.fire.cd - dt);
    if (this.reloadT > 0) {
      const before = 1 - this.reloadT / Math.max(0.001, this.reloadTotal);
      this.reloadT = Math.max(0, this.reloadT - dt);
      const after = 1 - this.reloadT / Math.max(0.001, this.reloadTotal);
      if (before < 0.55 && after >= 0.55) sfx.reload("in");
      if (this.reloadT === 0) this.finishReload();
    }
    this.shake = Math.max(0, this.shake - dt * 1.6);
    if (this.fire.pending && this.fire.cd <= 0) {
      this.fire.pending = false;
      if (this.canAct) this.shootPlayer(this.fire.pendingScoped);
    }
    const wantScope = this.canAct && !isMelee(this.weapon.id) && !this.field.prop && (this.aimHeld || this.fire.zoomed);
    if (wantScope && !this.scopedPrev) sfx.scopeIn();
    else if (!wantScope && this.scopedPrev) sfx.scopeOut();
    this.scopedPrev = wantScope;
    // the optic snaps in a few frames instead of easing over a fifth of a second
    this.scopeT += ((wantScope ? 1 : 0) - this.scopeT) * (1 - Math.exp(-dt * 46));
    if (Math.abs(this.scopeT) < 0.001) this.scopeT = 0;
    const ease = this.scopeT * this.scopeT * (3 - 2 * this.scopeT);
    const fov = BASE_FOV + (this.scopeFovNow - BASE_FOV) * ease;
    if (Math.abs(fov - cam.fov) > 0.01) {
      cam.fov = fov;
      cam.updateProjectionMatrix();
    }

    // --- look ---
    const fovScale = cam.fov / BASE_FOV;
    const k = 0.0043 * st.sensitivity * (0.35 + 0.65 * fovScale) * this.assistFactor;
    const a = 1 - Math.exp(-dt * 55);
    const dyaw = this.pendingYaw * a;
    const dpit = this.pendingPitch * a;
    this.pendingYaw -= dyaw;
    this.pendingPitch -= dpit;
    if (p.alive || this.phase !== "playing") {
      p.yaw -= dyaw * k;
      p.pitch = clamp(p.pitch - dpit * k * (st.invertY ? -1 : 1), -1.45, 1.45);
    }
    this.swayX += (clamp(-dyaw * k * 1.2, -0.05, 0.05) - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (clamp(dpit * k * 1.2, -0.04, 0.04) - this.swayY) * Math.min(1, dt * 10);
    if(this.field.ride){this.field.drive(dt);return;}
    if (st.aimAssist&&!this.dropBusy) this.updateAssist(dt);

    // --- movement ---
    const moving = { speed: 0, run: false };
    if (this.dropBusy) {
      this.dropTick(dt);
      if(this.dropBusy){
        this.vm.group.visible=false;
        if(this.hipEl)this.hipEl.style.opacity="0";
        if(this.scopeEl)this.scopeEl.style.visibility="hidden";
        if(this.drop==="plane"){
          const yaw=p.yaw+.36+.19*Math.sin(this.time*.38);
          cam.position.set(this.plane.x+Math.sin(yaw)*18,this.plane.y+12.4+Math.sin(this.time*.76)*.55,this.plane.z+Math.cos(yaw)*18);
          cam.lookAt(this.plane.x,this.plane.y-3+Math.min(5,p.pitch*9),this.plane.z);
        }else{
          const chute=this.drop==="chute",dist=chute?10.8:6.5;
          const elevation=clamp((chute?.32:.64)-p.pitch*.5,.1,1.21);
          const back=dist*Math.cos(elevation);
          cam.position.set(p.pos.x+Math.sin(p.yaw)*back,p.pos.y+2.2+dist*Math.sin(elevation),p.pos.z+Math.cos(p.yaw)*back);
          cam.lookAt(p.pos.x,p.pos.y+(chute?1.98:-.3),p.pos.z);
          this.world.move(p,dt);this.clampBounds(p);
        }
        return;
      }
    }
    if (p.alive && this.phase === "playing" && !this.dropBusy) {
      let mx = clamp(this.joy.x + this.keys.r - this.keys.l, -1, 1);
      let my = clamp(this.joy.y + this.keys.f - this.keys.b, -1, 1);
      let mag = Math.hypot(mx, my);
      if (mag < 0.12) {
        mx = my = mag = 0;
      } else if (mag > 1) {
        mx /= mag;
        my /= mag;
        mag = 1;
      }
      const run = mag > 0.8 || (this.keys.shift && mag > 0);
      let speed = mag === 0 ? 0 : run ? RUN : WALK * (0.55 + 0.45 * mag);
      if (this.scopeT > 0.2) speed *= 0.5;
      if (this.prone) speed *= 0.42;
      if (this.slideT > 0) speed *= 0.9;
      // carrying the package slows you down: the delivery run needs an escort
      if (this.carrying) speed *= 0.84;
      if(this.field.swim)speed*=.55;
      if(isMelee(this.weapon.id))speed*=1.14;
      if(p.down||this.after.locked){speed=0;p.vel.x=p.vel.z=0;this.jumpQueued=0}
    if (this.slideT > 0 && Math.hypot(p.vel.x, p.vel.z) < 0.6) this.slideT = 0;
      const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
      const wx = (-sy * my + cy * mx) * (mag === 0 ? 0 : 1) * (mag === 0 ? 0 : 1 / Math.max(mag, 0.0001));
      const wz = (-cy * my - sy * mx) * (mag === 0 ? 0 : 1 / Math.max(mag, 0.0001));
      const tx = wx * speed, tz = wz * speed;
      // a dive keeps its momentum: the stick only steers a little
      const acc = this.slideT > 0 ? 1.1 : p.onGround ? 16 : 3.5;
      const f = Math.min(1, acc * dt);
      p.vel.x += (tx - p.vel.x) * f;
      p.vel.z += (tz - p.vel.z) * f;
      moving.speed = speed;
      moving.run = run;

      // jump
      this.jumpQueued = Math.max(0, this.jumpQueued - dt);
      this.coyote = p.onGround ? 0.1 : Math.max(0, this.coyote - dt);
      if (this.jumpQueued > 0 && this.coyote > 0 && !this.prone&&!p.down) {
        p.vel.y = 8.7;
        p.onGround = false;
        this.coyote = 0;
        this.jumpQueued = 0;
        sfx.jump();
      }
    } else {
      p.vel.x *= 0.85;
      p.vel.z *= 0.85;
      if (this.phase !== "playing") {
        p.vel.x = p.vel.z = 0;
      }
    }
    const wasGround = p.onGround;
    const fallV = p.vel.y;
    if(!this.after.riding)this.world.move(p, dt);
    if(this.field.swim&&p.pos.y<.15){p.pos.y=.085+.04*Math.sin(this.time*5);p.vel.y=0;p.onGround=true;}
    if (!wasGround && p.onGround && fallV < -6) sfx.land();
    this.clampBounds(p);
    if (p.pos.y < -20) this.spawn(p);

    // footsteps / bob
    const hs = Math.hypot(p.vel.x, p.vel.z);
    if (p.alive && p.onGround && hs > 0.5) {
      this.bobPhase += dt * hs * 1.45;
      this.stepAcc += hs * dt;
      const stride = moving.run ? 3.0 : 2.1;
      if (this.stepAcc > stride) {
        this.stepAcc = 0;
        sfx.step(moving.run);
      }
    } else this.bobPhase += dt * 1.2;

    // health regen
    if (p.alive && this.time - p.lastHurt > 4.5 && p.health < 100) p.health = Math.min(100, p.health + 14 * dt);

    // --- emote ---
    if (this.danceT >= 0) {
      this.danceT += dt;
      const wantMove = Math.hypot(this.joy.x, this.joy.y) > 0.25;
      // a tap on the dance button must survive a sticky fire/joystick for a
      // moment, otherwise the emote cancels on its very first frame
      const committed = this.danceT > 0.45;
      if (this.danceT > 5.5 || !p.alive || (committed && (wantMove || this.fire.held || this.jumpQueued > 0))) this.danceT = -1;
    }
    // the emote camera is third person, so the body has to be there for it
    const showBody = this.player.char && p.alive && (this.danceT >= 0 || (this.thirdPerson && this.scopeT < 0.4));
    if (this.player.char) {
      this.player.char.root.visible = !!showBody;
      if (showBody) {
        this.player.char.root.position.copy(p.pos);
        this.player.char.root.rotation.y = p.yaw;
      }
    }

    // --- camera ---
    this.recoilPitch *= Math.exp(-dt * 8);
    this.slideT = Math.max(0, this.slideT - dt);
    this.slideCd = Math.max(0, this.slideCd - dt);
    const downWant = this.slideT > 0 ? 0.75 : this.prone ? 0.95 : 0;
    this.crouch += (downWant - this.crouch) * Math.min(1, dt * 12);
    let eyeY = p.pos.y + EYE - this.crouch;
    let roll = 0;
    if (!p.alive) {
      this.deathT += dt;
      const dk = Math.min(1, this.deathT * 1.8);
      eyeY = p.pos.y + EYE - (EYE - 0.32) * dk;
      roll = dk * 0.9;
    } else this.deathT = 0;
    const bobAmp = p.alive && p.onGround ? Math.min(1, hs / 5) * (1 - this.scopeT) : 0;
    const bobY = Math.sin(this.bobPhase * 2) * 0.035 * bobAmp;
    const bobX = Math.cos(this.bobPhase) * 0.018 * bobAmp;
    if (this.danceT >= 0) {
      // orbit shot around the dancing character
      const ang = p.yaw + Math.PI + Math.sin(this.danceT * 0.55) * 0.6;
      const dist = 3.4 + Math.sin(this.danceT * 1.1) * 0.2;
      cam.position.set(p.pos.x + Math.sin(ang) * dist, p.pos.y + 1.85 + Math.sin(this.danceT * 2) * 0.1, p.pos.z + Math.cos(ang) * dist);
      cam.lookAt(p.pos.x, p.pos.y + 1.02, p.pos.z);
    } else if (this.thirdPerson && this.scopeT < 0.4 && p.alive) {
      // third person: the rig hangs behind the shoulder but keeps the *same*
      // yaw and pitch as first person, so dragging never flips the view
      const dist = 3.35;
      const side = 0.6;
      const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
      const fwx = -Math.sin(p.yaw) * cp, fwy = sp, fwz = -Math.cos(p.yaw) * cp;
      const rgx = Math.cos(p.yaw), rgz = -Math.sin(p.yaw);
      const cx = p.pos.x - fwx * dist + rgx * side;
      const cz = p.pos.z - fwz * dist + rgz * side;
      let cy = eyeY + 0.3 - fwy * dist;
      const gy = this.world.standY(cx, cz, 0.3, cy + 0.7);
      if (!Number.isNaN(gy) && cy < gy + 0.35) cy = gy + 0.35;
      cam.position.set(cx, cy, cz);
      cam.rotation.set(p.pitch + this.recoilPitch, p.yaw, roll);
    } else {
      cam.position.set(p.pos.x, eyeY + bobY, p.pos.z);
      cam.rotation.set(p.pitch + this.recoilPitch, p.yaw, roll);
    }
    if (this.shake > 0.001&&getSave().storm.shake!==false) {
      const k = this.shake * this.shake;
      cam.position.x += (Math.random() - 0.5) * k * 0.9;
      cam.position.y += (Math.random() - 0.5) * k * 0.9;
      cam.rotation.z += (Math.random() - 0.5) * k * 0.09;
    }

    // --- spectator: a dead royale player rides a stable target (killer-first, prev/next) ---
    if (this.spectateOn) {
      this.spectateT -= dt;
      const alive = this.fighters.filter((f) => f.alive && !f.isPlayer);
      let target = alive.find((f) => f.id === this.spectateId) || null;
      if (!target && alive.length) {
        target = alive[0];
        this.spectateId = target.id;
      }
      if (target) {
        const ang = this.time * 0.32;
        const dist = 6.4;
        const gy = this.world.standY(target.pos.x, target.pos.z, 0.6, target.pos.y + 2.2);
        const baseY = Number.isNaN(gy) ? target.pos.y : Math.max(target.pos.y, gy);
        cam.position.set(target.pos.x + Math.sin(ang) * dist, baseY + 3.2, target.pos.z + Math.cos(ang) * dist);
        cam.lookAt(target.pos.x, baseY + 1.15, target.pos.z);
      }
      this.vm.group.visible = false;
      if (this.spectateT <= 0 || alive.length <= 1) {
        this.endSpectate();
        return;
      }
    }

    // --- viewmodel ---
    this.vmRecoil = Math.max(0, this.vmRecoil - dt * 5);
    const vm = this.vm;
    vm.group.visible = p.alive && this.scopeT < 0.35 && this.danceT < 0 && !(this.thirdPerson && this.scopeT < 0.35);
    vm.group.position.set(this.swayX + bobX * 1.5, this.swayY + bobY * 1.2 - ease * 0.14, 0);
    // a reload is animated: the rifle dips, rolls and comes back up
    const rl = this.reloadT > 0 ? 1 - this.reloadT / Math.max(0.001, this.reloadTotal) : 0;
    const dip = this.reloadT > 0 ? Math.sin(Math.min(1, Math.max(0, rl)) * Math.PI) : 0;
    // the rifle keeps its fitted resting place (see createViewmodel) and only
    // the recoil / reload dip moves it from there
    vm.gun.position.z = vm.home.z + this.vmRecoil * 0.07 + dip * 0.14;
    vm.gun.position.y = vm.home.y - dip * 0.2;
    vm.gun.position.x = vm.home.x;
    vm.gun.rotation.x = this.vmRecoil * 0.1 + dip * 0.55;
    vm.gun.rotation.z = dip * 0.4;
    if (this.vmFlashT > 0) {
      this.vmFlashT -= dt;
      if (this.vmFlashT <= 0) vm.flash.visible = false;
    }

    // overlays
    if (this.scopeEl) {
      const o = smooth(0.4, 0.9, this.scopeT);
      this.scopeEl.style.opacity = String(o);
      this.scopeEl.style.visibility = o < 0.01 ? "hidden" : "visible";
    }
    if (this.hipEl) this.hipEl.style.opacity = String(1 - smooth(0.0, 0.5, this.scopeT));
  }

  /* ---------------------------------------------------------------- */
  /* per-mode rules                                                   */
  /* ---------------------------------------------------------------- */
  private modeTick(dt: number) {
    const p = this.player;
    if (isRoyale(this.mode)) {
      // four circles: hold, close, hold, close … the damage climbs with every ring
      const b = this.world.bounds;
      const half = Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2;
      const steps = [0.72, 0.45, 0.21, 0.055];
      if(this.timeLeft<24)this.zoneTarget=0;
      this.lootTick(dt);
      this.zoneHold -= dt;
      if (this.zoneHold <= 0 && this.zonePhase < steps.length) {
        this.zonePhase += 1;
        this.zoneTarget = Math.max(9, half * steps[Math.min(this.zonePhase - 1, steps.length - 1)]);
        this.zoneHold = this.zonePhase>=steps.length?1e9:46;
        this.cb.onPopup(getSave().lang==="fa"?"حلقهٔ "+this.zonePhase+" در حال جمع شدن است":"ZONE "+this.zonePhase+" CLOSING", "warn");
        sfx.tick();
      }
      if (this.zoneR > this.zoneTarget) this.zoneR = Math.max(this.zoneTarget, this.zoneR - (this.timeLeft<24?1.84:4.72)*dt);
      if (this.zoneMesh) {
        this.zoneMesh.scale.set(this.zoneR, 26, this.zoneR);
        const mat = this.zoneMesh.material as THREE.MeshBasicMaterial;
        mat.opacity = 0.14 + Math.sin(this.time * 2) * 0.03;
      }
      this.zoneT -= dt;
      if (this.zoneT <= 0) {
        this.zoneT = 0.5;
        for(const f of this.fighters){
          if(!f.alive||f.landing||(f.isPlayer&&this.dropBusy))continue;
          if(Math.hypot(f.pos.x,f.pos.z)<=this.zoneR&&this.zoneR>0)continue;
          this.damage(f,f,2+this.zonePhase*2,false,true);
          if(f.isPlayer&&this.time>this.warningAt){this.warningAt=this.time+3;this.cb.onPopup(this.cfg.settings && document.documentElement.lang==="fa"?"به حلقهٔ امن برگرد":"RETURN TO THE RING","warn");}
        }
      }
      if (this.mode!=="lastsignal"&&p.alive && this.bots.every((f) => !f.alive||f.squad===0)) this.finish();
    } else if (this.mode === "point") {
      this.zoneT += dt;
      let mine = 0;
      let theirs = 0;
      for (const pad of this.zonePads) {
        const inMe = p.alive && Math.hypot(p.pos.x - pad.x, p.pos.z - pad.z) < pad.r;
        const inThem = this.bots.some((f) => f.alive && Math.hypot(f.pos.x - pad.x, f.pos.z - pad.z) < pad.r);
        const owner = inMe && !inThem ? 0 : inThem && !inMe ? 1 : inMe && inThem ? 2 : -1;
        if (owner !== pad.owner) {
          pad.owner = owner;
          const col = owner === 0 ? "#38bdf8" : owner === 1 ? "#f87171" : owner === 2 ? "#a855f7" : "#9ca3af";
          (pad.mesh.material as THREE.MeshBasicMaterial).color.set(col);
        }
        if (owner === 0) mine++;
        if (owner === 1) theirs++;
      }
      if (this.zoneT >= 1) {
        const step = Math.floor(this.zoneT);
        this.zoneT -= step;
        this.scoreMine += mine * step;
        this.scoreTheirs += theirs * step;
        if (this.scoreMine >= 60 || this.scoreTheirs >= 60) this.finish();
      }
    } else if (this.mode === "bounty") {
      if (!this.bounty || !this.bounty.alive) this.pickBounty();
    } else if (this.mode === "bomb") {
      if (!this.bombPlanted) {
        const inside = p.alive && Math.hypot(p.pos.x - this.site.x, p.pos.z - this.site.z) < this.site.r;
        this.plantT = clamp(this.plantT + (inside ? dt : -dt * 1.6), 0, 3);
        if (inside && this.plantT > 0 && this.time - (this.bombBeepAt || 0) > 0.5) {
          this.bombBeepAt = this.time;
          sfx.bombPlant();
        }
        this.updateWorkRing();
        if (this.plantT >= 3) {
          this.bombPlanted = true;
          this.bombFuse = 45;
          this.defuseT = 0;
          this.cb.onPopup("BOMB PLANTED!", "streak");
          this.cb.onCountdown("GET BACK!");
          sfx.bombPlant();
          this.shake = 0.25;
        }
      } else {
        this.bombFuse = Math.max(0, this.bombFuse - dt);
        this.updateWorkRing();
        // the fuse speeds up: 1 s → 0.5 s → 0.22 s between beeps
        const urgency = this.bombFuse < 10 ? 2 : this.bombFuse < 25 ? 1 : 0;
        if (this.time - (this.bombBeepAt || 0) > [1, 0.5, 0.22][urgency]) {
          this.bombBeepAt = this.time;
          sfx.bombBeep(urgency);
        }
        const near = this.bots.filter((f) => f.alive && f.team === 1 && Math.hypot(f.pos.x - this.site.x, f.pos.z - this.site.z) < 3.4).length;
        if (near > 0) {
          this.defuseT += dt;
          if (this.defuseT >= 2.6) {
            this.cb.onPopup("BOMB DEFUSED", "warn");
            this.bombFuse = 1;
            this.finish();
            return;
          }
        } else this.defuseT = Math.max(0, this.defuseT - dt);
        if (this.bombFuse <= 0) {
          this.objDone = true;
          sfx.boom();
          this.shake = 1;
          this.fx.burst(this.site.x, p.pos.y + 1.2, this.site.z, ["#fde68a", "#fb923c", "#ef4444", "#ffffff"], 40, 14, 0.4, 1.4, 0, 0.6, 0, 1);
          this.cb.onPopup("TARGET DOWN!", "streak");
          this.finish();
          return;
        }
      }
    } else if (this.mode === "rescue") {
      const d = Math.hypot(p.pos.x - this.rescueSpot.x, p.pos.z - this.rescueSpot.z);
      if (p.alive && d < 2.6 && this.after.rescuing) {
        this.rescueT += dt;
        if (this.rescueT >= 1.8) {
          this.rescued += 1;this.after.release();
          sfx.coin();
          this.cb.onPopup(`${this.rescued}/3 RESCUED`, "coin");
          if (this.rescued >= 3) {
            this.objDone = true;
            this.finish();
            return;
          }
          this.placeRescue();
        }
      } else this.rescueT = Math.max(0, this.rescueT - dt * 2);
    } else if (this.mode === "speed") {
      if (!p.alive) return;
      this.cpT += dt;
      const cp = this.cpPts[this.cpIdx];
      if (cp && Math.hypot(p.pos.x - cp.x, p.pos.z - cp.z) < 3.2) {
        this.cpIdx += 1;
        sfx.coin();
        if (this.cpIdx >= this.cpTotal) {
          this.objDone = true;
          this.cb.onPopup(`COURSE CLEARED ${this.cpT.toFixed(1)}s`, "streak");
          this.finish();
          return;
        }
        this.cb.onPopup(`CHECKPOINT ${this.cpIdx}/${this.cpTotal}`, "coin");
        this.showCheckpoint();
      }
    } else if (this.mode === "build") {
      if (this.coreMesh) {
        const k = Math.max(0.15, this.coreHp / 100);
        (this.coreMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.35 + k * 1.5;
        this.coreMesh.position.y = 0.9 + Math.sin(this.time * 2) * 0.05;
      }
      if (this.coreBeam) this.coreBeam.visible = (this.time * 1.6) % 1 < 0.72;
      let dps = 0;
      for (const f of this.bots) {
        if (f.alive && Math.hypot(f.pos.x - this.core.x, f.pos.z - this.core.z) < 3.2) dps += 9;
      }
      if (dps > 0 && this.coreHp > 0) {
        this.coreHp = Math.max(0, this.coreHp - dps * dt);
        if (this.coreHp <= 0) {
          this.cb.onPopup("REACTOR DESTROYED", "warn");
          this.finish();
          return;
        }
      }
      const atCore = Math.hypot(p.pos.x - this.core.x, p.pos.z - this.core.z) < 4.6;
      if (p.alive && atCore && this.materials >= 3 && this.coreHp < 100) {
        this.repairT += dt;
        if (this.repairT >= 1.4) {
          this.repairT = 0;
          this.materials -= 3;
          this.coreHp = Math.min(100, this.coreHp + 26);
          sfx.buy();
          this.cb.onPopup("+REPAIR", "coin");
        }
      } else this.repairT = 0;
    } else if (this.mode === "deliver") {
      if (!this.carrying) {
        if (p.alive && Math.hypot(p.pos.x - this.packPos.x, p.pos.z - this.packPos.z) < 2.4) {
          this.carrying = true;
          if (this.packMesh) this.packMesh.visible = false;
          if (this.packBeam) this.packBeam.visible = false;
          this.cb.onPopup("PACKAGE PICKED UP", "coin");
          sfx.coin();
        }
      } else {
        this.packPos.set(p.pos.x, 0.55, p.pos.z);
        if (!p.alive) {
          // drop it where you fell
          this.carrying = false;
          if (this.packMesh) {
            this.packMesh.position.set(p.pos.x, 0.55, p.pos.z);
            this.packMesh.visible = true;
          }
          if (this.packBeam) {
            this.packBeam.position.set(p.pos.x, 6, p.pos.z);
            this.packBeam.visible = true;
          }
        } else if (Math.hypot(p.pos.x - this.home.x, p.pos.z - this.home.z) < this.home.r) {
          this.carrying = false;
          this.delivered += 1;
          sfx.win();
          this.cb.onPopup(`DELIVERED ${this.delivered}/3`, "streak");
          if (this.delivered >= 3) {
            this.objDone = true;
            this.finish();
            return;
          }
          const mid = this.snap(0, 0);
          this.packPos.set(mid.x, 0.55, mid.z);
          if (this.packMesh) {
            this.packMesh.position.copy(this.packPos);
            this.packMesh.visible = true;
          }
          if (this.packBeam) {
            this.packBeam.position.set(mid.x, 6, mid.z);
            this.packBeam.visible = true;
          }
        }
      }
    } else if (this.mode === "story") {
      this.storyT += dt;
      if (this.storyStep === 0) {
        if (this.storyKills >= 6) {
          this.storyStep = 1;
          this.storyT = 0;
          const c = this.farPoint(20);
          this.storyGoal = { x: c.x, z: c.z };this.field.extract(c.x,c.z);
          this.ring(c.x, c.z, 4, "#60a5fa");
          this.beacon(c.x, c.z, 1.2, 14, "#60a5fa");
          this.cb.onPopup(getSave().lang==="fa"?"مأموریت دوم • به ستون آبی برس":"MISSION 2: EXTRACTION POINT", "streak");
        }
      } else if (this.storyStep === 1) {
        if (p.alive && Math.hypot(p.pos.x - this.storyGoal.x, p.pos.z - this.storyGoal.z) < 4) {
          this.storyStep = 2;
          this.storyT = 0;
          this.cb.onPopup(getSave().lang==="fa"?"مأموریت سوم • تا رسیدن بالگرد مقاومت کن":"MISSION 3: HOLD OUT 40s", "streak");
        }
      } else if (this.storyStep === 2) {
        this.field.arrive(this.storyT,dt);
        if (this.storyT >= 40) {
          this.objDone = true;
          this.cb.onPopup(getSave().lang==="fa"?"عملیات نجات کامل شد":"EXTRACTION COMPLETE", "streak");
          this.finish();
          return;
        }
      }
    }
  }

  private clampBounds(f: Fighter) {
    const b = this.world.bounds;
    f.pos.x = clamp(f.pos.x, b.x0, b.x1);
    f.pos.z = clamp(f.pos.z, b.z0, b.z1);
  }

  /** gentle friction when the crosshair is near a visible enemy (mobile aim help) */
  private updateAssist(dt: number) {
    this.assistT -= dt;
    if (this.assistT > 0) return;
    this.assistT = 0.08;
    const p = this.player;
    if (!p.alive) {
      this.assistFactor = 1;
      return;
    }
    const cp = Math.cos(p.pitch);
    const fx = -Math.sin(p.yaw) * cp, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * cp;
    const ex = p.pos.x, ey = p.pos.y + EYE, ez = p.pos.z;
    let best = 1;
    for (const o of this.fighters) {
      if (o === p || !o.alive||this.field.ally(o,p)||o.down) continue;
      const dx = o.pos.x - ex, dy = o.pos.y + 1.0 - ey, dz = o.pos.z - ez;
      const d = Math.hypot(dx, dy, dz);
      if (d > 90 || d < 1) continue;
      const dot = (dx * fx + dy * fy + dz * fz) / d;
      if (dot < 0.9) continue;
      const ang = Math.acos(clamp(dot, -1, 1));
      const rad = Math.max(0.022, Math.atan(0.7 / d) * 1.5);
      if (ang < rad && this.world.hasLOS(ex, ey, ez, o.pos.x, o.pos.y + 1.0, o.pos.z)) best = Math.min(best, 0.4 + 0.6 * (ang / rad));
    }
    this.assistFactor = best;
  }

  /* ---------------------------------------------------------------- */
  /* shooting                                                         */
  /* ---------------------------------------------------------------- */
  private hitscan(shooter: Fighter, ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT = 250) {
    const wall = this.world.raycast(ox, oy, oz, dx, dy, dz, maxT);
    const wallT = wall ? wall.t : maxT;
    let bestT = wallT;
    let target: Fighter | null = null;
    let head = false;
    const box = { minX: 0, minY: 0, minZ: 0, maxX: 0, maxY: 0, maxZ: 0 };
    for (const f of this.fighters) {
      if (f === shooter || !f.alive||f.landing||!!f.down||this.after.duel&&f!==this.player&&f!==this.after.duel||this.field.ally(f,shooter)||this.mode==="prop"&&!f.isPlayer&&!shooter.isPlayer) continue;
      const x = f.pos.x, y = f.pos.y, z = f.pos.z;
      // head
      box.minX = x - 0.3; box.maxX = x + 0.3; box.minZ = z - 0.3; box.maxZ = z + 0.3;
      box.minY = y + (f.boss?2.29:1.42); box.maxY = y + (f.boss?3.16:1.95);
      const th = rayAABB(ox, oy, oz, dx, dy, dz, box, bestT);
      if (th >= 0 && th < bestT) {
        bestT = th;
        target = f;
        head = true;
      }
      // body
      box.minX = x - 0.36; box.maxX = x + 0.36; box.minZ = z - 0.36; box.maxZ = z + 0.36;
      box.minY = y; box.maxY = y + (f.boss?2.33:1.45);
      const tb = rayAABB(ox, oy, oz, dx, dy, dz, box, bestT);
      if (tb >= 0 && tb < bestT) {
        bestT = tb;
        target = f;
        head = false;
      }
    }
    if(wall&&!target&&this.crowd)this.after.impact(ox+dx*bestT,oy+dy*bestT,oz+dz*bestT);
    return {
      t: bestT,
      target,
      head,
      wall: target ? null : wall,
    };
  }

  private shootPlayer(scoped: boolean) {
    const p = this.player;
    if (!this.canAct) return;
    const w = this.weapon;
    if (this.reloadT > 0) return;
    this.field.inspect=0;this.field.exposed=this.field.time+2.1;
    if(isMelee(w.id)){
     this.field.slash=.36;this.fire.cd=w.cooldown*(1-.05*(this.weaponLevel-1));this.shake=.15;sfx.click();
     let target:Fighter|null=null,d=REACH[w.id];
     for(const o of this.fighters){
      if(!o.alive||o===p||this.after.duel&&o!==this.after.duel||this.field.ally(p,o)||o.landing||o.down)continue;
      const dx=o.pos.x-p.pos.x,dz=o.pos.z-p.pos.z,r=p.pos.distanceTo(o.pos);
      if(r>=d||(-dx*Math.sin(p.yaw)-dz*Math.cos(p.yaw))<.53*r||!this.world.hasLOS(p.pos.x,p.pos.y+1,p.pos.z,o.pos.x,o.pos.y+1,o.pos.z))continue;
      d=r;target=o;
     }
     if(target){this.impactBody(target,target.pos.x,target.pos.y+1,target.pos.z);this.damage(target,p,Math.round((w.damage||108)*(1+.08*(this.weaponLevel-1))),false);}
     return;
    }
    const clip = this.ensureAmmo(w.id);
    if (clip.mag <= 0) {
      sfx.click();
      this.reload();
      return;
    }
    clip.mag -= 1;this.field.shots++;this.shake=Math.max(this.shake,.12+.08*w.recoil);
    // a shotgun fires a cone of pellets, a pistol or a sniper fires one bullet
    const pellets = Math.max(1, w.pellets ?? 1);
    // upgrades: +8 % damage and -5 % cycle time per tier
    const lv = this.weaponLevel;
    const power = 1 + 0.08 * (lv - 1);
    this.fire.cd = w.cooldown * (1 - 0.05 * (lv - 1));
    const bodyDmg = Math.round((w.damage ?? SHOT_DAMAGE) * power);
    const headDmg = Math.round((w.headDamage ?? ((w.damage ?? SHOT_DAMAGE) >= SHOT_DAMAGE ? HEAD_DAMAGE : (w.damage ?? 100) * 2)) * power);
    // upgraded rifles light up: the tracer takes the weapon accent colour
    const tracer = lv >= 3||w.rarity==="Mythic"||w.rarity==="Legendary" ? w.accent : "#fff1b8";
    // a multi-pellet gun always sprays, a rifle is pinpoint while scoped
    let cone = pellets > 1 ? (w.spread ?? 0.06) : scoped ? 0 : (w.spread ?? 0.022);
    // lying down (or a "steady" character) tightens the cone
    if(getSave().storm.barrel)cone*=.78;
    if (this.prone) cone *= 0.55;
    if (this.cfg.skin.ability === "steady") cone *= 0.8;
    const cp = Math.cos(p.pitch), sp = Math.sin(p.pitch);
    const bx = -Math.sin(p.yaw) * cp, by = sp, bz = -Math.cos(p.yaw) * cp;
    const ox = this.camera.position.x, oy = this.camera.position.y, oz = this.camera.position.z;
    // muzzle position for tracer
    this.camera.updateMatrixWorld(true);
    const mv = this.tmpV;
    this.vm.group.visible = true;
    this.vm.muzzle.getWorldPosition(mv);
    this.vm.flash.visible = true;
    this.vmFlashT = 0.06;
    this.vmRecoil = 1;
    this.recoilPitch += (scoped ? 0.03 : 0.05) * w.recoil * (getSave().storm.grip?.76:1)*getScope(this.attach.scope).steady;
    sfx.shot(0, 0, true);
    const timbre=MARKSMEN.indexOf(w.id);
    if(timbre>=0){sfx.tone(88+timbre*9,33+timbre,.29+timbre*.013,timbre%2?"triangle":"sine",.47);sfx.tone(1200+timbre*73,360+timbre*7,.045,"square",.052,w.cooldown*.58)}
    if (clip.mag === 0 && clip.reserve > 0) this.reload();

    for (let i = 0; i < pellets; i++) {
      let dx = bx, dy = by, dz = bz;
      if (cone > 0) {
        dx += (Math.random() * 2 - 1) * cone;
        dy += (Math.random() * 2 - 1) * cone;
        dz += (Math.random() * 2 - 1) * cone;
        const l = Math.hypot(dx, dy, dz) || 1;
        dx /= l; dy /= l; dz /= l;
      }
      const res = this.hitscan(p, ox, oy, oz, dx, dy, dz);
      if(this.mode==="range"&&!i)this.field.target(ox,oy,oz,dx,dy,dz,res.t);
      const ex = ox + dx * res.t, ey = oy + dy * res.t, ez = oz + dz * res.t;
      if (pellets === 1) {
        if (this.scopeT > 0.35) this.fx.tracer(ox + dx * 1.2, oy + dy * 1.2 - 0.12, oz + dz * 1.2, ex, ey, ez, tracer, 0.05, 0.16);
        else this.fx.tracer(mv.x, mv.y, mv.z, ex, ey, ez, tracer, lv >= 3 ? 0.045 : 0.035, 0.14);
      } else if (i === 0) {
        this.fx.tracer(mv.x, mv.y, mv.z, ex, ey, ez, tracer, 0.03, 0.1);
      } else if (i < 4) {
        this.fx.tracer(mv.x, mv.y, mv.z, ex, ey, ez, tracer, 0.022, 0.09);
      }
      if (res.target) {
        if (i < 2) this.impactBody(res.target, ex, ey, ez);
        const dmg = res.head ? headDmg : bodyDmg;
        this.damage(res.target, p, dmg, res.head);
      } else if (res.wall && i < 2) {
        this.impactWall(ex, ey, ez, res.wall.nx, res.wall.ny, res.wall.nz);
      }
    }
  }

  private impactWall(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    this.fx.burst(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03, ["#d8dde6", "#9aa3b2", "#ffe9a0"], 8, 4.5, 0.09, 0.55, nx, ny, nz, 0.6);
  }
  private impactBody(f: Fighter, x: number, y: number, z: number) {
    const s = f.skin;
    this.fx.burst(x, y, z, [s.shirt, s.skin, shade(s.shirt, -0.2), "#ff4a4a"], 7, 4, 0.1, 0.6, 0, 0.5, 0, 1);
  }

  damage(victim: Fighter, attacker: Fighter, dmg: number, head: boolean, pierce = false) {
    if (!victim.alive || victim.down || this.field.ally(victim,attacker)|| this.phase === "ended") return;
    // nobody shoots you out of the sky: the drop is a free ride
    if (this.after.duel&&victim!==this.after.duel&&victim!==this.player)return;
    if (victim.landing||(victim.isPlayer && this.dropBusy)) return;
    if (this.time < victim.protectUntil) return;
    // team deathmatch: no friendly fire (your own grenade still hurts you)
    if (isTeamMode(this.mode) && victim !== attacker && victim.team >= 0 && victim.team === attacker.team) return;
    // armor eats body damage; a headshot or a grenade goes straight through
    if(this.crowd&&attacker!==victim&&!attacker.isPlayer)dmg=Math.ceil(dmg*.78);
    if(victim.isPlayer&&this.field.ride&&victim!==attacker){
      const k=this.field.ride.kind;
      if(k==="tank"||k==="armored")dmg=Math.max(1,Math.round(dmg*(k==="tank"?.24:.51)));
    }
    const soak = soakArmor(victim.armor, dmg, head, pierce);
    victim.armor = soak.armor;
    dmg = soak.dmg;
    if (soak.hit) {
      if(!this.crowd||victim.pos.distanceToSquared(this.player.pos)<2304)this.fx.burst(victim.pos.x, victim.pos.y + 1.05, victim.pos.z, ["#7dd3fc", "#bae6fd", "#ffffff"], 10, 3.4, 0.09, 0.45, 0, 0.4, 0, 1);
      if (victim.isPlayer) sfx.clank();
    }
    if (dmg <= 0) {
      if (attacker !== victim && attacker.isPlayer) {
        sfx.hitMarker(false);
        this.cb.onHitMarker(false, false);
      }
      return;
    }
    victim.health -= dmg;
    if(victim.health<=0&&this.field.knock(victim,attacker))return;
    victim.lastHurt = this.time;
    if (victim.isPlayer) {
      sfx.hurt();
      this.hurtT = Math.min(1, this.hurtT + Math.min(0.75, dmg / 55));
      const dx = attacker.pos.x - victim.pos.x, dz = attacker.pos.z - victim.pos.z;
      const rel = wrap(Math.atan2(-dx, -dz) - victim.yaw);
      this.cb.onDamage(Number.isFinite(rel) ? -rel : 0);
    }
    if (attacker.isPlayer && attacker !== victim) {
      sfx.hitMarker(head);
      this.cb.onHitMarker(head, victim.health <= 0);
    }
    if (attacker.isPlayer && victim.remote && this.netSend) {
      const id = victim.id.startsWith("net:") ? victim.id.slice(4) : "";
      if (id) this.netSend({ t: "hit", f: this.netSelf, to: id, dmg: Math.round(dmg), head: head ? 1 : 0 });
    }
    if (victim.health <= 0) this.kill(victim, attacker, head);
    else if (victim.ai && !victim.isPlayer&&attacker!==victim) {
      victim.ai.target = attacker;
      victim.ai.react = Math.min(victim.ai.react, 0.3);
    }
  }

  kill(victim: Fighter, killer: Fighter, head: boolean) {
    if(!victim.alive||this.phase==="ended")return;
    if (killer?.isPlayer) this.flashT = Math.min(1, this.flashT + (head ? 0.5 : 0.32));
    if(this.after.secondChance(victim,killer))return;
    if(this.crowd)victim.place=this.fighters.filter(f=>f.alive).length;
    if(victim.car){victim.car.driver=null;victim.car=null;}
    if(victim.isPlayer){this.field.record(killer);if(this.field.ride)this.field.mount();}
    victim.alive = false;
    victim.health = 0;
    victim.deaths++;
    const lostStreak = victim.streak;
    victim.streak = 0;
    victim.respawnAt = this.time + 3 + Math.random() * 1.5;
    if(killer!==victim){killer.kills++;killer.streak++;}
    if(killer.isPlayer&&victim!==killer&&this.mode==="oneshot")this.ensureAmmo(this.cfg.weapon||"awm").mag=1;
    if(killer.ai&&this.mode==="oneshot"){killer.spent=false;killer.char?.equip("awm")}
    if (killer.isPlayer&&victim!==killer) this.giveAmmo(2);
    if (head) killer.headshots++;
    const s = victim.skin;
    if(!this.crowd||victim.pos.distanceToSquared(this.player.pos)<2304)this.fx.burst(victim.pos.x, victim.pos.y + 1.0, victim.pos.z, [s.skin, s.shirt, s.pants, s.hair, s.accent], 30, 7, 0.16, 1.4, 0, 1, 0, 1.2);
    // fully upgraded rifle: a coloured shockwave on every kill
    if ((this.weaponLevel >= 5||this.weapon.rarity==="Mythic"||this.weapon.rarity==="Legendary") && killer.isPlayer) {
      const col = this.weapon.accent;
      if(!this.crowd||victim.pos.distanceToSquared(this.player.pos)<2304)this.fx.burst(victim.pos.x, victim.pos.y + 1.0, victim.pos.z, [col, "#ffffff", col], 26, 11, 0.2, 1.1, 0, 1, 0, 0.8);
      this.fx.burst(victim.pos.x, victim.pos.y + 0.2, victim.pos.z, [col, col, "#ffe27a"], 18, 6, 0.12, 1.6, 0, 1, 0, 0.6);
    }
    if(!this.crowd||killer.isPlayer||victim.isPlayer||killer.pos.distanceToSquared(this.player.pos)<3600)this.cb.onFeed({
      id: this.feedId++, killer: killer.name, victim: victim.name, killerSkin: killer.skin.id, victimSkin: victim.skin.id,
      head, mine: killer.isPlayer, died: victim.isPlayer,
    });
    if(this.mode==="gungame"&&victim!==killer&&killer.kills<LADDER.length){
     if(killer.isPlayer){this.setWeapon(LADDER[killer.kills]);this.cb.onPopup(this.weapon.name+"   "+(killer.kills+1)+"/10","coin");}
     else killer.char?.equip(LADDER[killer.kills]);
    }
    // bounty hunt: taking down the marked target pays out and marks a new one
    if (this.mode === "bounty" && victim === this.bounty && killer.isPlayer) {
      this.bountyKills++;
      const reward = 120;
      this.earned += reward;
      addCoins(reward);
      this.cb.onPopup(`BOUNTY +$${reward}`, "coin");
      this.bounty = null;
      this.pickBounty();
    }
    // horde modes: clearing the board starts the next wave
    if (isHorde(this.mode) && !victim.isPlayer && this.bots.every((f) => !f.alive)) {
      if(this.mode==="survival"&&this.wave>=5||this.mode==="cityz"&&this.wave>=7){this.objDone=true;this.finish();return;}
      this.wave++;
      this.player.health = Math.min(100, this.player.health + 25);
      this.materials += 3;
      this.cb.onPopup(`WAVE ${this.wave}`, "info");
      if (this.mode === "build" && this.wave > 4) {
        this.objDone = true;
        this.cb.onPopup("ALL WAVES CLEARED", "streak");
        this.finish();
        return;
      }
      for (const f of this.bots) {
        f.protectUntil = 0;
        this.spawn(f);
      }
    }
    // every horde kill drops salvage for the reactor
    if (this.mode === "build" && killer.isPlayer && !victim.isPlayer) this.materials += 2;
    // story mode counts your own eliminations toward mission one
    if (this.mode === "story" && killer.isPlayer && !victim.isPlayer && this.storyStep === 0) {
      this.storyKills += 1;
      if (this.storyKills === 6) this.cb.onPopup(getSave().lang==="fa"?"پاکسازی کامل شد":"MISSION 1 COMPLETE", "streak");
    }
    if (killer.isPlayer&&victim!==killer) {
      this.bestStreak = Math.max(this.bestStreak, killer.streak);
      const coins = 5 + (head ? 4 : 0) + Math.min(killer.streak - 1, 6);
      this.earned += coins;
      this.xpEarned += 10;
      addCoins(coins);
      addXp(10);
      addStats({ kills: 1, bestStreak: killer.streak, headshots: head ? 1 : 0 });
      sfx.kill();
      sfx.coin();
      this.cb.onPopup(`+$${coins}`, "coin");
      if (head) this.cb.onPopup("HEADSHOT!", "head");
      if (killer.streak >= 3) this.cb.onPopup(`${killer.streak} KILL STREAK!`, "streak");
    }
    this.after.death(victim,killer,head);
    if(this.mode==="gungame"&&killer.kills>=LADDER.length)this.finish();
    if (victim.isPlayer) {
      if (this.netSend && killer.remote) {
        const kid = killer.id.startsWith("net:") ? killer.id.slice(4) : "";
        if (kid) this.netSend({ t: "kill", f: this.netSelf, victim: this.netSelf, killer: kid, head: head ? 1 : 0 });
      }
      this.killer = killer;
      addStats({ deaths: 1 });
      // battle royale / zombie: one life, so death ends the run. In royale the
      // survivors get watched for a moment first instead of a hard cut.
      if (isLastStand(this.mode)&&!this.after.sites.some(v=>v.owner===victim)) {
        if (isRoyale(this.mode) && this.fighters.filter((f) => f.alive && !f.isPlayer).length > 1) this.beginSpectate();
        else this.finish();
      }
      this.fire.held = false;
      this.fire.zoomed = false;
      this.fire.pending = false;
      this.aimHeld = false;
      sfx.die();
      this.danceT = -1;
      this.cb.onDeath({
        killer: killer.name, killerSkin: killer.skin.id, head,
        kills: victim.kills, deaths: victim.deaths, lostStreak, earned: this.earned,
      });
    }
  }

  /* ---------------------------------------------------------------- */
  /* live equipment updates                                     */
  /* ---------------------------------------------------------------- */
  /** swap the rifle mid-match: stats, reticle and the first-person model all change */
  setWeapon(id: string) {
    if(this.after?.locked||((this.mode==="melee"||this.mode==="infection"&&this.player.team===1)&&!isMelee(id)))return;
    if(this.mode==="oneshot"&&![this.cfg.weapon,getSave().secondary].includes(id))return;
    const def = getWeapon(id);
    if (!def || def.id === this.weapon.id) return;
    if(this.mode==="gungame"&&id!==LADDER[this.player.kills])return;
    this.field.draw=.4;this.field.inspect=0;this.field.slash=0;this.reloadT=0;
    this.weapon = def;
    const loadout=getSave();
    this.fire.pending=false;this.fire.held=false;
    this.weaponLevel=loadout.weaponLevels[def.id]||1;
    this.attach=attachmentsOf(loadout.attachments,def.id);
    if(this.player.char)applyFinish(this.player.char.equip(def.id),loadout.finishes[def.id]);
    this.scopeT = 0;
    this.fire.zoomed = false;
    this.fire.cd = 0.35;
    this.recoilPitch = 0;
    // rebuild the viewmodel in the player's own colours
    try {
      this.camera.remove(this.vm.group);
      this.vm.group.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry?.dispose();
          const mm = m.material as THREE.Material | THREE.Material[];
          if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
          else mm?.dispose();
        }
      });
    } catch {
      /* a partially built model still swaps */
    }
    this.vm = createViewmodel(this.cfg!.skin, def.id);
    applyFinish(this.vm.gun,loadout.finishes[def.id]);evolveRifle(this.vm.gun,def.id,this.weaponLevel);
    if(this.player.char)evolveRifle(this.player.char.gunPivot,def.id,this.weaponLevel);
    this.dressViewmodel();
    this.camera.add(this.vm.group);
    this.vmFlashT = 0;
    this.reloadT = 0;
    this.ensureAmmo(def.id);
    sfx.click();
  }

  /* ---------------------------------------------------------------- */
  /* ammunition                                                       */
  /* ---------------------------------------------------------------- */
  private ensureAmmo(id: string) {
    let a = this.ammo.get(id);
    if (!a) {
      const spec = ammoSpec(getWeapon(id));
      a = this.mode==="oneshot"?{mag:1,reserve:0}:{ mag: spec.mag, reserve: spec.reserve };
      this.ammo.set(id, a);
    }
    return a;
  }
  private resetAmmo() {
    this.ammo.clear();
    this.ensureAmmo(this.weapon.id);
    this.reloadT = 0;
  }
  /** rounds for the HUD */
  get rounds() {
    const spec = ammoSpec(this.weapon);
    const a = this.ensureAmmo(this.weapon.id);
    return { mag: a.mag, size:this.mode==="oneshot"?1:spec.mag, reserve: a.reserve };
  }
  /** seat a fresh magazine — called by the HUD button and automatically on empty */
  reload() {
    if(isMelee(this.weapon.id)||this.player.down||this.after.locked||this.mode==="oneshot")return;
    if (this.paused || this.phase !== "playing" || !this.player.alive) return;
    if (this.reloadT > 0) return;
    const spec = ammoSpec(this.weapon);
    const a = this.ensureAmmo(this.weapon.id);
    if (a.mag >= spec.mag || a.reserve <= 0) return;
    this.reloadTotal = spec.reload;
    this.reloadT = spec.reload;
    const n=MARKSMEN.indexOf(this.weapon.id);if(n>=0)sfx.tone(340+n*42,120,.094,"square",.044);
    this.fire.held = false;
    this.fire.zoomed = false;
    this.cb.onPopup(`${this.weapon.name} · RELOAD`, "info");
    sfx.reload("out");
  }
  private finishReload() {
    const spec = ammoSpec(this.weapon);
    const a = this.ensureAmmo(this.weapon.id);
    const need = Math.max(0, spec.mag - a.mag);
    const take = Math.min(need, a.reserve);
    a.mag += take;
    a.reserve -= take;
    sfx.click();
  }
  /** pick up loose rounds (battle royale loot, kill rewards) */
  giveAmmo(rounds: number, weaponId = this.weapon.id) {
    if(this.mode==="oneshot")return;
    const a = this.ensureAmmo(weaponId);
    a.reserve = Math.min(999, a.reserve + rounds);
  }

  /* ---------------------------------------------------------------- */
  /* attachments + camera                                             */
  /* ---------------------------------------------------------------- */
  /** bolt the chosen scope, charm and sticker onto the first-person rifle */
  private dressViewmodel() {
    if(isMelee(this.weapon.id))return;
    const vm = this.vm;
    const old = vm.gun.getObjectByName("attach-kit");
    if (old) {
      vm.gun.remove(old);
      old.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry?.dispose();
          const mm = m.material as THREE.Material | THREE.Material[] | undefined;
          if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
          else mm?.dispose();
        }
      });
    }
    const charm = getCharm(this.attach.charm);
    const sticker = getSticker(this.attach.sticker);
    const kit = new THREE.Group();
    kit.name = "attach-kit";
    const metal = (c: string) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.8, roughness: 0.32 });
    const glass = (c: string) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.1, roughness: 0.05, emissive: c, emissiveIntensity: 0.9 });

    // The reticle and zoom are optical effects. Keep the receiver unobstructed.
    // charm: a small pendant on a short cord under the handguard
    if (charm.id !== "none") {
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.1, 6), metal("#1c2129"));
      cord.position.set(0.075, -0.075, -0.16);
      kit.add(cord);
      const body =
        charm.id === "gem"
          ? new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), metal(charm.color))
          : charm.id === "medal"
            ? new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.012, 14), metal(charm.color))
            : charm.id === "dogtag"
              ? new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.008), metal(charm.color))
              : new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.075, 4), metal(charm.color));
      if (charm.id === "medal") body.rotation.x = Math.PI / 2;
      body.position.set(0.075, -0.145, -0.16);
      kit.add(body);
      const shard = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), glass(charm.color));
      shard.position.set(0.075, -0.13, -0.185);
      kit.add(shard);
    }

    // sticker: a decal plate on the side of the receiver
    if (sticker.id !== "none") {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.075), new THREE.MeshStandardMaterial({ color: sticker.color, metalness: 0.2, roughness: 0.6, emissive: sticker.color2, emissiveIntensity: 0.35 }));
      decal.position.set(0.056, 0.03, 0.02);
      decal.rotation.y = Math.PI / 2;
      kit.add(decal);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.058, 16), glass(sticker.color2));
      ring.position.set(0.057, 0.03, 0.02);
      ring.rotation.y = Math.PI / 2;
      kit.add(ring);
    }

    kit.traverse((o) => {
      o.castShadow = false;
      o.frustumCulled = false;
    });
    vm.gun.add(kit);
  }
  setAttachments(set: AttachmentSet) {
    this.attach = { ...DEFAULT_ATTACH, ...set };
    this.dressViewmodel();
  }
  setThirdPerson(on: boolean) {
    this.thirdPerson = on;
    if (on) {
      this.prone = false;
      this.danceT = -1;
    }
  }
  toggleThirdPerson() {
    this.setThirdPerson(!this.thirdPerson);
    this.cb.onPopup(this.thirdPerson ? "THIRD PERSON" : "FIRST PERSON", "info");
    sfx.click();
  }
  /** a scoped shot uses the optic that is actually mounted */
  private get scopeFovNow() {
    return this.weapon.scopeFov * getScope(this.attach.scope).zoom;
  }

  /* ---------------------------------------------------------------- */
  /* battle royale drop                                               */
  /* ---------------------------------------------------------------- */
  get dropBusy() {
    return isRoyale(this.mode) && this.drop !== "ground";
  }
  /** leave the plane — the HUD button, or the automatic door at the end of the run */
  jumpFromPlane() {
    if(this.paused||this.phase!=="playing")return;
    if(this.drop==="fall"){this.deployChute();return}
    if(this.drop!=="plane")return;
    this.drop = "fall";
    for(const [i,f] of this.field.squad.entries())if(f.landing){
     const to=this.field.pin||this.plane;
     const q=this.snap(to.x+(i+1)*3,to.z-4);Object.assign(f.landing,q,{delay:this.flightTime});
    }
    this.player.onGround=false;
    this.dropT = 0;
    const l = Math.hypot(this.planeVel.x, this.planeVel.z) || 1;
    this.player.pos.set(this.plane.x - (this.planeVel.x / l) * 10.2, this.plane.y + 1.15, this.plane.z - (this.planeVel.z / l) * 10.2);
    this.player.vel.set(this.planeVel.x * 0.5, -2, this.planeVel.z * 0.5);
    if (this.chuteObj) this.chuteObj.visible = false;

    sfx.jump();
  }
  /** scatter loot crates when the player touches down (battle royale only) */
  private spawnLoot() {
    if (this.loot.length > 0) return;
    const b = this.world.bounds;
    const kinds: { kind: string; color: string }[] = [
      { kind: "ammo", color: "#fbbf24" },
      { kind: "ammo", color: "#fbbf24" },
      { kind: "ammo", color: "#fbbf24" },
      { kind: "armor", color: "#38bdf8" },
      { kind: "armor", color: "#38bdf8" },
      { kind: "nade", color: "#4ade80" },
      { kind: "nade", color: "#4ade80" },
      { kind: "gun", color: "#a855f7" },
      { kind: "gun", color: "#a855f7" },
      { kind: "gun", color: "#a855f7" },
      { kind: "ammo", color: "#fbbf24" },
      { kind: "armor", color: "#38bdf8" },
    ];
    kinds.push(...kinds,...kinds,...kinds,...kinds,...kinds,...kinds,...kinds);
    for (let i = 0; i < kinds.length; i++) {
      let x = 0, z = 0, ok = false;
      for (let t = 0; t < 40 && !ok; t++) {
        x = b.x0 + 6 + Math.random() * (b.x1 - b.x0 - 12);
        z = b.z0 + 6 + Math.random() * (b.z1 - b.z0 - 12);
        const y = this.world.standY(x, z, 0.4, 60);
        ok = !Number.isNaN(y) && Math.hypot(x, z) < this.zoneR * 0.85;
        if (ok) {
          const g = new THREE.Group();
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(0.62, 0.42, 0.62),
            new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.6, roughness: 0.35 })
          );
          g.add(box);
          const lid = new THREE.Mesh(
            new THREE.BoxGeometry(0.66, 0.06, 0.66),
            new THREE.MeshStandardMaterial({ color: kinds[i].color, metalness: 0.5, roughness: 0.3, emissive: kinds[i].color, emissiveIntensity: 0.55 })
          );
          lid.position.y = 0.21;
          g.add(lid);
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.34, 0.34, 3.2, 12, 1, true),
            new THREE.MeshBasicMaterial({ color: kinds[i].color, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
          );
          beam.position.y = 1.7;
          g.add(beam);
          g.position.set(x, y + 0.3, z);
          g.traverse((o) => {
            o.frustumCulled = false;
          });
          this.scene.add(g);
          this.modeObjs.push(g);
          this.loot.push({ mesh: g, x, z, kind: kinds[i].kind, spin: Math.random() * 6 });
        }
      }
    }
  }
  private lootTick(dt: number) {
    if (!isRoyale(this.mode) || this.loot.length === 0) return;
    const p = this.player;
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const it = this.loot[i];
      it.mesh.visible=Math.hypot(p.pos.x-it.x,p.pos.z-it.z)<74;
      if(!it.mesh.visible) continue;
      it.spin += dt * 1.4;
      it.mesh.rotation.y = it.spin;
      it.mesh.position.y += Math.sin(it.spin * 2) * 0.0016;
      if (!p.alive || p.down || this.drop !== "ground") continue;
      if (Math.hypot(p.pos.x - it.x, p.pos.z - it.z) > 1.9) continue;
      if (Math.abs(p.pos.y - it.mesh.position.y) > 3) continue;
      if (it.kind === "ammo") {
        const spec = ammoSpec(this.weapon);
        this.giveAmmo(spec.mag * 2);
        this.cb.onPopup(`+${spec.mag * 2} ROUNDS`, "info");
      } else if (it.kind === "armor") {
        p.armor = Math.min(100, p.armor + 50);
        sfx.armor();
        this.cb.onPopup("+50 ARMOR", "info");
      } else if (it.kind === "nade") {
        this.nadeCount = Math.min(9, this.nadeCount + 2);
        this.cb.onPopup("+2 GRENADES", "info");
      } else {
        const pool = ["viper","ghost","titan","nova","rail","heavy",...MARKSMEN];
        const next = pool[Math.floor(Math.random() * pool.length)];
        const def = getWeapon(next);
        this.field.loot(next);
        this.giveAmmo(ammoSpec(def).reserve);
        this.cb.onPopup(`${def.name} · LOOTED`, "coin");
      }
      sfx.coin();
      this.scene.remove(it.mesh);
      this.loot.splice(i, 1);
    }
  }

  /** ring under the player: fills up while the bomb is being planted or cut */
  private updateWorkRing() {
    const p = this.player;
    const plant = !this.bombPlanted ? this.plantT / 3 : 0;
    const cut = this.bombPlanted ? this.defuseT / 2.6 : 0;
    const prog = Math.max(plant, cut);
    const active = p.alive && prog > 0.02 && this.phase === "playing";
    if (!this.workRing) {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.92, 40),
        new THREE.MeshBasicMaterial({ color: "#f59e0b", transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      m.rotation.x = -Math.PI / 2;
      this.workRing = m;
      this.scene.add(m);
      this.modeObjs.push(m);
    }
    const r = this.workRing;
    r.visible = active;
    if (!active) return;
    r.position.set(this.site.x, p.pos.y + 0.07, this.site.z);
    (r.material as THREE.MeshBasicMaterial).color.set(cut > 0 ? "#22c55e" : "#f59e0b");
    (r.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.55 * prog;
    r.scale.setScalar(1.5 - 0.55 * Math.min(1, prog));
    r.rotation.z = this.time * (cut > 0 ? -1.4 : 1.9);
  }

  /** the plane keeps flying on its route (it also survives the jump for a few seconds) */
  private advancePlane(dt: number) {
    if(this.phase==="playing")this.plane.addScaledVector(this.planeVel,dt);
    this.planeObj?.traverse(obj=>{if(obj.name==="rotor")obj.rotation.z+=dt*26;});
    const props = this.planeObj?.userData.props as { rotation: { z: number } }[] | undefined;
    if (props) for (const pr of props) pr.rotation.z += dt * 46;
    const tail = this.planeObj?.getObjectByName("tailLight");
    if (tail) (tail as THREE.Mesh).visible = Math.floor(this.time * 3) % 2 === 0;
    const b = this.world.bounds;
    if (this.plane.x < b.x0 - 60 || this.plane.x > b.x1 + 60 || this.plane.z < b.z0 - 60 || this.plane.z > b.z1 + 60) {
      // loop the route back over the island so it is always somewhere overhead
      this.plane.set((b.x0 + b.x1) / 2 - (b.x1 - b.x0) * 0.45, 150, (b.z0 + b.z1) / 2 - (b.z1 - b.z0) * 0.18);
      this.planeVel.set((b.x1 - b.x0) * 0.034, 0, (b.z1 - b.z0) * 0.012);
    }
    if (this.planeObj) {
      this.planeObj.position.copy(this.plane);
      // the model is built nose-first along -z, so face it down the flight path
      this.planeObj.rotation.y = Math.atan2(-this.planeVel.x, -this.planeVel.z);
      this.planeObj.rotation.z = Math.sin(this.time * 0.7) * 0.035;
    }
  }

  private deployChute(){
    this.drop="chute";
    if(this.chuteObj)this.chuteObj.visible=true;
    sfx.jump();
  }
  private dropTick(dt: number) {
    const p = this.player;
    this.dropT += dt;
    if (this.planeObj) this.planeObj.visible = this.drop === "plane" || (this.drop === "fall" && this.dropT < 6);
    if (this.drop === "plane") {
      this.advancePlane(dt);
      // stand on the spine of the fuselage, just behind the wing
      const l = Math.hypot(this.planeVel.x, this.planeVel.z) || 1;
      const fx = this.planeVel.x / l;
      const fz = this.planeVel.z / l;
      p.pos.set(this.plane.x - fx * 10.2, this.plane.y + 1.15, this.plane.z - fz * 10.2);
      p.vel.set(0, 0, 0);
      // look down the flight path on the first frames, after that the player looks around
      if (this.dropT < 0.12) p.yaw = Math.atan2(-fx, -fz);
      if (this.plane.x > 348||this.field.pin&&this.plane.x>=this.field.pin.x) this.jumpFromPlane();
      return;
    }
    if (this.planeObj && this.drop === "fall" && this.dropT < 6) this.advancePlane(dt);
    const gy = this.world.standY(p.pos.x, p.pos.z, 0.4, p.pos.y + 0.4);
    const ground = Number.isNaN(gy) ? 0 : gy;
    if (this.drop === "fall" && p.pos.y - ground < 42) {
      this.deployChute();
    }
    const sx = clamp(this.joy.x+this.keys.r-this.keys.l, -1, 1);
    const sy = clamp(this.joy.y+this.keys.f-this.keys.b, -1, 1);
    const cy = Math.cos(p.yaw), syaw = Math.sin(p.yaw);
    if (this.drop === "fall") {
      p.vel.x = -syaw * sy * 17 + cy * sx * 17;
      p.vel.z = -cy * sy * 17 - syaw * sx * 17;
      p.vel.y = Math.max(p.vel.y, -54);
    } else {
      p.vel.x = -syaw * sy * 9 + cy * sx * 9;
      p.vel.z = -cy * sy * 9 - syaw * sx * 9;
      p.vel.y = -6.2;
    }
    if(this.field.pin){
      if(Math.abs(sx)+Math.abs(sy)>.24)this.field.pin=null;
      else{
       const a=this.field.pin,t=Math.max(.22,(p.pos.y-ground)/6.3-(this.drop==="fall"?Math.max(0,(p.pos.y-ground-42)/7.4):0));
       p.vel.x=clamp((a.x-p.pos.x)/t,-54,54);p.vel.z=clamp((a.z-p.pos.z)/t,-54,54);
      }
    }
    if (this.chuteObj) {
      this.chuteObj.position.set(p.pos.x, p.pos.y + 4.24, p.pos.z);
      this.chuteObj.rotation.z=.13*sx+.034*Math.sin(this.time*2);
      this.chuteObj.rotation.y = p.yaw;
    }
    if (p.onGround && this.dropT > 0.2) {
      this.drop = "ground";
      if (this.chuteObj) this.chuteObj.visible = false;
      if (this.planeObj) this.planeObj.visible = false;
      this.player.protectUntil = this.time + 3.85; p.pitch=clamp(p.pitch,-.22,.22);
      this.cb.onPopup(getSave().lang==="fa"?"فرود موفق":"LANDED", "info");
      this.spawnLoot();this.field.landed();
    }
  }

  /** swap bot skill at any moment, even in the middle of a match */
  setDifficulty(d: Difficulty) {
    this.skill = SKILL[d] || SKILL.normal;
    this.cfg.difficulty = d;
  }

  respawn() {
    if (this.phase === "ended") return;
    if (isLastStand(this.mode)) return;
    const p = this.player;
    if (p.alive) return;
    this.spawn(p);
    p.protectUntil = this.time + 2.5;
    this.fire.cd = 0.3;
    this.releaseAll();
    this.deathT = 0;
    sfx.respawn();
    this.cb.onRespawn();
  }

  /* ---------------------------------------------------------------- */
  /* bots                                                             */
  /* ---------------------------------------------------------------- */
  private botNewGoal(f: Fighter) {
    const ai = f.ai;
    if (!ai) return;
    const pts = this.freePoints;
    // objective modes: hold ground / chase the bounty instead of wandering
    if (this.mode === "point" && this.zonePads.length) {
      const pad = this.zonePads[Math.floor(Math.random() * this.zonePads.length)];
      const a = Math.random() * Math.PI * 2, rr = Math.random() * (pad.r - 1.5);
      ai.goalX = pad.x + Math.cos(a) * rr;
      ai.goalZ = pad.z + Math.sin(a) * rr;
      ai.goalT = 8 + Math.random() * 4;
      return;
    }
    if (this.mode === "bomb" && f.team === 0 && this.bombPlanted) {
      ai.goalX = this.site.x + (Math.random() - 0.5) * 6;
      ai.goalZ = this.site.z + (Math.random() - 0.5) * 6;
      ai.goalT = 6 + Math.random() * 3;
      return;
    }
    if (this.mode === "bomb" && f.team === 1 && this.bombPlanted) {
      ai.goalX = this.site.x + (Math.random() - 0.5) * 3;
      ai.goalZ = this.site.z + (Math.random() - 0.5) * 3;
      ai.goalT = 6 + Math.random() * 3;
      return;
    }
    if (this.mode === "bomb" && f.team === 1 && !this.bombPlanted) {
      ai.goalX = this.site.x + (Math.random() - 0.5) * 8;
      ai.goalZ = this.site.z + (Math.random() - 0.5) * 8;
      ai.goalT = 8 + Math.random() * 4;
      return;
    }
    if (this.mode === "deliver" && f.team === 1 && !this.carrying) {
      ai.goalX = this.packPos.x + (Math.random() - 0.5) * 8;
      ai.goalZ = this.packPos.z + (Math.random() - 0.5) * 8;
      ai.goalT = 6 + Math.random() * 3;
      return;
    }
    if (this.mode === "deliver" && f.team === 0 && this.carrying) {
      // escort the carrier
      ai.goalX = this.player.pos.x + (Math.random() - 0.5) * 5;
      ai.goalZ = this.player.pos.z + (Math.random() - 0.5) * 5;
      ai.goalT = 4 + Math.random() * 2;
      return;
    }
    if (this.mode === "deliver" && f.team === 1 && this.carrying) {
      ai.goalX = this.player.pos.x + (Math.random() - 0.5) * 6;
      ai.goalZ = this.player.pos.z + (Math.random() - 0.5) * 6;
      ai.goalT = 4 + Math.random() * 3;
      return;
    }
    if (this.mode === "rescue" && f.team === 1) {
      ai.goalX = this.rescueSpot.x + (Math.random() - 0.5) * 6;
      ai.goalZ = this.rescueSpot.z + (Math.random() - 0.5) * 6;
      ai.goalT = 6 + Math.random() * 3;
      return;
    }
    if (this.mode === "story" && this.storyStep >= 1) {
      ai.goalX = this.player.pos.x + (Math.random() - 0.5) * 10;
      ai.goalZ = this.player.pos.z + (Math.random() - 0.5) * 10;
      ai.goalT = 3 + Math.random() * 2;
      return;
    }
    if (this.mode === "bounty" && this.bounty && this.bounty !== f && this.bounty.alive) {
      ai.goalX = this.bounty.pos.x + (Math.random() - 0.5) * 8;
      ai.goalZ = this.bounty.pos.z + (Math.random() - 0.5) * 8;
      ai.goalT = 5 + Math.random() * 3;
      return;
    }
    let g = pts[Math.floor(Math.random() * pts.length)];
    for (let i = 0; i < 6; i++) {
      const c = pts[Math.floor(Math.random() * pts.length)];
      const d = Math.hypot(c.x - f.pos.x, c.z - f.pos.z);
      if (d > 14 && d < 50) {
        g = c;
        break;
      }
    }
    ai.goalX = g.x;
    ai.goalZ = g.z;
    ai.goalT = 6 + Math.random() * 5;
  }

  private botScan(f: Fighter) {
    const ai = f.ai;
    if (!ai) return;
    const sk = this.skill;
    let best: Fighter | null = null;
    let bestScore = Infinity;
    let nearest: Fighter | null = null;
    let nearestD = Infinity;
    const teams = isTeamMode(this.mode) && f.team >= 0;
    for (const o of this.fighters) {
      if (o === f || !o.alive||o.landing||(o.isPlayer&&this.dropBusy)) continue;
      // team modes: a squad mate is never a valid target
      if (this.field.obscured(f,o)||teams && o.team === f.team) continue;
      const d = Math.hypot(o.pos.x - f.pos.x, o.pos.z - f.pos.z);
      if (d < nearestD) {
        nearestD = d;
        nearest = o;
      }
      if (d > sk.range*(this.crowd&&this.zonePhase<2?.63:1)) continue;
      if (!this.world.hasLOS(f.pos.x, f.pos.y + 1.6, f.pos.z, o.pos.x, o.pos.y + 1.0, o.pos.z)) continue;
      const score = d*(o.isPlayer&&!this.crowd?.8:1);
      if (score < bestScore) {
        bestScore = score;
        best = o;
      }
    }
    if (best !== ai.target && best) ai.react = sk.react * (0.7 + Math.random() * 0.6);
    ai.target = best;
    if (!best && nearest && nearestD < 45 && Math.random() < 0.5) {
      ai.goalX = nearest.pos.x;
      ai.goalZ = nearest.pos.z;
      ai.goalT = 4;
    }
  }

  private blocked(f: Fighter, a: number, y: number, len = 1.7) {
    return this.world.raycast(f.pos.x, f.pos.y + y, f.pos.z, Math.cos(a), 0, Math.sin(a), len) !== null;
  }

  private botSteer(f: Fighter, wx: number, wz: number, dt: number): [number, number] {
    const ai = f.ai;
    if (!ai) return [wx, wz];
    ai.steerT -= dt;
    if (ai.steerT <= 0) {
      ai.steerT = 0.12;
      const base = Math.atan2(wz, wx);
      const low = this.blocked(f, base, 0.75);
      const mid = this.blocked(f, base, 1.0);
      const high = this.blocked(f, base, 1.6);
      if (!mid && !high && !low) ai.steer = 0;
      else if (low && !high && !mid) {
        ai.steer = 0;
        if (f.onGround) ai.jump = true;
      } else {
        let found = false;
        for (const off of [0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6]) {
          const a = base + off * ai.sign;
          if (!this.blocked(f, a, 1.0) && !this.blocked(f, a, 1.6)) {
            ai.steer = off * ai.sign;
            found = true;
            break;
          }
        }
        if (!found) {
          ai.steer = Math.PI;
          ai.sign *= -1;
        }
      }
    }
    const a = Math.atan2(wz, wx) + ai.steer;
    return [Math.cos(a), Math.sin(a)];
  }

  private updateBot(f: Fighter, dt: number) {
    const ai = f.ai;
    if (!ai || f.remote) return;
    const sk = this.skill;
    if(this.after.duel&&f!==this.after.duel)return;
    if (!f.alive) {
      // horde modes keep the dead down until the whole wave is cleared
      if (this.phase === "playing" && !isLastStand(this.mode) && !isHorde(this.mode) && this.time >= f.respawnAt) this.spawn(f);
      return;
    }
    if(f.landing){
      const land=f.landing;
      if(this.flightTime<land.delay)return;
      if(!land.start)land.start=new THREE.Vector3(-348+49.6*land.delay,122,-76+10.9*land.delay);
      land.flight+=dt;
      const u=Math.min(1,land.flight/12.5),y=Math.max(0,land.flight<3.5?122-land.flight*19:55.5-(land.flight-3.5)*55.5/9);
      f.pos.set(land.start.x+(land.x-land.start.x)*u,y,land.start.z+(land.z-land.start.z)*u);
      f.yaw=Math.atan2(land.start.x-land.x,land.start.z-land.z);
      if(u>=1){
        f.landing=null;f.pos.y=land.y+.02;f.protectUntil=this.time+1;ai.cd=1+Math.random()*1.5;
      }
      return;
    }
    if(f.down||f.blind>0){f.vel.x=f.vel.z=0;this.world.move(f,dt);return;}
    // ---- zombie waves: charge straight at the nearest living human ----
    if (ai.zombie) {
      const prey=this.mode==="infection"?this.fighters.filter(a=>a.alive&&a.team===0).sort((a,b)=>a.pos.distanceToSquared(f.pos)-b.pos.distanceToSquared(f.pos))[0]:this.player;
      if(!prey||prey.isPlayer&&this.dropBusy)return;
      // build & defend: the horde wants the reactor, not you (unless you block it)
      const huntingCore = this.mode === "build" && this.coreHp > 0;
      const playerClose = Math.hypot(prey.pos.x - f.pos.x, prey.pos.z - f.pos.z) < 7;
      const goalX = huntingCore && !playerClose ? this.core.x : prey.pos.x;
      const goalZ = huntingCore && !playerClose ? this.core.z : prey.pos.z;
      if (this.phase === "playing" && (prey.alive || huntingCore)) {
        const dx = goalX - f.pos.x, dz = goalZ - f.pos.z;
        const dist = Math.hypot(dx, dz) || 0.01;
        const want = Math.atan2(-dx, -dz);
        f.yaw += clamp(wrap(want - f.yaw), -8 * dt, 8 * dt);
        const stopAt = huntingCore && !playerClose ? 2.0 : 1.3;
        const sp = dist > stopAt ? f.boss?5.8:6.6 : 0;
        const k = Math.min(1, 10 * dt);
        const [ex,ez]=["survival","cityz","infection","lastsignal"].includes(this.mode)?this.botSteer(f,dx/dist,dz/dist,dt):[dx/dist,dz/dist];
        f.vel.x += (ex * sp - f.vel.x) * k;
        f.vel.z += (ez * sp - f.vel.z) * k;
        if (f.onGround && this.blocked(f, want, 0.9, 1.2) && Math.random() < dt * 6) f.vel.y = 8.2;
        ai.claw = (ai.claw ?? 0) - dt;
        const clawRange = huntingCore && !playerClose ? 0 : 2.0;
        if (dist < clawRange && ai.claw <= 0 && this.world.hasLOS(f.pos.x,f.pos.y+1,f.pos.z,prey.pos.x,prey.pos.y+1,prey.pos.z)) {
          ai.claw = 0.9;
          this.damage(prey, f, f.boss?22:11, false);
          sfx.hurt();
        }
      } else {
        f.vel.x *= 0.8;
        f.vel.z *= 0.8;
      }
      this.world.move(f, dt);
      this.clampBounds(f);
      if (f.pos.y < -20) this.spawn(f);
      return;
    }
    if (this.phase !== "playing") {
      f.vel.x = f.vel.z = 0;
      this.world.move(f, dt);
      return;
    }

    ai.scanT -= dt;
    if (ai.scanT <= 0) {
      ai.scanT = (this.crowd&&f.pos.distanceToSquared(this.player.pos)>60*60?.56:.3)+Math.random()*.2;
      this.botScan(f);
    }
    if (ai.target && (!ai.target.alive||this.field.obscured(f,ai.target))) ai.target = null;

    let wx = 0, wz = 0, speed = 0;
    let desiredYaw = f.yaw;
    let desiredPitch = 0;
    const t = ai.target;
    const eyeY = f.pos.y + 1.65;
    if (t) {
      const dx = t.pos.x - f.pos.x, dz = t.pos.z - f.pos.z;
      const dist = Math.hypot(dx, dz) || 0.01;
      const nx = dx / dist, nz = dz / dist;
      desiredYaw = Math.atan2(-dx, -dz);
      desiredPitch = Math.atan2(t.pos.y + 1.1 - eyeY, dist);
      ai.strafeT -= dt;
      if (ai.strafeT <= 0) {
        ai.strafeT = 0.8 + Math.random() * 1.6;
        ai.strafe = Math.random() < 0.5 ? -1 : 1;
      }
      if (dist > 34) {
        wx = nx; wz = nz; speed = sk.speed;
      } else if (dist < 9) {
        wx = -nx * 0.7 - nz * ai.strafe * 0.7; wz = -nz * 0.7 + nx * ai.strafe * 0.7; speed = sk.speed * 0.8;
      } else {
        wx = -nz * ai.strafe; wz = nx * ai.strafe; speed = sk.speed * 0.55;
      }
      ai.react -= dt;
      ai.cd -= dt;
      const diff = Math.abs(wrap(desiredYaw - f.yaw));
      if (this.mode!=="melee"&&!f.spent&&(this.mode!=="gungame"||f.kills<9)&&ai.react <= 0 && ai.cd <= 0 && diff < 0.12 && this.time > f.protectUntil - 1.2 && this.time > t.protectUntil) {
        this.botShoot(f, t);
        if(this.mode==="oneshot"){f.spent=t.alive;if(f.spent)f.char?.equip("knife")}
        if(this.time>this.after.nextNade&&this.cfg.difficulty==="nightmare"&&dist>9&&dist<19&&t===this.player&&!["prop","oneshot","tournament","gungame"].includes(this.mode)){
         this.spawnNade(f.pos.x,eyeY,f.pos.z,dx*.91,8,dz*.91,false,f.id);
         this.after.nextNade=this.time+10;
        }
        ai.cd = sk.interval*(.8+Math.random()*.6)*(this.crowd?(this.zonePhase<2?1.72:1.28):1);
      }
    } else {
      ai.goalT -= dt;
      const gx = ai.goalX - f.pos.x, gz = ai.goalZ - f.pos.z;
      const gd = Math.hypot(gx, gz);
      if (ai.goalT <= 0 || gd < 2) this.botNewGoal(f);
      else {
        wx = gx / gd; wz = gz / gd; speed = sk.speed * 0.85;
        desiredYaw = Math.atan2(-wx, -wz);
      }
    }

    if(this.crowd){
      const r=Math.hypot(f.pos.x,f.pos.z);
      if(r>Math.max(3,this.zoneR-12)||(!t&&r>this.zoneR*.66)) {
        wx=-f.pos.x/r;wz=-f.pos.z/r;speed=sk.speed*1.15;
      }
    }
    [wx,wz,speed]=this.field.botPath(f,wx,wz,speed,dt);
    if (speed > 0) {
      const [sx, sz] = this.botSteer(f, wx, wz, dt);
      wx = sx; wz = sz;
      if (!t) desiredYaw = Math.atan2(-wx, -wz);
    }

    // stuck detection
    ai.checkT += dt;
    if (ai.checkT > 0.7) {
      const moved = Math.hypot(f.pos.x - ai.lx, f.pos.z - ai.lz);
      if (speed > 0 && moved < 0.4) {
        ai.sign *= -1;
        ai.jump = true;
        ai.strafe *= -1;
        if (!t) this.botNewGoal(f);
      }
      ai.lx = f.pos.x;
      ai.lz = f.pos.z;
      ai.checkT = 0;
    }

    const maxT = sk.turn * dt;
    f.yaw += clamp(wrap(desiredYaw - f.yaw), -maxT, maxT);
    f.pitch += (desiredPitch - f.pitch) * Math.min(1, dt * 6);

    const acc = f.onGround ? 12 : 2;
    const k = Math.min(1, acc * dt);
    f.vel.x += (wx * speed - f.vel.x) * k;
    f.vel.z += (wz * speed - f.vel.z) * k;
    if (ai.jump && f.onGround) {
      f.vel.y = 8.4;
      ai.jump = false;
    }
    this.world.move(f, dt);
    this.clampBounds(f);
    if (f.pos.y < -20) this.spawn(f);

    // footsteps (positional)
    const hs = Math.hypot(f.vel.x, f.vel.z);
    if (f.onGround && hs > 1) {
      ai.stepT += hs * dt;
      if (ai.stepT > 2.6) {
        ai.stepT = 0;
        const d = f.pos.distanceTo(this.camera.position);
        sfx.botStep(d, this.panOf(f.pos.x, f.pos.z));
      }
    }
  }

  private panOf(x: number, z: number) {
    const p = this.player;
    const dx = x - p.pos.x, dz = z - p.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    // right vector = (cos yaw, -sin yaw)
    return clamp(((dx / d) * Math.cos(p.yaw) + (dz / d) * -Math.sin(p.yaw)) * 0.9, -1, 1);
  }

  private botShoot(f: Fighter, t: Fighter) {
    const sk = this.skill;
    const ex = f.pos.x, ey = f.pos.y + 1.65, ez = f.pos.z;
    const tx = t.pos.x, ty = t.pos.y + 0.75 + Math.random() * 0.5, tz = t.pos.z;
    let dx = tx - ex, dy = ty - ey, dz = tz - ez;
    const dist = Math.hypot(dx, dy, dz);
    dx /= dist; dy /= dist; dz /= dist;
    const tspeed = Math.hypot(t.vel.x, t.vel.z);
    const err = sk.aimErr*(this.crowd?1.56:1)* (0.5 + dist / 50) + (tspeed > 3 ? 0.012 : 0);
    const r = err * Math.pow(Math.random(), 1.3);
    dx += (Math.random() * 2 - 1) * r;
    dy += (Math.random() * 2 - 1) * r;
    dz += (Math.random() * 2 - 1) * r;
    const l = Math.hypot(dx, dy, dz);
    dx /= l; dy /= l; dz /= l;
    const res = this.hitscan(f, ex, ey, ez, dx, dy, dz);
    if(this.crowd&&f.pos.distanceToSquared(this.camera.position)>4900&&!res.target?.isPlayer){
      if(res.target)this.damage(res.target,f,res.head?sk.dmg*1.6:sk.dmg,res.head);
      return;
    }
    const m = this.tmpV;
    f.char?.muzzle.getWorldPosition(m);
    const ox = f.char ? m.x : ex, oy = f.char ? m.y : ey, oz = f.char ? m.z : ez;
    this.fx.tracer(ox, oy, oz, ex + dx * res.t, ey + dy * res.t, ez + dz * res.t, "#ffd9a0", 0.05, 0.18);
    f.char?.fire();
    const d = f.pos.distanceTo(this.camera.position);
    sfx.shot(d, this.panOf(f.pos.x, f.pos.z), false);
    // a near miss cracks past your ear
    if (t.isPlayer && res.target !== t) {
      const cx0 = t.pos.x - ex, cy0 = t.pos.y + 1.15 - ey, cz0 = t.pos.z - ez;
      const proj = cx0 * dx + cy0 * dy + cz0 * dz;
      if (proj > 1 && proj < dist * 1.8) {
        const px = ex + dx * proj, py = ey + dy * proj, pz = ez + dz * proj;
        const miss = Math.hypot(px - t.pos.x, py - (t.pos.y + 1.15), pz - t.pos.z);
        if (miss < 2.8) sfx.whiz(this.panOf(px, pz));
      }
    }
    if (res.target) {
      this.impactBody(res.target, ex + dx * res.t, ey + dy * res.t, ez + dz * res.t);
      this.damage(res.target, f, res.head ? sk.dmg * 1.6 : sk.dmg, res.head);
    } else if (res.wall) {
      this.impactWall(ex + dx * res.t, ey + dy * res.t, ez + dz * res.t, res.wall.nx, res.wall.ny, res.wall.nz);
    }
  }

  /* ---------------------------------------------------------------- */
  /* visuals sync                                                     */
  /* ---------------------------------------------------------------- */
  /** high frequency state out, remote state in */
  private netTick(dt: number) {
    if (!this.netSend) return;
    this.netT += dt;
    if (this.netT < 1 / 12) return;
    this.netT = 0;
    const p = this.player;
    this.netSend({
      t: "st", f: this.netSelf,
      x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2), z: +p.pos.z.toFixed(2),
      yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3), hp: Math.round(p.health),
      a: p.alive ? 1 : 0, vx: +p.vel.x.toFixed(1), vz: +p.vel.z.toFixed(1),
      ar: Math.round(p.armor),
      w: this.weapon.id,
    });
  }

  private applyNet(from: string, m: import("./net").GameMsg) {
    const f = this.netPeers.get(from);
    if (!f) return;
    if (m.t === "st") {
      // record target for smooth interpolation inside syncCharacters(dt)
      const prev = this.remoteTarget.get(from);
      const jump = prev ? Math.hypot(m.x - f.pos.x, m.z - f.pos.z) : 99;
      this.remoteTarget.set(from, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: m.pitch, vx: m.vx || 0, vz: m.vz || 0, at: this.time });
      if (jump > 6 || !f.alive) {
        f.pos.set(m.x, m.y, m.z);
        f.yaw = m.yaw;
      }
      f.vel.set(m.vx || 0, 0, m.vz || 0);
      f.pitch = m.pitch;
      f.health = Math.max(1, m.hp);
      f.alive = m.a === 1;
      if (m.ar !== undefined) f.armor = m.ar;
      if (m.w && this.remoteWeapon.get(from) !== m.w) {
        this.remoteWeapon.set(from, m.w);
        f.char?.equip(m.w);
      }
      if (f.char) f.char.root.visible = f.alive;
      return;
    }
    if (m.t === "sh") {
      this.fx.tracer(m.ox, m.oy, m.oz, m.ex, m.ey, m.ez, "#ffd9a0", 0.05, 0.2);
      const dist = Math.hypot(m.ox - this.camera.position.x, m.oy - this.camera.position.y, m.oz - this.camera.position.z);
      sfx.shot(dist, this.panOf(m.ox, m.oz), false);
      f.char?.fire();
      return;
    }
    if (m.t === "hit") {
      if (m.to !== this.netSelf) return;
      this.damage(this.player, f, m.dmg, m.head === 1, m.g === 1);
      return;
    }
    if (m.t === "kill") {
      // authoritative death confirmation from the victim's own client
      const killer = m.killer === this.netSelf ? this.player : this.netPeers.get(m.killer);
      if (killer && f.alive) this.kill(f, killer, m.head === 1);
      return;
    }
    if (m.t === "nade") {
      this.spawnNade(m.x, m.y, m.z, m.vx, m.vy, m.vz, false, m.k);
      return;
    }
    if (m.t === "boom") {
      this.fx.burst(m.x, m.y, m.z, ["#fde68a", "#fb923c", "#ef4444"], 24, 10, 0.3, 1, 0, 0.5, 0, 1);
      sfx.boom();
    }
  }

  private syncCharacters(dt: number) {
    const cam = this.camera.position;
    this.crowd?.draw(this.fighters,cam,this.time,this.cfg.settings.quality==="low"||this.dropQuality);
    for (const f of this.fighters) {
      if (f.remote && f.alive) {
        const peerId = f.id.startsWith("net:") ? f.id.slice(4) : "";
        const rt = peerId ? this.remoteTarget.get(peerId) : undefined;
        if (rt) {
          const extrap = Math.min(0.18, Math.max(0, this.time - rt.at));
          const tx = rt.x + rt.vx * extrap;
          const tz = rt.z + rt.vz * extrap;
          const alpha = Math.min(1, dt * 14);
          f.pos.x += (tx - f.pos.x) * alpha;
          f.pos.y += (rt.y - f.pos.y) * alpha;
          f.pos.z += (tz - f.pos.z) * alpha;
          const dyaw = wrap(rt.yaw - f.yaw);
          f.yaw += dyaw * Math.min(1, dt * 16);
        }
      }
      const c = f.char;
      if (!c) continue;
      c.root.position.copy(f.pos);
      c.root.rotation.y = f.yaw;
      const hs = Math.hypot(f.vel.x, f.vel.z);
      const fwd = -Math.sin(f.yaw) * f.vel.x - Math.cos(f.yaw) * f.vel.z;
      const posing = f.isPlayer && f.alive && this.mode === "bomb" && (this.plantT > 0.05 || (this.bombPlanted && this.defuseT > 0.05));
      c.update(dt, {
        speed: hs, onGround: f.onGround, pitch: f.pitch, dir: fwd >= -0.2 ? 1 : -1, dead: !f.alive, time: this.time,
        dance: f.isPlayer ? this.danceT : -1,
        danceKind: f.isPlayer ? this.danceKind : undefined,
        pose: posing ? (this.bombPlanted ? "defuse" : "plant") : "none",
        poseMix: posing ? Math.min(1, Math.max(this.plantT / 0.5, this.defuseT / 0.4)) : 0,
      });
      // spawn-protection blink
      const protectedNow = f.alive && this.time < f.protectUntil;
      if (f.isPlayer) {
        // first person camera: the own body only exists for the emote shot
        c.root.visible = f.alive && (this.dropBusy?this.drop!=="plane":(this.danceT>=0 || (this.thirdPerson&&this.scopeT<.4)));
        c.gunPivot.visible=!this.dropBusy&&this.danceT<0;
        if(this.dropBusy){
          const falling=this.drop==="fall";
          c.body.rotation.x=falling?-1.03:0;
          c.armL.rotation.set(falling?1.36:2.86,0,-.56);
          c.armR.rotation.set(falling?1.36:2.86,0,.56);
          c.legL.rotation.x=.24;c.legR.rotation.x=-.3;
        }else if(this.danceT<0&&!posing){
          c.armL.rotation.y=-.55;c.armR.rotation.y=.5;
          c.armR.rotation.z=c.armL.rotation.z=0;
        }
      } else if (f.alive) {
        c.root.visible = !protectedNow || Math.floor(this.time * 10) % 2 === 0;
      }
      const teamMode = isTeamMode(this.mode)||this.mode==="infection";
      const sameTeam = teamMode && f.team >= 0 && f.team === this.player.team;
      c.setTagStyle(f.isPlayer ? "self" : sameTeam ? "ally" : teamMode ? "enemy" : "self");
      const dist = f.pos.distanceTo(cam);
      const hiddenTag=this.mode==="blackout"&&this.field.cut&&!this.field.nv&&dist>5;
      c.tag.visible = !hiddenTag&&!f.isPlayer&&f.alive&&dist<(sameTeam?170:70);
      const k = Math.max(1.25, dist / 5.5) * (this.camera.fov / BASE_FOV);
      c.setTagScale(k);
    }
  }

  /* ---------------------------------------------------------------- */
  /* scoring / hud                                                    */
  /* ---------------------------------------------------------------- */
  private modeMeta(): ModeMeta {
    const p = this.player;
    let obj = "";
    let pct = 0;
    if(this.mode==="range"){obj=this.field.scores+" / "+this.field.shots;pct=this.field.scores/Math.max(1,this.field.shots);}
    else if (this.mode === "bomb") {
      if (!this.bombPlanted) {
        obj = `${this.site.label} · ${Math.floor((this.plantT / 3) * 100)}%`;
        pct = this.plantT / 3;
      } else {
        obj = `${Math.ceil(this.bombFuse)}s${this.defuseT > 0 ? ` · ${Math.min(99, Math.round((this.defuseT / 2.6) * 100))}%` : ""}`;
        pct = this.bombFuse / 45;
      }
    } else if (this.mode === "rescue") {
      obj = `${this.rescued}/3`;
      pct = clamp((this.rescued + this.rescueT / 1.8) / 3, 0, 1);
    } else if (this.mode === "speed") {
      obj = `${this.cpIdx}/${this.cpTotal} · ${this.cpT.toFixed(1)}s`;
      pct = this.cpIdx / this.cpTotal;
    } else if (this.mode === "build") {
      obj = `${Math.round(this.coreHp)}% · ${this.materials}/${this.wave}`;
      pct = this.coreHp / 100;
    } else if (this.mode === "deliver") {
      obj = `${this.delivered}/3${this.carrying ? " · CARRY" : ""}`;
      pct = this.delivered / 3;
    } else if (this.mode === "duel") {
      obj = `${p.kills}/5`;
      pct = p.kills / 5;
    } else if (this.mode === "story") {
      const fa=getSave().lang==="fa";
      obj = this.storyStep===0?(fa?"پاکسازی ":"Clear ")+this.storyKills+"/6":this.storyStep===1?(fa?"خروج ":"Extract ")+Math.round(Math.hypot(p.pos.x-this.storyGoal.x,p.pos.z-this.storyGoal.z))+"m":(fa?"مقاومت ":"Hold ")+Math.max(0,Math.ceil(40-this.storyT))+"s";
      pct = this.storyStep === 0 ? clamp(this.storyKills / 6, 0, 1) : this.storyStep === 2 ? clamp(this.storyT / 40, 0, 1) : 0;
    }
    return {
      alive: this.fighters.filter((f) => f.alive).length,
      wave: this.wave,
      mine: isRoyale(this.mode) ? Math.round(this.zoneR) : this.mode === "point" ? this.scoreMine : this.bountyKills,
      theirs: this.mode === "point" ? this.scoreTheirs : this.modeBotCount(),
      safe: Math.hypot(p.pos.x, p.pos.z) <= this.zoneR,
      bounty: this.bounty?.name ?? "",
      bountyKills: this.bountyKills,
      obj,
      pct,
      zone: isRoyale(this.mode) ? Math.max(1, this.zonePhase) : 0,
      drop: isRoyale(this.mode) ? this.drop : "ground",
      radar:this.crowd?{x:p.pos.x,z:p.pos.z,heading:p.yaw,circle:this.zoneR,countdown:Math.max(0,Math.ceil(this.zonePhase>=4?this.timeLeft-24:this.zoneHold))}:undefined,
      bounds:{x0:this.world.bounds.x0,x1:this.world.bounds.x1,z0:this.world.bounds.z0,z1:this.world.bounds.z1},
      me:{x:p.pos.x,z:p.pos.z,heading:p.yaw},
      wp:this.waypoint?(()=>{const dx=this.waypoint!.x-p.pos.x,dz=this.waypoint!.z-p.pos.z;return {x:this.waypoint!.x,z:this.waypoint!.z,dist:Math.round(Math.hypot(dx,dz)),rel:Math.atan2(dx,-dz)+p.yaw};})():undefined,
      alt: Math.max(0, Math.round(p.pos.y - (Number.isNaN(this.world.standY(p.pos.x, p.pos.z, 0.4, p.pos.y)) ? 0 : this.world.standY(p.pos.x, p.pos.z, 0.4, p.pos.y)))),
    };
  }

  rows(): ScoreRow[] {
    const soleSquad=this.crowd&&this.fighters.every(x=>!x.alive||x.squad===0);
    const order=this.crowd?[...this.fighters].sort((a,b)=>Number(b.alive)-Number(a.alive)||(soleSquad?Number(b.isPlayer)-Number(a.isPlayer):0)||a.place-b.place||b.health-a.health||b.kills-a.kills):this.fighters;
    return order
      .map((f) => ({
        id: f.id, name: f.name, kills: f.kills, deaths: f.deaths, skinId: f.skin.id, isPlayer: f.isPlayer, alive: f.alive, streak: f.streak, team: f.team,
      }))
      .sort((a,b)=>this.crowd?0:b.kills-a.kills||a.deaths-b.deaths||a.name.localeCompare(b.name));
  }

  /** the spot the player tapped on the tactical map (null = no marker) */
  waypoint: { x: number; z: number } | null = null;

  /** after a royale death the camera rides the survivors for a while */
  private spectateOn = false;
  private spectateT = 0;
  private spectateId = "";

  /** cut the spectator camera short and go to the results */
  skipSpectate() {
    if (this.spectateOn) this.endSpectate();
  }

  /** cycle spectator target forward or back among surviving fighters */
  stepSpectate(dir: 1 | -1) {
    if (!this.spectateOn) return;
    const alive = this.fighters.filter((f) => f.alive && !f.isPlayer);
    if (!alive.length) return;
    const idx = alive.findIndex((f) => f.id === this.spectateId);
    const next = idx < 0 ? 0 : (idx + dir + alive.length) % alive.length;
    this.spectateId = alive[next].id;
  }

  /** drop a marker on the map; the HUD then guides the player to it */
  setWaypoint(x: number, z: number) {
    const b = this.world.bounds;
    this.waypoint = { x: clamp(x, b.x0, b.x1), z: clamp(z, b.z0, b.z1) };
  }

  clearWaypoint() {
    this.waypoint = null;
  }

  private hudState(): HudState {
    const rows = this.rows();
    const p = this.player;
    return {
      phase: this.phase,weaponId:this.weapon.id,
      timeLeft: this.timeLeft,
      streak: p.streak,
      health: Math.max(0, p.health),
      alive: p.alive,
      kills: p.kills,
      deaths: p.deaths,
      rows,
      rank: rows.findIndex((r) => r.isPlayer) + 1,
      cooldown: this.fire.cd / this.weapon.cooldown,
      charge: this.fire.held && !this.fire.zoomed ? clamp(this.fire.t / ZOOM_DELAY, 0, 1) : this.fire.zoomed ? 1 : 0,
      protect: this.time < p.protectUntil && p.alive,
      armor: Math.max(0, p.armor),
      grenades: this.nadeCount,
      mode: this.mode,
      myTeam: p.team,
      teamKills: this.teamKills(),
      meta: this.modeMeta(),
      fps: this.fps,
      mapId: this.cfg.map.id,
      mag: this.rounds.mag,
      magSize: this.rounds.size,
      reserve: this.rounds.reserve,
      reload: this.reloadT > 0 ? 1 - this.reloadT / Math.max(0.001, this.reloadTotal) : 0,
      thirdPerson: this.thirdPerson,
      spectate: this.spectateOn ? Math.max(0, Math.ceil(this.spectateT)) : undefined,
      spectateName: this.spectateOn ? this.fighters.find((f) => f.id === this.spectateId && f.alive)?.name : undefined,
      spectateKills: this.spectateOn ? this.fighters.find((f) => f.id === this.spectateId && f.alive)?.kills : undefined,
    };
  }

  /** watch the survivors (starting on our killer if alive) instead of cutting straight to results */
  private beginSpectate() {
    if (this.spectateOn || this.phase === "ended") return;
    this.spectateOn = true;
    this.spectateT = 20;
    const alive = this.fighters.filter((f) => f.alive && !f.isPlayer);
    const first = (this.killer && this.killer.alive && !this.killer.isPlayer ? this.killer : alive[0]) ?? null;
    this.spectateId = first?.id || "";
    this.vm.group.visible = false;
    this.cb.onPopup(getSave().lang === "fa" ? "تماشای بازمانده‌ها" : "WATCHING THE SURVIVORS", "info");
  }

  private endSpectate() {
    if (!this.spectateOn) return;
    this.spectateOn = false;
    this.spectateT = 0;
    this.spectateId = "";
    this.finish();
  }

  finish() {
    if (this.phase === "ended") return;
    this.phase = "ended";
    this.fire.held = false;
    this.fire.zoomed = false;
    this.aimHeld = false;
    const rows = this.rows();
    const p = this.player;
    const rank = rows.findIndex((r) => r.isPlayer) + 1;
    const teamKills = this.teamKills();
    const myTeam = this.player.team;
    const tdm = this.mode === "tdm" && myTeam >= 0;
    // team deathmatch is won by the team, not by the individual
    const base = tdm ? teamKills[myTeam] > teamKills[1 - myTeam] : rank === 1 && rows[0].kills > 0;
    const objectiveWin =
      this.mode === "bomb" || this.mode === "rescue" || this.mode === "speed" ||
      this.mode === "build" || this.mode === "deliver" || this.mode === "story";
    const won =
      ["extraction","tournament","cityz","lastsignal"].includes(this.mode)?this.objDone
      :this.mode==="juggernaut"?p.alive&&p.kills>=20
      :this.mode==="infection"?p.team===0||this.after.infected===this.fighters.length
      :this.mode==="survival"?this.objDone
      :this.mode==="prop"?p.alive
      :this.mode==="range"?this.field.scores>0
      :this.mode==="gungame"?p.kills>=LADDER.length
      :isRoyale(this.mode) ? p.alive&&rank===1
      : this.mode === "zombie" ? this.wave >= 4
      : this.mode === "point" ? this.scoreMine > this.scoreTheirs
      : this.mode === "bounty" ? this.bountyKills >= 2
      : objectiveWin ? this.objDone
      : base;
    const objective = this.mode === "bomb" || this.mode === "rescue" || this.mode === "speed" ||
      this.mode === "build" || this.mode === "deliver" || this.mode === "story";
    const bonus = tdm
      ? (won ? 60 : teamKills[myTeam] === teamKills[1 - myTeam] ? 35 : 15)
      : objective ? (won ? 60 : rank <= 3 ? 25 : 10)
      : rank === 1 ? 60 : rank === 2 ? 35 : rank === 3 ? 20 : 0;
    // scores were tuned down on purpose: the shop is meant to be a long climb
    const coins = 30 + bonus;
    const xp = 20 + (won ? 30 : 0);
    addCoins(coins);
    addXp(xp);
    addStats({ matches: 1, wins: won ? 1 : 0 });
    completeRound(won,p.kills,rank,isRoyale(this.mode));
    // daily missions + the slow gem trickle (wins only, objective modes pay more)
    trackDaily({
      matches: 1,
      kills: p.kills,
      heads: p.headshots,
      wins: won ? 1 : 0,
      objective: won && objective ? 1 : 0,
    });
    if (won) addGems(objective ? 3 : 2);
    // personal best for this mode
    const measure =
      this.mode==="range"?this.field.scores:this.mode==="prop"?Math.floor(this.field.time):isHorde(this.mode)?this.wave
      : isRoyale(this.mode) ? (won ? 1 : 0)
      : this.mode === "point" ? this.scoreMine
      : this.mode === "bounty" ? this.bountyKills
      : this.mode === "rescue" ? this.rescued
      : this.mode === "deliver" ? this.delivered
      : this.mode === "story" ? this.storyStep + 1
      : this.mode === "bomb" ? (this.objDone ? 1 : 0)
      : p.kills;
    if (this.mode === "speed") {
      // speed runs are scored by time, so only a finished lap counts
      if (this.objDone) recordBest(this.mode, this.cpT, true);
    } else recordBest(this.mode, measure);
    this.earned += coins;
    this.xpEarned += xp;
    if (won) sfx.win();
    else sfx.lose();
    this.cb.onHud(this.hudState());
    this.cb.onCountdown(
      this.mode==="range"?this.field.scores+" / "+this.field.shots
      :this.mode==="survival"||this.mode==="prop"||this.mode==="gungame"?(won?"VICTORY ROYALE!":"ELIMINATED")
      :isRoyale(this.mode) ? (won ? "VICTORY ROYALE!" : "ELIMINATED")
      : this.mode === "zombie" ? `WAVE ${this.wave} ${p.alive ? "CLEARED" : "FAILED"}`
      : this.mode === "bomb" ? (won ? "BOMB DETONATED" : "BOMB STOPPED")
      : this.mode === "rescue" ? (won ? "ALL RESCUED" : "RESCUE FAILED")
      : this.mode === "speed" ? (won ? `FINISH ${this.cpT.toFixed(1)}s` : "TIME UP!")
      : this.mode === "build" ? (won ? "REACTOR HELD" : "REACTOR LOST")
      : this.mode === "deliver" ? (won ? "DELIVERED" : "RUN OUT")
      : this.mode === "story" ? (won ? "MISSION COMPLETE" : "MISSION FAILED")
      : this.mode === "point" ? "OBJECTIVE" : this.mode === "bounty" ? "BOUNTY" : "TIME UP!"
    );
    setTimeout(() => {
      if (this.disposed) return;
      this.cb.onEnd({
        rows, rank, kills: p.kills, deaths: p.deaths, headshots: p.headshots, bestStreak: this.bestStreak,
        replay:this.after.best,coins: this.earned, xp: this.xpEarned, won, duration: this.cfg.duration,
        mode: this.mode, teamKills, myTeam, meta: this.modeMeta(),
      });
    }, this.field.replay>0?2360:1800);
  }

  /* ---------------------------------------------------------------- */
  dispose() {
    this.disposed = true;this.after.dispose();this.field.dispose();
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.releaseAll);
    sfx.stopAmbient();
    this.armorPads.forEach((p) => {
      p.mesh.geometry.dispose();
      (p.mesh.material as THREE.Material).dispose();
    });
    this.nades.forEach((g) => {
      g.mesh.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry?.dispose();
        const mm = m.material as THREE.Material | THREE.Material[];
        if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
        else mm?.dispose();
      });
      this.scene.remove(g.mesh);
    });
    this.modeObjs.forEach((o) => {
      this.scene.remove(o);
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose?.();
    });
    this.crowd?.dispose();
    this.fighters.forEach((f) => f.char?.dispose());
    this.netOff?.();
    this.remoteTarget.clear();
    this.remoteWeapon.clear();
    this.netPeers.clear();
    this.fx.dispose();
    this.weather.dispose();
    this.sky.dispose();
    this.built.dispose();
    this.envTex?.dispose();
    this.pmrem.dispose();
    this.post?.dispose();
    this.post = null;
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

/* ---- battle royale plane: open rear ramp, spinning props ---- */
function makePlane(): THREE.Group {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: "#48566b", metalness: 0.75, roughness: 0.4 });
  const belly = new THREE.MeshStandardMaterial({ color: "#2b3442", metalness: 0.7, roughness: 0.5 });
  const trim = new THREE.MeshStandardMaterial({ color: "#9fb0c6", metalness: 0.85, roughness: 0.28 });
  const violet = new THREE.MeshStandardMaterial({ color: "#6d28d9", metalness: 0.5, roughness: 0.35, emissive: "#4c1d95", emissiveIntensity: 0.35 });
  const cyan = new THREE.MeshStandardMaterial({ color: "#22d3ee", metalness: 0.5, roughness: 0.3, emissive: "#0e7490", emissiveIntensity: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: "#7dd3fc", metalness: 0.2, roughness: 0.05, emissive: "#38bdf8", emissiveIntensity: 0.35 });
  const cabin = new THREE.MeshStandardMaterial({ color: "#151a22", metalness: 0.3, roughness: 0.8, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: "#0d1117", metalness: 0.5, roughness: 0.6 });

  // fuselage (open tube so you can see the cargo bay)
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.35, 13.4, 18, 1, true), skin);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.46, 1.27, 13.2, 18, 1, true), cabin);
  inner.rotation.x = Math.PI / 2;
  inner.position.y = -0.02;
  g.add(inner);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 10.4), belly);
  floor.position.set(0, -0.95, 0.9);
  g.add(floor);
  // nose + cockpit
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.55, 2.8, 18), trim);
  nose.rotation.x = -Math.PI / 2;
  nose.position.set(0, 0.06, -7.6);
  g.add(nose);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.28, 18, 12), glass);
  cockpit.scale.set(1, 0.62, 1.45);
  cockpit.position.set(0, 0.62, -5.9);
  g.add(cockpit);
  // livery stripes
  for (const sx of [-1, 1]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 11.6), violet);
    stripe.position.set(sx * 1.5, 0.34, 0.2);
    g.add(stripe);
    const stripe2 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 11.6), cyan);
    stripe2.position.set(sx * 1.5, 0.12, 0.2);
    g.add(stripe2);
  }
  // main wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(19, 0.36, 3.8), trim);
  wing.position.set(0, 0.42, 0.15);
  g.add(wing);
  for (const sx of [-1, 1]) {
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.25, 2.6), skin);
    winglet.position.set(sx * 9.3, 0.95, 0.3);
    winglet.rotation.z = sx * -0.12;
    g.add(winglet);
    const tipLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: sx < 0 ? "#ff3b30" : "#4ade80" })
    );
    tipLight.position.set(sx * 9.45, 0.9, 0.2);
    g.add(tipLight);
  }
  // four engines with spinning props
  const props: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    for (const ox of [3.6, 6.9]) {
      const nacelle = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.44, 2.9, 12), skin);
      nacelle.rotation.x = Math.PI / 2;
      nacelle.position.set(sx * ox, -0.1, -0.1);
      g.add(nacelle);
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 10), trim);
      spinner.rotation.x = -Math.PI / 2;
      spinner.position.set(sx * ox, -0.1, -1.7);
      g.add(spinner);
      const prop = new THREE.Group();
      prop.position.set(sx * ox, -0.1, -1.5);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.5, 0.06), dark);
        blade.rotation.z = (b / 3) * Math.PI * 2;
        prop.add(blade);
      }
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.95, 18), new THREE.MeshBasicMaterial({ color: "#dbeafe", transparent: true, opacity: 0.14, side: THREE.DoubleSide }));
      prop.add(disc);
      g.add(prop);
      props.push(prop);
    }
  }
  // tail section
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.0, 2.1), trim);
  fin.position.set(0, 1.7, 5.3);
  g.add(fin);
  const finTip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.5, 2.1), violet);
  finTip.position.set(0, 3.0, 5.3);
  g.add(finTip);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.24, 1.5), trim);
  stab.position.set(0, 0.5, 5.5);
  g.add(stab);
  const tailLight = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  tailLight.name = "tailLight";
  tailLight.position.set(0, 3.3, 5.2);
  g.add(tailLight);

  // ---- the open ramp at the back (this is the door you jump from) ----
  const doorFrameMat = new THREE.MeshStandardMaterial({ color: "#7c3aed", metalness: 0.6, roughness: 0.3, emissive: "#4c1d95", emissiveIntensity: 0.7 });
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.7, 0.22), doorFrameMat);
    post.position.set(sx * 1.32, 0.25, 6.55);
    g.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 0.24), doorFrameMat);
  lintel.position.set(0, 1.55, 6.55);
  g.add(lintel);
  const rampPivot = new THREE.Group();
  rampPivot.position.set(0, -0.95, 6.5);
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 3.6), belly);
  ramp.position.set(0, 0, 1.8);
  rampPivot.add(ramp);
  for (let i = 0; i < 5; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.07, 0.09), trim);
    rib.position.set(0, 0.09, 0.45 + i * 0.7);
    rampPivot.add(rib);
  }
  const hazard = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.03, 0.3), cyan);
  hazard.position.set(0, 0.1, 3.4);
  rampPivot.add(hazard);
  rampPivot.rotation.x = 0.36;
  g.add(rampPivot);
  // ramp straps hanging open
  for (const sx of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), doorFrameMat);
    strap.position.set(sx * 1.2, 0.6, 6.5);
    strap.rotation.z = sx * 0.16;
    g.add(strap);
  }

  g.userData.props = props;
  g.scale.setScalar(0.9);
  g.traverse((o) => {
    o.castShadow = false;
    o.frustumCulled = false;
  });
  return g;
}
