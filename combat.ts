/**
 * Damage rules — kept in one dependency-free place so they can be reasoned
 * about (and tested) without a renderer.
 *
 *  · a body shot does 100 and armor soaks it plate-first, so an armored
 *    opponent survives exactly one body shot and needs a second
 *  · a headshot and a grenade ignore armor completely
 */
export interface Soak {
  /** armor left after the hit */
  armor: number;
  /** damage that still reaches health */
  dmg: number;
  /** true when the plates absorbed something */
  hit: boolean;
}

export function soakArmor(armor: number, dmg: number, head: boolean, pierce: boolean): Soak {
  if (head || pierce || armor <= 0 || dmg <= 0) return { armor: Math.max(0, armor), dmg: Math.max(0, dmg), hit: false };
  const soaked = Math.min(armor, dmg);
  return { armor: Math.max(0, armor - soaked), dmg: Math.max(0, dmg - soaked), hit: soaked > 0 };
}

/** blast damage inside the grenade radius (1 at the centre, 0 at the rim) */
export function blastDamage(dist: number, radius: number): number {
  if (dist > radius) return 0;
  return Math.round(40 + 120 * (1 - Math.max(0, dist) / radius));
}
