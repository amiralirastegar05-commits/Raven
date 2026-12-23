/** Team Deathmatch helpers — two teams, blue and red, split evenly. */
export type { MatchMode } from "./modes";
import { isTdm as isTdmMode } from "./modes";

export interface TeamDef {
  id: number;
  name: string;
  fa: string;
  color: string;
  soft: string;
}

export const TEAMS: TeamDef[] = [
  { id: 0, name: "BLUE", fa: "آبی", color: "#38bdf8", soft: "rgba(56,189,248,0.22)" },
  { id: 1, name: "RED", fa: "قرمز", color: "#f87171", soft: "rgba(248,113,113,0.22)" },
];

export const teamOf = (id: number): TeamDef => TEAMS[id === 1 ? 1 : 0];

/** first team to this many kills ends the match early (time limit still applies) */
export const TEAM_SCORE_LIMIT = 50;

export const isTdm = (mode?: string | null): boolean => isTdmMode(mode);
