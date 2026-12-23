/* ------------------------------------------------------------------ */
/* worn gear: hat, mask and backpack — independent of the skin          */
/* ------------------------------------------------------------------ */
export type HatId = "none" | "cap" | "helmet" | "crown" | "astro" | "kabuto" | "tricorn";
export type MaskId = "none" | "balaclava" | "visor" | "gas";
export type PackId = "none" | "backpack" | "radio" | "cape";

export interface Cosmetics {
  hat: HatId;
  mask: MaskId;
  pack: PackId;
}

export const DEFAULT_COS: Cosmetics = { hat: "none", mask: "none", pack: "none" };

export interface CosOption<T extends string> {
  id: T;
  name: string;
  fa: string;
}

export const HATS: CosOption<HatId>[] = [
  { id: "none", name: "No hat", fa: "بدون کلاه" },
  { id: "cap", name: "Field cap", fa: "کلاه سربازی" },
  { id: "helmet", name: "Combat helmet", fa: "کلاه‌خود رزمی" },
  { id: "crown", name: "Raven crown", fa: "تاج کلاغ" },
  { id: "astro", name: "Astro dome", fa: "کلاه فضانوردی" },
  { id: "kabuto", name: "Kabuto", fa: "کابوتو" },
  { id: "tricorn", name: "Tricorn", fa: "کلاه سه‌گوش" },
];

export const MASKS: CosOption<MaskId>[] = [
  { id: "none", name: "No mask", fa: "بدون ماسک" },
  { id: "balaclava", name: "Balaclava", fa: "بالاکلوا" },
  { id: "visor", name: "Tactical visor", fa: "وایزر تاکتیکی" },
  { id: "gas", name: "Gas mask", fa: "ماسک گاز" },
];

export const PACKS: CosOption<PackId>[] = [
  { id: "none", name: "No pack", fa: "بدون کوله" },
  { id: "backpack", name: "Assault pack", fa: "کوله تهاجمی" },
  { id: "radio", name: "Radio pack", fa: "کوله بی‌سیم" },
  { id: "cape", name: "Raven cape", fa: "شنل کلاغ" },
];

/** skin gear that these overlays replace, so nothing doubles up */
export const HAT_GEAR = ["helmet", "cap", "crown", "tricorn", "kabuto", "astro", "headband"];
export const PACK_GEAR = ["backpack", "cape"];

export function sanitizeCosmetics(raw: unknown): Cosmetics {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Cosmetics>;
  const pick = <T extends string>(list: CosOption<T>[], v: unknown, fallback: T): T =>
    (list.some((o) => o.id === v) ? (v as T) : fallback);
  return {
    hat: pick(HATS, r.hat, "none"),
    mask: pick(MASKS, r.mask, "none"),
    pack: pick(PACKS, r.pack, "none"),
  };
}
