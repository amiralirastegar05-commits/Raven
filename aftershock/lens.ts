/** Scope lens tints — purely cosmetic, saved with the rest of the settings. */
export interface LensDef {
  id: string;
  name: string;
  fa: string;
  /** crosshair + reticle colour */
  ink: string;
  /** tint that sits inside the lens */
  glass: string;
  /** outer vignette of the scope circle */
  rim: string;
}

export const LENSES: LensDef[] = [
  { id: "clear", name: "Clear", fa: "شفاف", ink: "#0b0b0b", glass: "rgba(220,240,255,0.10)", rim: "rgba(6,10,18,0.94)" },
  { id: "green", name: "Night vision", fa: "شب‌رو", ink: "#0a2a10", glass: "rgba(74,222,128,0.20)", rim: "rgba(4,22,10,0.95)" },
  { id: "amber", name: "Sunset", fa: "غروب", ink: "#2a1400", glass: "rgba(251,191,36,0.20)", rim: "rgba(28,14,2,0.94)" },
  { id: "cyan", name: "Frost", fa: "یخی", ink: "#04202e", glass: "rgba(56,189,248,0.20)", rim: "rgba(3,18,28,0.94)" },
  { id: "crimson", name: "Crimson", fa: "خونی", ink: "#2a0505", glass: "rgba(248,113,113,0.20)", rim: "rgba(24,4,4,0.94)" },
  { id: "violet", name: "Violet", fa: "بنفش", ink: "#150430", glass: "rgba(167,139,250,0.22)", rim: "rgba(12,4,26,0.94)" },
];

export const getLens = (id?: string | null): LensDef => LENSES.find((l) => l.id === id) || LENSES[0];
