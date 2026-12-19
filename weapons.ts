/** Sniper rifle definitions. All of them kill in one shot — they differ in feel. */
export type WeaponId = "awm" | "rail" | "heavy" | "viper" | "nova" | "titan" | "havoc" | "ghost" | "breacher" | "sidearm";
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
  /** body damage per pellet (default 100 = a sniper one-tap) */
  damage?: number;
  /** head damage per pellet (default 150) */
  headDamage?: number;
  /** pellets per trigger pull (default 1) */
  pellets?: number;
  /** hip-fire / shotgun cone in radians (default 0.022) */
  spread?: number;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: "awm", icon: "sniper", name: "AWM-S", fa: "ای‌دبلیوام", tagline: "Balanced bolt-action", taglineFa: "بالانس‌شده",
    cooldown: 0.7, scopeFov: 14, recoil: 1, accent: "#6ad0ff", price: 0, rarity: "Common",
  },
  {
    id: "rail", icon: "rifle", name: "Ion Rail", fa: "یون ریل", tagline: "Fast cycle · deep zoom", taglineFa: "شلیک سریع · زوم عمیق",
    cooldown: 0.5, scopeFov: 10, recoil: 0.65, accent: "#7ef0ff", price: 0, rarity: "Common",
  },
  {
    id: "heavy", icon: "sniper", name: "Heavy .50", fa: "هوی ۵۰", tagline: "Slow bolt · brutal kick", taglineFa: "کند · لگد شدید",
    cooldown: 0.98, scopeFov: 16, recoil: 1.4, accent: "#ffb12e", price: 0, rarity: "Common",
  },
  {
    id: "viper", icon: "sniper", name: "Viper DSR", fa: "وایپر", tagline: "Quick-scope · blazing cycle", taglineFa: "کوچک و تند · برای نبرد نزدیک",
    cooldown: 0.4, scopeFov: 19, recoil: 1.6, accent: "#34d399", price: 4200, rarity: "Rare",
  },
  {
    id: "nova", icon: "sniper", name: "Nova Lance", fa: "نووا لنس", tagline: "Extreme zoom · feather kick", taglineFa: "زوم بالا · لگد نرم",
    cooldown: 1.0, scopeFov: 7, recoil: 0.45, accent: "#a78bfa", price: 12000, rarity: "Epic",
  },
  {
    id: "titan", icon: "rifle", name: "Titan Breaker", fa: "تایتان", tagline: "Premium all-round powerhouse", taglineFa: "قدرت همه‌کاره · سطح بالا",
    cooldown: 0.45, scopeFov: 11, recoil: 0.6, accent: "#f59e0b", price: 20000, rarity: "Legendary",
  },
  {
    // the close-quarters gun: it still kills in one bullet, but it kicks hard
    // and asks you to fight inside 40 m where its wide scope is no advantage
    id: "havoc", icon: "rifle", name: "Havoc AR", fa: "هاووک", tagline: "Assault rifle · brutal spray", taglineFa: "تفنگ تهاجمی · رگبار خشن",
    cooldown: 0.22, scopeFov: 26, recoil: 2.1, accent: "#fb7185", price: 9500, rarity: "Epic",
  },
  {
    id: "ghost", icon: "rifle", name: "Ghost DMR", fa: "گوست", tagline: "Silent marksman · light kick", taglineFa: "تیرانداز بی‌صدا · لگد کم",
    cooldown: 0.58, scopeFov: 13, recoil: 0.75, accent: "#a3e635", price: 6200, rarity: "Rare",
  },
  {
    // close range: eight pellets, always in your pocket
    id: "breacher", icon: "shotgun", name: "Breacher 12g", fa: "شاتگان", tagline: "Eight pellets · clears a room", taglineFa: "هشت ساچمه · اتاق را پاک می‌کند",
    cooldown: 0.85, scopeFov: 38, recoil: 2.6, accent: "#fb923c", price: 3000, rarity: "Rare",
    pellets: 8, damage: 19, headDamage: 30, spread: 0.062,
  },
  {
    // the fallback everyone has: light, fast, three body shots or one clean head
    id: "sidearm", icon: "pistol", name: "Sidearm .45", fa: "کلت", tagline: "Light pistol · always with you", taglineFa: "کلت سبک · همیشه همراهش",
    cooldown: 0.3, scopeFov: 44, recoil: 0.85, accent: "#cbd5e1", price: 0, rarity: "Common",
    damage: 45, headDamage: 105, spread: 0.03,
  },
];

/** ranks used by the shop, cheapest first */
export const WEAPON_ORDER: WeaponId[] = WEAPONS.slice().sort((a, b) => a.price - b.price).map((w) => w.id);

/** weapons every player starts with */
export const FREE_WEAPONS: WeaponId[] = ["awm", "rail", "heavy", "sidearm"];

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
