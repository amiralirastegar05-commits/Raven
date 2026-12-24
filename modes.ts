/** every match type the game knows about */

export type MatchMode = "infection" | "extraction" | "melee" | "tournament" | "juggernaut" | "oneshot" | "cityz" | "lastsignal" | "ffa" | "tdm" | "br" | "zombie" | "point" | "bounty" | "bomb" | "rescue" | "speed" | "build" | "deliver" | "story" | "duel" | "blackout" | "survival" | "gungame" | "prop" | "range";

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
  {"id":"infection","name":"Infection","fa":"سرایت","map":"city","icon":"virus","color":"#a2ec45","faRule":"آخرین بازمانده","faDesc":"هر حذف یک نفر را آلوده می‌کند. تا پایان دوام بیاور یا تیم آلوده‌ها را به پیروزی برسان.","desc":"Each fallen survivor turns. Hold out or infect everyone.","live":true,"rule":"Each fallen survivor turns"},
  {"id":"extraction","name":"Extraction","fa":"عملیات خروج","map":"gulf","icon":"flag","color":"#ffb650","faRule":"۳ محموله و یک پرواز","faDesc":"سه کیف رمز را بردار و خودت را زنده به بالگرد برسان.","desc":"Recover three cases and reach the chopper alive.","live":true,"rule":"Recover three cases and reach the chopper alive"},
  {"id":"melee","name":"Cold Steel","fa":"نبرد تن‌به‌تن","map":"shipment","icon":"knife","color":"#e892ff","faRule":"فقط سلاح سرد","faDesc":"تیغه‌ات را در فروشگاه انتخاب کن و زودتر از همه به ۱۵ حذف برس.","desc":"Choose a blade. First to 15 melee kills.","live":true,"rule":"Choose a blade"},
  {"id":"tournament","name":"Tournament","fa":"جام شانزده","map":"shipment","icon":"trophy","color":"#ffca44","faRule":"۴ دوئل حذفی","faDesc":"از بین شانزده رقیب با چهار پیروزی پیاپی قهرمان شو. یک شکست و حذف.","desc":"Four sudden-death duels. One loss knocks you out.","live":true,"rule":"Four sudden-death duels"},
  {"id":"juggernaut","name":"Juggernaut","fa":"غول زرهی","map":"bunker3","icon":"shield","color":"#ff6947","faRule":"یک نفر در برابر همه","faDesc":"با زره سنگین قبل از تمام شدن جانت ۲۰ دشمن را حذف کن.","desc":"One suit of armour against everyone. Score 20 kills before you fall.","live":true,"rule":"One suit of armour against everyone"},
  {"id":"oneshot","name":"One Shot","fa":"تک‌گلوله","map":"arctic","icon":"scope","color":"#67dbff","faRule":"یک گلوله در خشاب","faDesc":"هر حذف یک گلوله می‌دهد. اگر خطا کردی از سلاح سرد کمک بگیر.","desc":"One bullet. Earn a round per kill or use your blade.","live":true,"rule":"One bullet"},
  {"id":"cityz","name":"City of the Dead","fa":"شهر مردگان","map":"neocity","icon":"virus","color":"#c694ff","faRule":"محاصره در شب","faDesc":"هفت موج زامبی در شهر مه‌گرفته و نبرد نهایی با غول آلوده.","desc":"Survive seven waves and a final mutant in the fog.","live":true,"rule":"Survive seven waves and a final mutant in the fog"},
  {"id":"lastsignal","name":"LAST SIGNAL","fa":"آخرین سیگنال","map":"island","icon":"radio","color":"#ff5147","faRule":"توفان سرخ و فرار","faDesc":"با ۹۹ رقیب فرود بیا. در تاریکی فرستندهٔ آزمایشگاه را روشن کن و از میان آلوده‌ها فرار کن.","desc":"Land with 99 rivals. Activate the lab transmitter and escape the red storm.","live":true,"rule":"Land with 99 rivals"},

  {id:"blackout",live:true,map:"neocity",name:"BLACKOUT",fa:"خاموشی  •  BLACKOUT",icon:"scope",color:"#72ffaf",rule:"Night raid · most kills",faRule:"نبرد شبانه · بیشترین حذف",desc:"The grid fails during combat. Switch between flashlight and night vision to hunt in the dark.",faDesc:"وسط نبرد برق قطع می‌شود. با چراغ‌قوه یا دید در شب دشمن‌ها را شکار کن."},
  {id:"gungame",live:true,map:"gulf",name:"Gun Game",fa:"نبرد سلاح‌ها",icon:"swords",color:"#ffb949",rule:"10 weapons · knife finish",faRule:"۱۰ سلاح · پایان با چاقو",desc:"Advance one weapon per elimination. Be first to get the final knife kill.",faDesc:"با هر حذف سلاح عوض می‌شود. زودتر از رقبا با چاقو به خط پایان برس."},
  {id:"survival",live:true,map:"subway",name:"Last Train",fa:"بقای زامبی",icon:"virus",color:"#ff6562",rule:"5 waves · bosses",faRule:"۵ موج · غول آخر",desc:"Hold off five waves. Armoured bosses hunt you in waves 3 and 5.",faDesc:"پنج موج را زنده بمان. موج سوم و پنجم با غول زره‌پوش روبه‌رو می‌شوی."},
  {id:"prop",live:true,map:"bunker3",name:"Hide & Seek",fa:"قایم‌باشک",icon:"search",color:"#32d8ff",rule:"Hide until time runs out",faRule:"تا پایان زمان پنهان بمان",desc:"Disguise yourself as scenery. Moving, firing and nearby hunters give you away.",faDesc:"به شکل وسایل دربیا و مخفی شو. حرکت، شلیک و نزدیکی شکارچی‌ها لوَت می‌دهد."},
  {id:"range",live:true,map:"arctic",name:"Firing Range",fa:"میدان تمرین",icon:"scope",color:"#f9b95d",rule:"Targets · no opposition",faRule:"بدون دشمن · تمرین هدف‌گیری",desc:"Track moving targets, practise your aim and compare hits against shots.",faDesc:"سیبل‌های متحرک را دنبال کن و ببین چند تیرت به هدف خورده."},
  {
    id: "ffa", live: true, map: "city", name: "Free For All", fa: "همه با همه", icon: "swords", color: "#fb923c",
    desc: "Everyone against everyone. Most kills when the clock runs out wins.",
    faDesc: "همه با همه. کسی که تا پایان وقت بیشترین کشته را دارد برنده است.",
    rule: "solo · most kills", faRule: "تکنفره · بیشترین کشته",
  },
  {
    id: "duel", live: true, map: "shipment", name: "Duel", fa: "دوئل", icon: "fist", color: "#e879f9",
    desc: "One on one, first to five eliminations. Train against one bot.",
    faDesc: "یک به یک، اولین نفر به پنج کشته. تمرین آفلاین با یک ربات.",
    rule: "1v1 · first to 5", faRule: "یک‌به‌یک · اول به ۵",
  },
  {
    id: "tdm", live: true, map: "harbor", name: "Team Fight", fa: "مبارزه تیمی", icon: "users", color: "#38bdf8",
    desc: "Blue against red, evenly split. No friendly fire, first team to 50 kills wins.",
    faDesc: "آبی در برابر سرخ، تقسیم مساوی. شلیک به هم‌تیمی اثر ندارد؛ اولین تیم به ۵۰ کشته برنده است.",
    rule: "2 teams · 50 kills", faRule: "دو تیم · ۵۰ کشته",
  },
  {
    id: "br", live: true, map: "island", name: "Battle Royale", fa: "بتل رویال", icon: "crown", color: "#f59e0b",
    desc: "Jump over Caspian Island, land with 99 bots and survive the last circle.",
    faDesc: "با ۹۹ ربات روی جزیرهٔ کاسپین فرود بیا و آخرین بازمانده باش.",
    rule:"100 entrants · last survivor",faRule:"۱۰۰ نفر · آخرین بازمانده",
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
    rule: "marked target · big RayCoins", faRule: "هدف مشخص · ری‌کوین زیاد",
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
    id: "story", live: true, map: "jungle", name: "Campaign", fa: "کمپین • آخرین پرواز", icon: "book", color: "#60a5fa",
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
export const isHorde = (m?: string | null) => m === "cityz" || m === "survival" || m === "zombie" || m === "build";

/** the modes that bring their own objective set instead of plain kill counting */
export const isObjective = (m?: string | null) =>
  isRoyale(m) || m === "zombie" || m === "point" || m === "bounty" || m === "bomb" || m === "rescue" || m === "speed" || m === "build" || m === "deliver" || m === "story";

/** every mode where dying ends your run instead of respawning you */
/** the published leaderboard ladders: duel, battle royale, free for all, team deathmatch and zombie */
export const BOARD_MODES = ["duel", "br", "ffa", "tdm", "zombie"] as const;

export const isLastStand = (m?: string | null) => isRoyale(m) || ["extraction","tournament","juggernaut","cityz"].includes(m||"") || m === "survival" || m === "prop" || m === "zombie";

export const asMode = (v: unknown): MatchMode => (typeof v === "string" && LIVE_MODES.includes(v as MatchMode) ? (v as MatchMode) : "ffa");

export function isRoyale(m?:string|null){return m==="br"||m==="lastsignal"}
