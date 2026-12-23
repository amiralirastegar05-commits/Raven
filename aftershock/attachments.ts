/* ------------------------------------------------------------------ */
/* gun attachments: scope + charm (اویز) + sticker, per weapon          */
/* ------------------------------------------------------------------ */
export type ScopeId = "iron" | "red" | "x4" | "x8" | "thermal";
export type CharmId = "none" | "raven" | "medal" | "gem" | "dogtag";
export type StickerId = "none" | "flame" | "bolt" | "crown" | "skull" | "wings";

export interface ScopeDef {
  id: ScopeId;
  name: string;
  fa: string;
  /** multiplies the weapon's scoped field of view: <1 = more zoom */
  zoom: number;
  /** multiplies recoil: a heavier optic steadies the rifle a little */
  steady: number;
  color: string;
  /** short label shown on the gun */
  tag: string;
}

export const SCOPES: ScopeDef[] = [
  { id: "iron", name: "Iron sights", fa: "درجه‌های آهنی", zoom: 1.5, steady: 1.06, color: "#cbd5e1", tag: "IRON" },
  { id: "red", name: "Red dot", fa: "دات قرمز", zoom: 1.18, steady: 1.0, color: "#f87171", tag: "DOT" },
  { id: "x4", name: "4× Marksman", fa: "۴ برابر", zoom: 1.0, steady: 0.97, color: "#7dd3fc", tag: "4×" },
  { id: "x8", name: "8× Sniper", fa: "۸ برابر", zoom: 0.76, steady: 0.94, color: "#a78bfa", tag: "8×" },
  { id: "thermal", name: "Thermal 12×", fa: "حرارتی ۱۲×", zoom: 0.58, steady: 0.9, color: "#fb923c", tag: "THM" },
];

export interface CharmDef {
  id: CharmId;
  name: string;
  fa: string;
  color: string;
  color2: string;
}
export const CHARMS: CharmDef[] = [
  { id: "none", name: "No charm", fa: "بدون اویز", color: "#64748b", color2: "#334155" },
  { id: "raven", name: "Obsidian raven", fa: "کلاغ ابسیدین", color: "#38bdf8", color2: "#0b1622" },
  { id: "medal", name: "Gold medal", fa: "مدال طلا", color: "#fbbf24", color2: "#7c4a06" },
  { id: "gem", name: "Void gem", fa: "جم تهی", color: "#c084fc", color2: "#4c1d95" },
  { id: "dogtag", name: "Dog tag", fa: "پلاک سگ", color: "#e2e8f0", color2: "#64748b" },
];

export interface StickerDef {
  id: StickerId;
  name: string;
  fa: string;
  color: string;
  color2: string;
}
export const STICKERS: StickerDef[] = [
  { id: "none", name: "No sticker", fa: "بدون استیکر", color: "#64748b", color2: "#334155" },
  { id: "flame", name: "Flame", fa: "شعله", color: "#fb923c", color2: "#b91c1c" },
  { id: "bolt", name: "Voltage", fa: "ولتاژ", color: "#fde047", color2: "#a16207" },
  { id: "crown", name: "Crown", fa: "تاج", color: "#fcd34d", color2: "#92400e" },
  { id: "skull", name: "Skull", fa: "جمجمه", color: "#f8fafc", color2: "#475569" },
  { id: "wings", name: "Wings", fa: "بال‌ها", color: "#7dd3fc", color2: "#1e40af" },
];

export interface AttachmentSet {
  scope: ScopeId;
  charm: CharmId;
  sticker: StickerId;
}

export const DEFAULT_ATTACH: AttachmentSet = { scope: "x4", charm: "none", sticker: "none" };

export const getScope = (id: string | undefined): ScopeDef => SCOPES.find((s) => s.id === id) ?? SCOPES[2];
export const getCharm = (id: string | undefined): CharmDef => CHARMS.find((c) => c.id === id) ?? CHARMS[0];
export const getSticker = (id: string | undefined): StickerDef => STICKERS.find((s) => s.id === id) ?? STICKERS[0];

/** what is bolted to this rifle right now */
export function attachmentsOf(map: Record<string, AttachmentSet> | undefined, weaponId: string): AttachmentSet {
  const a = map?.[weaponId];
  if (!a) return DEFAULT_ATTACH;
  return {
    scope: (SCOPES.some((s) => s.id === a.scope) ? a.scope : DEFAULT_ATTACH.scope) as ScopeId,
    charm: (CHARMS.some((c) => c.id === a.charm) ? a.charm : "none") as CharmId,
    sticker: (STICKERS.some((s) => s.id === a.sticker) ? a.sticker : "none") as StickerId,
  };
}

/** same thing but tolerant of junk coming back from an old save */
export function sanitizeAttachments(raw: unknown): Record<string, AttachmentSet> {
  const out: Record<string, AttachmentSet> = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== "object") continue;
    const a = v as Partial<AttachmentSet>;
    out[k] = attachmentsOf({ x: { ...DEFAULT_ATTACH, ...a } }, "x");
  }
  return out;
}
