export type FaceType = "smile" | "angry" | "visor" | "robot" | "zombie" | "cool" | "mask" | "pirate" | "king";
export type HairStyle = "none" | "short" | "long" | "spiky" | "hood";
export type Gear = "helmet" | "antenna" | "tricorn" | "astro" | "kabuto" | "crown" | "headband" | "cape" | "cap" | "backpack";
export type Rarity = "Common" | "Rare" | "Epic" | "Legendary";

export interface SkinDef {
  id: string;
  name: string;
  price: number;
  rarity: Rarity;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  accent: string;
  pants: string;
  shoes: string;
  face: FaceType;
  faceColor: string;
  gear: Gear[];
  gearColor: string;
}

export const SKINS: SkinDef[] = [
  {
    id: "rookie", name: "Rookie", price: 0, rarity: "Common",
    skin: "#f1c9a0", hair: "#5a3a1e", hairStyle: "short", shirt: "#3b82f6", accent: "#93c5fd", pants: "#1e3a8a", shoes: "#1f2937",
    face: "smile", faceColor: "#3b82f6", gear: [], gearColor: "#3b82f6",
  },
  {
    id: "ninja", name: "Shadow Ninja", price: 150, rarity: "Common",
    skin: "#e8bf95", hair: "#111827", hairStyle: "hood", shirt: "#1f2937", accent: "#ef4444", pants: "#111827", shoes: "#0b0f19",
    face: "mask", faceColor: "#151a26", gear: ["headband"], gearColor: "#dc2626",
  },
  {
    id: "soldier", name: "Commando", price: 300, rarity: "Common",
    skin: "#d9a679", hair: "#3b2a1a", hairStyle: "none", shirt: "#566d3a", accent: "#3f4f2a", pants: "#4a5a30", shoes: "#2b2a22",
    face: "angry", faceColor: "#4d6b3a", gear: ["helmet", "backpack"], gearColor: "#4d6b3a",
  },
  {
    id: "zombie", name: "Zombie", price: 450, rarity: "Rare",
    skin: "#7fae5d", hair: "#2f3d1f", hairStyle: "short", shirt: "#2a8f9e", accent: "#1d6572", pants: "#3a3a8a", shoes: "#222222",
    face: "zombie", faceColor: "#c0392b", gear: [], gearColor: "#2f3d1f",
  },
  {
    id: "robot", name: "Mecha-X", price: 650, rarity: "Rare",
    skin: "#aeb7c2", hair: "#6b7280", hairStyle: "none", shirt: "#6b7280", accent: "#f97316", pants: "#374151", shoes: "#111827",
    face: "robot", faceColor: "#22e5ff", gear: ["antenna"], gearColor: "#f97316",
  },
  {
    id: "pirate", name: "Captain Redbeard", price: 900, rarity: "Rare",
    skin: "#e0ac7e", hair: "#b3361b", hairStyle: "short", shirt: "#8b1d1d", accent: "#f5f5f4", pants: "#3b2a1a", shoes: "#1c1208",
    face: "pirate", faceColor: "#111111", gear: ["tricorn"], gearColor: "#1f1a17",
  },
  {
    id: "astro", name: "Astronaut", price: 1200, rarity: "Epic",
    skin: "#f1c9a0", hair: "#7c5a2e", hairStyle: "short", shirt: "#f3f4f6", accent: "#f97316", pants: "#e5e7eb", shoes: "#9ca3af",
    face: "smile", faceColor: "#f5c542", gear: ["astro", "backpack"], gearColor: "#f5c542",
  },
  {
    id: "samurai", name: "Cyber Samurai", price: 1600, rarity: "Epic",
    skin: "#d7a67e", hair: "#0b0b12", hairStyle: "short", shirt: "#6d28d9", accent: "#f0abfc", pants: "#1e1b4b", shoes: "#0b0b12",
    face: "visor", faceColor: "#ff2bd6", gear: ["kabuto"], gearColor: "#4c1d95",
  },
  {
    id: "frost", name: "Frost Knight", price: 2000, rarity: "Epic",
    skin: "#cfeaff", hair: "#f8fafc", hairStyle: "long", shirt: "#60a5fa", accent: "#dbeafe", pants: "#1e40af", shoes: "#1e293b",
    face: "angry", faceColor: "#7dd3fc", gear: ["crown", "cape"], gearColor: "#a5f3fc",
  },
  {
    id: "king", name: "Golden King", price: 3000, rarity: "Legendary",
    skin: "#f5cf9a", hair: "#fcd34d", hairStyle: "short", shirt: "#eab308", accent: "#fef08a", pants: "#7c2d12", shoes: "#451a03",
    face: "king", faceColor: "#fcd34d", gear: ["crown", "cape"], gearColor: "#fbbf24",
  },
  {
    id: "spectre", name: "Spectre", price: 2400, rarity: "Epic",
    skin: "#dfe9f5", hair: "#a5f3fc", hairStyle: "hood", shirt: "#0f766e", accent: "#5eead4", pants: "#0b1220", shoes: "#111827",
    face: "visor", faceColor: "#2dd4bf", gear: ["cape"], gearColor: "#14b8a6",
  },
  {
    id: "raider", name: "Desert Raider", price: 700, rarity: "Rare",
    skin: "#c98f5b", hair: "#2b1a0f", hairStyle: "spiky", shirt: "#c2853f", accent: "#facc15", pants: "#7c5330", shoes: "#3f2d1c",
    face: "mask", faceColor: "#b45309", gear: ["headband", "backpack"], gearColor: "#b45309",
  },
];

