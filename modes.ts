/** every match type the game knows about */

export type MatchMode = "ffa" | "tdm" | "br" | "zombie" | "point" | "bounty" | "bomb" | "rescue" | "speed" | "build" | "deliver" | "story" | "duel" | "range";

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
  /** map that suits this mode best (picking the mode suggests it) */
  map?: string;
}

export const MODES: ModeDef[] = [
  {
    id: "range", live: true, map: "range", name: "Training Range", fa: "میدان تمرین", icon: "target", color: "#22d3ee",
    desc: "Steel targets at known distances. Test every rifle, optic and grenade with unlimited ammo — nothing shoots back.",
    faDesc: "هدف‌های فولادی در فاصله‌های مشخص. هر تفنگ، اسکوپ و نارنجک را با مهمات بی‌نهایت تست کن؛ کسی به تو شلیک نمی‌کند.",
    rule: "practice · free ammo", faRule: "تمرین · مهمات آزاد",
  },
  {
    id: "ffa", live: true, map: "city", name: "Free For All", fa: "همه با همه", icon: "swords", color: "#fb923c",
    desc: "Everyone against everyone. Most kills when the clock runs out wins.",
    faDesc: "همه با همه. کسی که تا پایان وقت بیشترین کشته را دارد برنده است.",
    rule: "solo · most kills", faRule: "تکنفره · بیشترین کشته",
  },
  {
    id: "duel", live: true, map: "shipment", name: "Duel", fa: "دوئل", icon: "fist", color: "#e879f9",
    desc: "One on one, first to five eliminations. Works solo against a rival or online against a friend.",
    faDesc: "یک به یک، اولین نفر به پنج کشته. آفلاین با یک حریف یا آنلاین با دوستت.",
    rule: "1v1 · first to 5", faRule: "یک‌به‌یک · اول به ۵",
  },
  {
    id: "tdm", live: true, map: "harbor", name: "Team Fight", fa: "مبارزه تیمی", icon: "users", color: "#38bdf8",
    desc: "Blue against red, evenly split. No friendly fire, first team to 50 kills wins.",
    faDesc: "آبی در برابر سرخ، تقسیم مساوی. شلیک به هم‌تیمی اثر ندارد؛ اولین تیم به ۵۰ کشته برنده است.",
    rule: "2 teams · 50 kills", faRule: "دو تیم · ۵۰ کشته",
  },
  {
    id: "br", live: true, map: "desert", name: "Battle Royale", fa: "بتل رویال", icon: "crown", color: "#f59e0b",
    desc: "One life each. The circle keeps shrinking — step back in or bleed out. Last one standing wins.",
    faDesc: "هر کس یک جان. دایره مدام کوچک می‌شود؛ برگرد داخل وگرنه خون می‌دهی. آخرین نفر برنده است.",
    rule: "one life · shrinking zone", faRule: "یک جان · دایره کوچک‌شونده",
  },
  {
    id: "zombie", live: true, map: "industrial", name: "Zombie Waves", fa: "زامبی", icon: "virus", color: "#84cc16",
    desc: "Endless waves of the undead rush you. Survive as many waves as you can.",
    faDesc: "موج‌های بی‌پایان زامبی به سمتت می‌آیند. هرچقدر می‌توانی بیشتر دوام بیاور.",
    rule: "waves · survive", faRule: "موج‌ها · بقا",
  },
  {
    id: "point", live: true, map: "citadel", name: "Control Points", fa: "کنترل نقاط", icon: "flag", color: "#22d3ee",
    desc: "Three zones, one flag each. Hold more zones than the enemy to bank score.",
    faDesc: "سه نقطه؛ هر کس نقاط بیشتری را نگه دارد امتیاز می‌گیرد. اول به ۶۰ برنده است.",
    rule: "3 zones · first to 60", faRule: "سه نقطه · اول به ۶۰",
  },
  {
    id: "bounty", live: true, map: "city", name: "Bounty Hunt", fa: "شکار جایزه", icon: "star", color: "#facc15",
    desc: "One opponent is the marked target. Take them down for a big coin bounty.",
    faDesc: "یکی از حریف‌ها هدف مشخص‌شده است. او را بزن تا جایزه بزرگ بگیری.",
    rule: "marked target · big coins", faRule: "هدف مشخص · سکه زیاد",
  },
  {
    id: "bomb", live: true, map: "vault", name: "Bomb Defuse", fa: "بمب‌گذاری", icon: "bomb", color: "#f43f5e",
    desc: "Stand on the site to plant, then hold the fuse. The enemy will rush in to cut it.",
    faDesc: "روی سایت بایست تا بمب کار بگذاری، بعد تا انفجار نگهش دار. دشمن برای خنثی‌سازی می‌آید.",
    rule: "plant · 45s fuse", faRule: "کارگذاری · فیوز ۴۵ ثانیه",
  },
  {
    id: "rescue", live: true, map: "villa", name: "Search & Rescue", fa: "جستجو و نجات", icon: "search", color: "#a78bfa",
    desc: "Three of your people are down in the open. Reach each one and get them back on their feet.",
    faDesc: "سه نفر از هم‌تیمی‌ها افتاده‌اند. به هر کدام برس و نجاتشان بده.",
    rule: "revive 3 · team", faRule: "نجات ۳ نفر · تیمی",
  },
  {
    id: "speed", live: true, map: "circuit", name: "Speed Run", fa: "مسابقه سرعت", icon: "clock", color: "#34d399",
    desc: "Five checkpoints in a row. Cut the fastest line while the enemy shoots at you.",
    faDesc: "پنج ایست پشت سر هم. سریع‌ترین مسیر را برو، در حالی که دشمن شلیک می‌کند.",
    rule: "5 checkpoints · time", faRule: "۵ ایست · زمان",
  },
  {
    id: "build", live: true, map: "industrial", name: "Build & Defend", fa: "ساخت و دفاع", icon: "wrench", color: "#fbbf24",
    desc: "Your reactor is the target. Scavenge from kills to repair it and survive four waves.",
    faDesc: "راکتور تو هدف است. از کشته‌ها قطعه جمع کن، تعمیرش کن و چهار موج را دوام بیار.",
    rule: "defend core · 4 waves", faRule: "دفاع از هسته · ۴ موج",
  },
  {
    id: "deliver", live: true, map: "circuit", name: "Team Delivery", fa: "تحویل تیمی", icon: "package", color: "#f87171",
    desc: "Grab the package in the middle and carry it home three times before the clock runs out.",
    faDesc: "بسته وسط نقشه را بردار و سه بار به پایگاه برسان.",
    rule: "carry 3 · team", faRule: "۳ تحویل · تیمی",
  },
  {
    id: "story", live: true, map: "jungle", name: "Story Mode", fa: "حالت داستانی", icon: "book", color: "#60a5fa",
    desc: "Three linked missions: clear the squad, reach the extraction, then hold out until the bird lands.",
    faDesc: "سه مأموریت زنجیره‌ای: پاکسازی، رسیدن به نقطه خروج و مقاومت تا رسیدن بالگرد.",
    rule: "3 missions", faRule: "۳ مأموریت",
  },
];

export const LIVE_MODES = MODES.filter((m) => m.live).map((m) => m.id as MatchMode);

export const getMode = (id?: string | null): ModeDef | undefined => MODES.find((m) => m.id === id);

/** do the bots take sides in this mode? */
export const isTdm = (m?: string | null) => m === "tdm";

/** modes where the bots are split into two real teams */
export const isTeamMode = (m?: string | null) => m === "tdm" || m === "bomb" || m === "rescue" || m === "deliver";

/** modes where the enemies are a mindless horde */
export const isHorde = (m?: string | null) => m === "zombie" || m === "build";

/** the modes that bring their own objective set instead of plain kill counting */
export const isObjective = (m?: string | null) =>
  m === "br" || m === "zombie" || m === "point" || m === "bounty" || m === "bomb" || m === "rescue" || m === "speed" || m === "build" || m === "deliver" || m === "story";

/** every mode where dying ends your run instead of respawning you */
export const isLastStand = (m?: string | null) => m === "br" || m === "zombie";

export const asMode = (v: unknown): MatchMode => (typeof v === "string" && LIVE_MODES.includes(v as MatchMode) ? (v as MatchMode) : "ffa");
