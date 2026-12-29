/**
 * Emotes. A dance is a cosmetic animation the player owns and wears; it plays in
 * the lobby stage, in the match (third-person camera) and on the victory screen.
 */
export type DanceMove = "classic" | "robot" | "floss" | "spin" | "guitar" | "kick" | "moonwalk";

export interface DanceDef {
  id: DanceMove;
  name: string;
  fa: string;
  tagline: string;
  taglineFa: string;
  price: number;
  color: string;
  /** seconds of a full loop, used by the preview stage */
  loop: number;
}

export const DANCES: DanceDef[] = [
  { id: "classic", name: "Signature", fa: "امضای خودم", tagline: "The one everybody knows", taglineFa: "همان حرکت همیشگی", price: 0, color: "#38bdf8", loop: 4 },
  { id: "robot", name: "Robot", fa: "ربات", tagline: "Locked joints, metal groove", taglineFa: "مفصل‌های قفل‌شده", price: 22500, color: "#67e8f9", loop: 3.2 },
  { id: "floss", name: "Floss", fa: "فلاس", tagline: "Hips like a school bus", taglineFa: "چرخش کمر", price: 37500, color: "#f472b6", loop: 2.6 },
  { id: "moonwalk", name: "Moonwalk", fa: "مون‌واک", tagline: "Glide backwards forever", taglineFa: "سُر خوردن به عقب", price: 55000, color: "#c4b5fd", loop: 3 },
  { id: "spin", name: "Hurricane", fa: "گردباد", tagline: "Three hundred and sixty degrees of attitude", taglineFa: "چرخش کامل", price: 80000, color: "#fbbf24", loop: 2.4 },
  { id: "guitar", name: "Air Guitar", fa: "گیتار هوایی", tagline: "No strings attached", taglineFa: "گیتار خیالی", price: 112500, color: "#fb7185", loop: 3.4 },
  { id: "kick", name: "Dragon Kick", fa: "لگد اژدها", tagline: "Ends every match with a bang", taglineFa: "پایان با لگد", price: 150000, color: "#4ade80", loop: 2.2 },
];

export const DANCE_MAP: Record<string, DanceDef> = Object.fromEntries(DANCES.map((d) => [d.id, d]));
export const getDance = (id: string | undefined): DanceDef => DANCE_MAP[id || "classic"] || DANCES[0];
