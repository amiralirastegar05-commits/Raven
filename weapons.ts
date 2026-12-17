/** Sniper rifle definitions. All of them kill in one shot — they differ in feel. */
export type WeaponId = "awm" | "rail" | "heavy";

export interface WeaponDef {
  id: WeaponId;
  name: string;
  tagline: string;
  /** seconds between shots */
  cooldown: number;
  /** field of view while scoped (smaller = more zoom) */
  scopeFov: number;
  /** recoil multiplier */
  recoil: number;
  accent: string;
}

export const WEAPONS: WeaponDef[] = [
  { id: "awm", name: "AWM-S", tagline: "Balanced bolt-action", cooldown: 0.7, scopeFov: 14, recoil: 1, accent: "#6ad0ff" },
  { id: "rail", name: "Ion Rail", tagline: "Fast cycle · deep zoom", cooldown: 0.5, scopeFov: 10, recoil: 0.65, accent: "#7ef0ff" },
  { id: "heavy", name: "Heavy .50", tagline: "Slow bolt · brutal kick", cooldown: 0.98, scopeFov: 16, recoil: 1.4, accent: "#ffb12e" },
];

export const getWeapon = (id?: string | null): WeaponDef => WEAPONS.find((w) => w.id === id) || WEAPONS[0];
