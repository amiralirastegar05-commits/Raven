/** every match type the game knows about */

export type MatchMode = "ffa" | "tdm" | "br" | "zombie" | "point" | "bounty";

export interface ModeDef {
  id: MatchMode | string;
  /** playable right now? otherwise it is a "coming soon" card */
  live: boolean;
  name: string;
  fa: string;
  icon: string;
  color: string;
  desc: string;
  faDesc: string;
  /** short rule line under the title */
  rule: string;
  faRule: string;
}

export const MODES: ModeDef[] = [
  {
    id: "ffa", live: true, name: "Free For All", fa: "همه با همه", icon: "⚔️", color: "#fb923c",
    desc: "Everyone against everyone. Most kills when the clock runs out wins.",
    faDesc: "همه با همه. کسی که تا پایان وقت بیشترین کشته را دارد برنده است.",
    rule: "solo · most kills", faRule: "تکنفره · بیشترین کشته",
  },
  {
    id: "tdm", live: true, name: "Team Fight", fa: "مبارزه تیمی", icon: "🔵", color: "#38bdf8",
    desc: "Blue against red, evenly split. No friendly fire, first team to 50 kills wins.",
    faDesc: "آبی در برابر سرخ، تقسیم مساوی. شلیک به هم‌تیمی اثر ندارد؛ اولین تیم به ۵۰ کشته برنده است.",
    rule: "2 teams · 50 kills", faRule: "دو تیم · ۵۰ کشته",
  },
  {
    id: "br", live: true, name: "Battle Royale", fa: "بتل رویال", icon: "👑", color: "#f59e0b",
    desc: "One life each. The circle keeps shrinking — step back in or bleed out. Last one standing wins.",
    faDesc: "هر کس یک جان. دایره مدام کوچک می‌شود؛ برگرد داخل وگرنه خون می‌دهی. آخرین نفر برنده است.",
    rule: "one life · shrinking zone", faRule: "یک جان · دایره کوچک‌شونده",
  },
  {
    id: "zombie", live: true, name: "Zombie Waves", fa: "زامبی", icon: "☣️", color: "#84cc16",
    desc: "Endless waves of the undead rush you. Survive as many waves as you can.",
    faDesc: "موج‌های بی‌پایان زامبی به سمتت می‌آیند. هرچقدر می‌توانی بیشتر دوام بیاور.",
    rule: "waves · survive", faRule: "موج‌ها · بقا",
  },
  {
    id: "point", live: true, name: "Control Points", fa: "کنترل نقاط", icon: "🏳️", color: "#22d3ee",
    desc: "Three zones, one flag each. Hold more zones than the enemy to bank score.",
    faDesc: "سه نقطه؛ هر کس نقاط بیشتری را نگه دارد امتیاز می‌گیرد. اول به ۶۰ برنده است.",
    rule: "3 zones · first to 60", faRule: "سه نقطه · اول به ۶۰",
  },
  {
    id: "bounty", live: true, name: "Bounty Hunt", fa: "شکار جایزه", icon: "⭐", color: "#facc15",
    desc: "One opponent is the marked target. Take them down for a big coin bounty.",
    faDesc: "یکی از حریف‌ها هدف مشخص‌شده است. او را بزن تا جایزه بزرگ بگیری.",
    rule: "marked target · big coins", faRule: "هدف مشخص · سکه زیاد",
  },
  /* ---- the rest of the list, still on the bench ---- */
  {
    id: "bomb", live: false, name: "Bomb Defuse", fa: "بمب‌گذاری", icon: "💣", color: "#f43f5e",
    desc: "Attackers plant, defenders defuse. Two sites, two halves.", faDesc: "یک تیم بمب می‌گذارد، دیگری خنثی می‌کند.",
    rule: "coming soon", faRule: "به‌زودی",
  },
  {
    id: "rescue", live: false, name: "Search & Rescue", fa: "جستجو و نجات", icon: "🔍", color: "#a78bfa",
    desc: "Find and revive your downed team-mates before the enemy does.", faDesc: "هم‌تیمی‌های افتاده را پیدا و نجات بده.",
    rule: "coming soon", faRule: "به‌زودی",
  },
  {
    id: "speed", live: false, name: "Speed Run", fa: "مسابقه سرعت", icon: "⏱️", color: "#34d399",
    desc: "Checkpoint to checkpoint. Fastest route to the finish wins.", faDesc: "ایست به ایست؛ سریع‌ترین مسیر برنده است.",
    rule: "coming soon", faRule: "به‌زودی",
  },
  {
    id: "build", live: false, name: "Build & Defend", fa: "ساخت و دفاع", icon: "🔧", color: "#fbbf24",
    desc: "Raise a base, then hold it against the attackers.", faDesc: "پایگاه بساز و از آن دفاع کن.",
    rule: "coming soon", faRule: "به‌زودی",
  },
  {
    id: "deliver", live: false, name: "Team Delivery", fa: "تیم دار", icon: "💀", color: "#f87171",
    desc: "Grab the package and carry it home while the enemy hunts you.", faDesc: "بسته را بردار و به پایگاه برسان.",
    rule: "coming soon", faRule: "به‌زودی",
  },
  {
    id: "story", live: false, name: "Story Mode", fa: "حالت داستانی", icon: "📖", color: "#60a5fa",
    desc: "Missions, cutscenes and a campaign that keeps unlocking.", faDesc: "مرحله‌ها، داستان و کمپین.",
    rule: "coming soon", faRule: "به‌زودی",
  },
];

export const LIVE_MODES = MODES.filter((m) => m.live).map((m) => m.id as MatchMode);

export const getMode = (id?: string | null): ModeDef | undefined => MODES.find((m) => m.id === id);

/** do the bots take sides in this mode? */
export const isTdm = (m?: string | null) => m === "tdm";

/** every mode where dying ends your run instead of respawning you */
export const isLastStand = (m?: string | null) => m === "br" || m === "zombie";

export const asMode = (v: unknown): MatchMode => (typeof v === "string" && LIVE_MODES.includes(v as MatchMode) ? (v as MatchMode) : "ffa");