export const SKIN_MAP: Record<string, SkinDef> = Object.fromEntries(SKINS.map((s) => [s.id, s]));
export const getSkin = (id: string) => SKIN_MAP[id] || SKINS[0];

export const RARITY_COLOR: Record<Rarity, string> = {
  Common: "#9ca3af",
  Rare: "#38bdf8",
  Epic: "#c084fc",
  Legendary: "#fbbf24",
};

/* ---------- colour helpers ---------- */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  let r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  if (amt >= 0) {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  } else {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  }
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + h(r) + h(g) + h(b);
}

/* ---------- pixel-art face (shared by 3D head texture and 2D avatars) ---------- */
export function drawFace(ctx: CanvasRenderingContext2D, S: number, s: SkinDef, withGear: boolean) {
  const p = S / 16;
  const R = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x * p), Math.round(y * p), Math.max(1, Math.round(w * p)), Math.max(1, Math.round(h * p)));
  };
  R(0, 0, 16, 16, s.skin);
  R(0, 14, 16, 2, shade(s.skin, -0.1));

  // hair / hood
  switch (s.hairStyle) {
    case "short":
      R(0, 0, 16, 3, s.hair);
      R(0, 3, 2, 3, s.hair);
      R(14, 3, 2, 3, s.hair);
      R(2, 3, 4, 1, s.hair);
      R(10, 3, 4, 1, s.hair);
      break;
    case "long":
      R(0, 0, 16, 3, s.hair);
      R(0, 3, 3, 12, s.hair);
      R(13, 3, 3, 12, s.hair);
      R(3, 3, 10, 1, s.hair);
      R(3, 4, 3, 1, s.hair);
      break;
    case "spiky":
      R(0, 0, 16, 3, s.hair);
      R(0, 3, 2, 2, s.hair);
      R(14, 3, 2, 2, s.hair);
      break;
    case "hood":
      R(0, 0, 16, 4, s.hair);
      R(0, 4, 3, 12, s.hair);
      R(13, 4, 3, 12, s.hair);
      R(3, 4, 10, 1, shade(s.hair, 0.12));
      break;
    default:
      break;
  }

  const eyes = (pupil = "#1b1b1f") => {
    R(3, 7, 3, 2, "#ffffff");
    R(10, 7, 3, 2, "#ffffff");
    R(4, 7, 2, 2, pupil);
    R(10, 7, 2, 2, pupil);
  };
  const brow = (c: string) => {
    R(3, 6, 3, 1, c);
    R(10, 6, 3, 1, c);
  };

  switch (s.face) {
    case "smile":
      eyes();
      brow(s.hair);
      R(5, 11, 6, 1, "#7a2a2a");
      R(4, 10, 1, 1, "#7a2a2a");
      R(11, 10, 1, 1, "#7a2a2a");
      R(2, 10, 2, 1, "#f0a0a0");
      R(12, 10, 2, 1, "#f0a0a0");
      break;
    case "angry":
      eyes(s.faceColor === "#7dd3fc" ? "#38bdf8" : "#1b1b1f");
      R(3, 5, 3, 1, "#1b1b1f");
      R(5, 6, 1, 1, "#1b1b1f");
      R(10, 5, 3, 1, "#1b1b1f");
      R(10, 6, 1, 1, "#1b1b1f");
      R(5, 11, 6, 1, "#4a1a1a");
      R(4, 12, 1, 1, "#4a1a1a");
      R(11, 12, 1, 1, "#4a1a1a");
      break;
    case "visor":
      R(2, 6, 12, 3, "#0b0b14");
      R(2, 6, 12, 3, s.faceColor);
      R(3, 6, 5, 1, shade(s.faceColor, 0.55));
      R(2, 8, 12, 1, shade(s.faceColor, -0.35));
      R(6, 11, 4, 1, "#5a2a2a");
      break;
    case "robot":
      R(3, 6, 4, 3, "#0b1220");
      R(9, 6, 4, 3, "#0b1220");
      R(4, 7, 2, 1, s.faceColor);
      R(10, 7, 2, 1, s.faceColor);
      R(3, 6, 4, 1, shade(s.faceColor, -0.2));
      R(9, 6, 4, 1, shade(s.faceColor, -0.2));
      R(4, 11, 8, 3, "#1f2937");
      for (let i = 0; i < 4; i++) R(5 + i * 2, 11, 1, 3, "#9ca3af");
      R(0, 0, 16, 1, "#7b8794");
      R(7, 2, 2, 2, s.faceColor);
      break;
    case "zombie":
      R(3, 6, 4, 4, "#e8ecd0");
      R(5, 7, 2, 2, s.faceColor);
      R(5, 7, 1, 1, "#220000");
      R(10, 7, 3, 2, "#1b1b1f");
      R(3, 5, 4, 1, "#3d5230");
      R(11, 2, 1, 5, "#5b3a3a");
      R(10, 3, 3, 1, "#5b3a3a");
      R(10, 5, 3, 1, "#5b3a3a");
      R(4, 11, 8, 2, "#2a0f0f");
      R(5, 11, 1, 1, "#e8ecd0");
      R(7, 11, 1, 1, "#e8ecd0");
      R(9, 11, 1, 1, "#e8ecd0");
      R(1, 12, 2, 2, "#5f8a45");
      break;
    case "cool":
      R(2, 6, 12, 3, "#0a0a0e");
      R(3, 6, 3, 1, "#59606e");
      R(9, 6, 3, 1, "#59606e");
      R(6, 11, 5, 1, "#6a2a2a");
      R(11, 10, 1, 1, "#6a2a2a");
      break;
    case "mask":
      R(0, 9, 16, 7, s.faceColor);
      R(0, 9, 16, 1, shade(s.faceColor, 0.2));
      R(5, 12, 6, 1, shade(s.faceColor, 0.12));
      R(3, 7, 3, 2, "#ffffff");
      R(10, 7, 3, 2, "#ffffff");
      R(4, 7, 2, 2, "#1b1b1f");
      R(10, 7, 2, 2, "#1b1b1f");
      R(3, 5, 4, 1, "#0b0b10");
      R(5, 6, 2, 1, "#0b0b10");
      R(9, 5, 4, 1, "#0b0b10");
      R(9, 6, 2, 1, "#0b0b10");
      break;
    case "pirate":
      eyes();
      R(1, 5, 14, 1, "#111111");
      R(2, 6, 5, 4, "#111111");
      R(10, 7, 3, 2, "#ffffff");
      R(10, 7, 2, 2, "#1b1b1f");
      R(10, 6, 3, 1, s.hair);
      R(2, 10, 12, 6, s.hair);
      R(5, 10, 6, 1, shade(s.hair, 0.2));
      R(6, 12, 4, 1, "#3a0d0d");
      break;
    case "king":
      eyes();
      brow(s.hair);
      R(3, 10, 10, 2, s.hair);
      R(5, 12, 6, 1, "#7a2a2a");
      R(5, 13, 6, 2, s.hair);
      break;
  }

  if (withGear) {
    for (const g of s.gear) {
      switch (g) {
        case "helmet":
          R(0, 0, 16, 5, s.gearColor);
          R(0, 5, 2, 6, s.gearColor);
          R(14, 5, 2, 6, s.gearColor);
          R(0, 4, 16, 1, shade(s.gearColor, -0.3));
          R(3, 1, 4, 1, shade(s.gearColor, 0.2));
          break;
        case "tricorn":
          R(0, 0, 16, 4, s.gearColor);
          R(0, 3, 16, 1, "#3a312a");
          R(6, 1, 4, 2, "#f5f5f4");
          break;
        case "astro":
          R(0, 0, 16, 2, "#f8fafc");
          R(0, 0, 2, 16, "#f8fafc");
          R(14, 0, 2, 16, "#f8fafc");
          R(0, 14, 16, 2, "#f8fafc");
          ctx.globalAlpha = 0.45;
          R(2, 3, 12, 10, s.gearColor);
          ctx.globalAlpha = 1;
          R(3, 4, 4, 1, "#fff6c9");
          break;
        case "kabuto":
          R(0, 0, 16, 4, s.gearColor);
          R(0, 4, 2, 5, s.gearColor);
          R(14, 4, 2, 5, s.gearColor);
          R(6, 0, 4, 3, "#f5c542");
          break;
        case "crown":
          R(1, 0, 14, 2, s.gearColor);
          for (let i = 0; i < 4; i++) R(2 + i * 4, 2, 2, 1, s.gearColor);
          R(7, 0, 2, 1, "#ef4444");
          break;
        case "headband":
          R(0, 3, 16, 2, s.gearColor);
          R(0, 3, 16, 1, shade(s.gearColor, 0.25));
          break;
        case "cap":
          R(0, 0, 16, 4, s.gearColor);
          break;
        default:
          break;
      }
    }
  }
}

