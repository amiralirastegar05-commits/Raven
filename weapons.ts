/** Sniper rifle definitions. All of them kill in one shot — they differ in feel. */
export type WeaponId = "awm" | "rail" | "heavy" | "viper" | "nova" | "titan" | "havoc" | "ghost";
export type WeaponRarity = "Common" | "Rare" | "Epic" | "Legendary";

export interface WeaponDef {
  id: WeaponId;
  name: string;
  fa: string;
  tagline: string;
  taglineFa: string;
  /** seconds between shots */
  cooldown: number;
  /** field of view while scoped (smaller = more zoom) */
  scopeFov: number;
  /** recoil multiplier */
  recoil: number;
  accent: string;
  icon: string;
  /** shop price in coins (0 = free / starting kit) */
  price: number;
  rarity: WeaponRarity;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: "awm", icon: "🔫", name: "AWM-S", fa: "ای‌دبلیوام", tagline: "Balanced bolt-action", taglineFa: "بالانس‌شده",
    cooldown: 0.7, scopeFov: 14, recoil: 1, accent: "#6ad0ff", price: 0, rarity: "Common",
  },
  {
    id: "rail", icon: "⚡", name: "Ion Rail", fa: "یون ریل", tagline: "Fast cycle · deep zoom", taglineFa: "شلیک سریع · زوم عمیق",
    cooldown: 0.5, scopeFov: 10, recoil: 0.65, accent: "#7ef0ff", price: 0, rarity: "Common",
  },
  {
    id: "heavy", icon: "💥", name: "Heavy .50", fa: "هوی ۵۰", tagline: "Slow bolt · brutal kick", taglineFa: "کند · لگد شدید",
    cooldown: 0.98, scopeFov: 16, recoil: 1.4, accent: "#ffb12e", price: 0, rarity: "Common",
  },
  {
    id: "viper", icon: "🐍", name: "Viper DSR", fa: "وایپر", tagline: "Quick-scope · blazing cycle", taglineFa: "کوچک و تند · برای نبرد نزدیک",
    cooldown: 0.4, scopeFov: 19, recoil: 1.6, accent: "#34d399", price: 1600, rarity: "Rare",
  },
  {
    id: "nova", icon: "🌌", name: "Nova Lance", fa: "نووا لنس", tagline: "Extreme zoom · feather kick", taglineFa: "زوم بالا · لگد نرم",
    cooldown: 1.0, scopeFov: 7, recoil: 0.45, accent: "#a78bfa", price: 2900, rarity: "Epic",
  },
  {
    id: "titan", icon: "👑", name: "Titan Breaker", fa: "تایتان", tagline: "Premium all-round powerhouse", taglineFa: "قدرت همه‌کاره · سطح بالا",
    cooldown: 0.45, scopeFov: 11, recoil: 0.6, accent: "#f59e0b", price: 4500, rarity: "Legendary",
  },
  {
    // the close-quarters gun: it still kills in one bullet, but it kicks hard
    // and asks you to fight inside 40 m where its wide scope is no advantage
    id: "havoc", icon: "🔥", name: "Havoc AR", fa: "هاووک", tagline: "Assault rifle · brutal spray", taglineFa: "تفنگ تهاجمی · رگبار خشن",
    cooldown: 0.22, scopeFov: 26, recoil: 2.1, accent: "#fb7185", price: 2400, rarity: "Epic",
  },
  {
    id: "ghost", icon: "👻", name: "Ghost DMR", fa: "گوست", tagline: "Silent marksman · light kick", taglineFa: "تیرانداز بی‌صدا · لگد کم",
    cooldown: 0.58, scopeFov: 13, recoil: 0.75, accent: "#a3e635", price: 1200, rarity: "Rare",
  },
];

/** ranks used by the shop, cheapest first */
export const WEAPON_ORDER: WeaponId[] = WEAPONS.slice().sort((a, b) => a.price - b.price).map((w) => w.id);

/** weapons every player starts with */
export const FREE_WEAPONS: WeaponId[] = ["awm", "rail", "heavy"];

export const getWeapon = (id?: string | null): WeaponDef => WEAPONS.find((w) => w.id === id) || WEAPONS[0];

const clamp01 = (v: number) => Math.max(0.05, Math.min(1, v));

/** 0..1 values used by the shop bars */
export function weaponStats(w: WeaponDef) {
  return {
    // faster cycle = bigger bar
    cycle: clamp01((1.25 - w.cooldown) / 0.9),
    // smaller fov = bigger zoom = bigger bar
    zoom: clamp01((20 - w.scopeFov) / 13),
    // lower recoil = bigger bar
    stability: clamp01((1.85 - w.recoil) / 1.45),
  };
}