/* ---------- 2D avatar images ---------- */
const faceCache = new Map<string, string>();
const bodyCache = new Map<string, string>();

export function faceURL(s: SkinDef): string {
  const hit = faceCache.get(s.id);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  drawFace(ctx, 64, s, true);
  const url = c.toDataURL();
  faceCache.set(s.id, url);
  return url;
}

export function bodyURL(s: SkinDef): string {
  const hit = bodyCache.get(s.id);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 104;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const R = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  if (s.gear.includes("cape")) {
    R(14, 26, 36, 46, shade(s.gearColor === "#a5f3fc" ? "#2563eb" : "#b91c1c", -0.1));
  }
  // legs
  R(16, 58, 16, 36, s.pants);
  R(32, 58, 16, 36, shade(s.pants, -0.12));
  R(16, 88, 16, 8, s.shoes);
  R(32, 88, 16, 8, s.shoes);
  // arms
  R(4, 28, 12, 30, s.shirt);
  R(48, 28, 12, 30, shade(s.shirt, -0.12));
  R(4, 50, 12, 10, s.skin);
  R(48, 50, 12, 10, shade(s.skin, -0.08));
  // torso
  R(16, 28, 32, 30, s.shirt);
  R(16, 28, 32, 4, shade(s.shirt, 0.15));
  R(16, 50, 32, 3, s.accent);
  R(28, 28, 8, 10, shade(s.shirt, -0.08));
  // head
  ctx.save();
  ctx.translate(16, 2);
  drawFace(ctx, 32, s, true);
  ctx.restore();
  if (s.gear.includes("antenna")) {
    R(31, -0, 2, 2, s.gearColor);
  }
  const url = c.toDataURL();
  bodyCache.set(s.id, url);
  return url;
}
