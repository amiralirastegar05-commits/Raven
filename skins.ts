import type { WeaponId } from "./weapons";
export type FaceType =
  | "smile" | "angry" | "visor" | "robot" | "zombie" | "cool" | "mask" | "pirate" | "king"
  | "spider" | "skull" | "grin" | "beard" | "whiskers" | "hockey" | "iron";
export type HairStyle = "none" | "short" | "long" | "spiky" | "hood";
export type Gear = "helmet" | "antenna" | "tricorn" | "astro" | "kabuto" | "crown" | "headband" | "cape" | "cap" | "backpack";
export type Rarity = "Uncommon" | "Mythic" | "Common" | "Rare" | "Epic" | "Legendary";

/** what a character can actually do in a match */
export type Ability = "slide" | "steady";

export interface SkinDef {
  id: string;
  name: string;
  /** persian name */
  fa?: string;
  /** short persian flavour line for the shop card */
  faTag?: string;
  price: number;
  /** the same skin bought with diamonds */
  gem?: number;
  rarity: Rarity;
  /** guest stars sit in the first row of the shop */
  featured?: boolean;
  /** card / character-theme gradient */
  theme?: [string, string];
  /** country patch drawn on the chest + shoulder */
  flag?: "ir" | "gb" | "br" | "pt" | null;
  /** real in-match perk */
  ability?: Ability;
  /** signature weapon: always equipped while this character is selected */
  gun?: WeaponId;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  shirt: string;
  accent: string;
  pants: string;
  shoes: string;
  face: FaceType;
  faceColor: string;
  gear: Gear[];
  gearColor: string;
  /** slimmer torso and legs for the female roster */
  build?: "male" | "female";
  /** data-url photo worn as the face of the personal skin */
  photo?: string;
  /** cache stamp: changes whenever the personal skin is edited */
  stamp?: string;
}

export const SKINS: SkinDef[] = [
  {
    id: "rookie", name: "Rookie", price: 0, rarity: "Common",
    skin: "#f1c9a0", hair: "#5a3a1e", hairStyle: "short", shirt: "#3b82f6", accent: "#93c5fd", pants: "#1e3a8a", shoes: "#1f2937",
    face: "smile", faceColor: "#3b82f6", gear: [], gearColor: "#3b82f6",
  },
  {"id":"arvand","fa":"اروند","name":"Arvand","faTag":"پاسدارِ دروازهٔ پارس","skin":"#dda477","hair":"#261a34","hairStyle":"none","shirt":"#523121","gearColor":"#e9a244","faceColor":"#2de8de","accent":"#2de8de","pants":"#233040","shoes":"#1a2028","face":"visor","gear":["helmet","cape"],"rarity":"Mythic","build":"male","price":0,"gem":0,"featured":true,"theme":["#2de8de","#523121"]},
  {"id":"lilac","fa":"یاس","name":"Lilac","faTag":"متخصص نفوذ","skin":"#dda477","hair":"#4c2161","hairStyle":"long","shirt":"#372450","gearColor":"#4b286d","faceColor":"#f777ff","accent":"#f777ff","pants":"#233040","shoes":"#1a2028","face":"cool","gear":["backpack"],"rarity":"Epic","build":"female","price":110000,"gem":280,"featured":true,"theme":["#f777ff","#372450"]},
  {"id":"thicket","fa":"بیشه","name":"Thicket","faTag":"کمین در برگ ها","skin":"#dda477","hair":"#261a34","hairStyle":"hood","shirt":"#34412c","gearColor":"#7b8839","faceColor":"#cbdf60","accent":"#cbdf60","pants":"#233040","shoes":"#1a2028","face":"mask","gear":["helmet","backpack"],"rarity":"Legendary","build":"male","price":360000,"gem":550,"featured":true,"theme":["#cbdf60","#34412c"]},
  {"id":"mono","fa":"تک‌چشم","name":"Mono","faTag":"دیده بان خودکار","skin":"#dda477","hair":"#261a34","hairStyle":"none","shirt":"#202739","gearColor":"#394356","faceColor":"#ff3834","accent":"#ff3834","pants":"#233040","shoes":"#1a2028","face":"robot","gear":["helmet","antenna"],"rarity":"Epic","build":"male","price":200000,"gem":380,"featured":true,"theme":["#ff3834","#202739"]},
  {"id":"alpine","fa":"کوهیار","name":"Alpine","faTag":"امداد در ارتفاع","skin":"#dda477","hair":"#261a34","hairStyle":"hood","shirt":"#c94720","gearColor":"#eae1d2","faceColor":"#ff981a","accent":"#ff981a","pants":"#233040","shoes":"#1a2028","face":"visor","gear":["helmet","backpack"],"rarity":"Rare","build":"male","price":68000,"gem":210,"featured":true,"theme":["#ff981a","#c94720"]},
  {"id":"nautilus","fa":"غواص","name":"Nautilus","faTag":"اعماق خلیج","skin":"#dda477","hair":"#261a34","hairStyle":"none","shirt":"#174659","gearColor":"#c68e49","faceColor":"#ffe67c","accent":"#ffe67c","pants":"#233040","shoes":"#1a2028","face":"robot","gear":["astro","backpack"],"rarity":"Legendary","build":"male","price":410000,"gem":590,"featured":true,"theme":["#ffe67c","#174659"]},
  {"id":"salve","fa":"مرهم","name":"Salve","faTag":"پزشک میدان","skin":"#dda477","hair":"#261a34","hairStyle":"long","shirt":"#e3ebfc","gearColor":"#f7f5e6","faceColor":"#2edccc","accent":"#2edccc","pants":"#233040","shoes":"#1a2028","face":"smile","gear":["cap"],"rarity":"Rare","build":"female","price":46000,"gem":180,"featured":true,"theme":["#2edccc","#e3ebfc"]},
  {"id":"maral","fa":"سردار","name":"Maral","faTag":"فرمانده گردان","skin":"#dda477","hair":"#261a34","hairStyle":"none","shirt":"#67513c","gearColor":"#40322b","faceColor":"#ffab43","accent":"#ffab43","pants":"#233040","shoes":"#1a2028","face":"beard","gear":["headband","backpack"],"rarity":"Epic","build":"male","price":140000,"gem":310,"featured":true,"theme":["#ffab43","#67513c"]},
  {"id":"yew","fa":"سروناز","name":"Yew","faTag":"کماندار جنگل","skin":"#dda477","hair":"#261a34","hairStyle":"hood","shirt":"#184738","gearColor":"#19574a","faceColor":"#e1b752","accent":"#e1b752","pants":"#233040","shoes":"#1a2028","face":"mask","gear":["cape"],"rarity":"Rare","build":"female","price":23000,"gem":140,"featured":true,"theme":["#e1b752","#184738"]},
  {"id":"plume","fa":"شهاب","name":"Plume","faTag":"نیزه سرخ","skin":"#dda477","hair":"#261a34","hairStyle":"none","shirt":"#54293a","gearColor":"#b43329","faceColor":"#ffb55d","accent":"#ffb55d","pants":"#233040","shoes":"#1a2028","face":"robot","gear":["helmet"],"rarity":"Legendary","build":"male","price":320000,"gem":520,"featured":true,"theme":["#ffb55d","#54293a"]},
  {"id":"darya","fa":"دریا","name":"Darya","faTag":"ملکهٔ آب","skin":"#dda477","hair":"#261a34","hairStyle":"long","shirt":"#173669","gearColor":"#e4b260","faceColor":"#5dcfff","accent":"#5dcfff","pants":"#233040","shoes":"#1a2028","face":"cool","gear":["crown","cape"],"rarity":"Legendary","build":"female","price":490000,"gem":650,"featured":true,"theme":["#5dcfff","#173669"]},
  {"id":"dune","fa":"شن‌باد","name":"Dune","faTag":"تک تیرانداز صحرا","skin":"#dda477","hair":"#261a34","hairStyle":"hood","shirt":"#967052","gearColor":"#e3bc8c","faceColor":"#f0d79f","accent":"#f0d79f","pants":"#233040","shoes":"#1a2028","face":"mask","gear":["headband"],"rarity":"Epic","build":"male","price":200000,"gem":380,"featured":true,"theme":["#f0d79f","#967052"]},
  {"id":"toxin","fa":"پادزهر","name":"Toxin","faTag":"یگان پاکسازی","skin":"#dda477","hair":"#261a34","hairStyle":"none","shirt":"#4d4a36","gearColor":"#f8ad21","faceColor":"#fde645","accent":"#fde645","pants":"#233040","shoes":"#1a2028","face":"visor","gear":["helmet","backpack"],"rarity":"Rare","build":"male","price":90000,"gem":240,"featured":true,"theme":["#fde645","#4d4a36"]},
  {"id":"agate","fa":"عقیق","name":"Agate","faTag":"شوالیه شکاف","skin":"#dda477","hair":"#261a34","hairStyle":"none","shirt":"#3d235e","gearColor":"#8243ba","faceColor":"#ea74ff","accent":"#ea74ff","pants":"#233040","shoes":"#1a2028","face":"robot","gear":["helmet","cape"],"rarity":"Mythic","build":"male","price":860000,"gem":910,"featured":true,"theme":["#ea74ff","#3d235e"]},
  {"id":"serac","fa":"یخچال","name":"Serac","faTag":"پادشاه قطب","skin":"#dda477","hair":"#261a34","hairStyle":"none","shirt":"#abcae6","gearColor":"#e4f3fc","faceColor":"#32caff","accent":"#32caff","pants":"#233040","shoes":"#1a2028","face":"visor","gear":["helmet","cape"],"rarity":"Mythic","build":"male","price":980000,"gem":980,"featured":true,"theme":["#32caff","#abcae6"]},
  { id:"glacier",name:"Glacier",fa:"یخ‌بان",faTag:"دیده‌بان ارتفاعات کاسپین",price: 0,gem: 0,rarity:"Rare",featured:true,
    theme:["#70e7ff","#0e284c"],skin:"#c29070",hair:"#182533",hairStyle:"none",shirt:"#cee4f2",accent:"#35caee",pants:"#344b65",shoes:"#172844",face:"visor",faceColor:"#143959",gear:["helmet","antenna","backpack"],gearColor:"#85b5d1"},
  { id:"flamewing",name:"Ember",fa:"شعله‌بال",faTag:"نگهبان آتش",price: 280000,gem: 480,rarity:"Epic",featured:true,
    theme:["#ff9837","#5e1813"],skin:"#c2977a",hair:"#283645",hairStyle:"none",shirt:"#353d4b",accent:"#ff7917",pants:"#241e25",shoes:"#342c2b",face:"robot",faceColor:"#ec5a12",gear:["helmet","cape","antenna"],gearColor:"#d8531f"},
  {"id":"novaops","name":"Volt","fa":"آذرخش","faTag":"نگهبان رعد","theme":["#40cbff","#192b4d"],"skin":"#d6a180","hair":"#326496","hairStyle":"none","shirt":"#192b4d","accent":"#40cbff","pants":"#19253a","shoes":"#0c1420","face":"visor","faceColor":"#40cbff","gear":["helmet","backpack"],"gearColor":"#326496","rarity":"Mythic","price":0,"gem":0,"featured":true,"build":"male"},
  {"id":"onyx","name":"Obsidian","fa":"ابسیدین","faTag":"سایهٔ آتشفشان","theme":["#ff5326","#25202b"],"skin":"#96634a","hair":"#401d28","hairStyle":"none","shirt":"#25202b","accent":"#ff5326","pants":"#19253a","shoes":"#0c1420","face":"mask","faceColor":"#ff5326","gear":["kabuto","cape"],"gearColor":"#401d28","rarity":"Mythic","price":740000,"gem":850,"featured":true,"build":"male"},
  {"id":"mako","name":"Mako","fa":"غواص","faTag":"تکاور دریا","theme":["#aafd52","#16324a"],"skin":"#f2c69d","hair":"#20434f","hairStyle":"none","shirt":"#16324a","accent":"#aafd52","pants":"#19253a","shoes":"#0c1420","face":"visor","faceColor":"#aafd52","gear":["astro","antenna"],"gearColor":"#20434f","rarity":"Rare","price":1200,"gem":110,"featured":true,"build":"male"},
  {"id":"solaris","name":"Solaris","fa":"خورشیدبان","faTag":"وارث آفتاب","theme":["#ffb635","#f4e6cd"],"skin":"#d6a180","hair":"#c99440","hairStyle":"long","shirt":"#f4e6cd","accent":"#ffb635","pants":"#19253a","shoes":"#0c1420","face":"iron","faceColor":"#ffb635","gear":["crown","backpack"],"gearColor":"#c99440","rarity":"Mythic","price":620000,"gem":780,"featured":true,"build":"female"},
  {"id":"lotus","name":"Lotus","fa":"نیلوفر","faTag":"تیغهٔ صورتی","theme":["#ff76aa","#722d52"],"skin":"#96634a","hair":"#df467a","hairStyle":"long","shirt":"#722d52","accent":"#ff76aa","pants":"#19253a","shoes":"#0c1420","face":"mask","faceColor":"#ff76aa","gear":["headband","cape"],"gearColor":"#df467a","rarity":"Epic","price":250000,"gem":450,"featured":true,"build":"female"},
  {"id":"forge","name":"Forge","fa":"آهنگر","faTag":"حافظ کوره","theme":["#ff8532","#393545"],"skin":"#f2c69d","hair":"#bf4e19","hairStyle":"none","shirt":"#393545","accent":"#ff8532","pants":"#19253a","shoes":"#0c1420","face":"robot","faceColor":"#ff8532","gear":["helmet","antenna"],"gearColor":"#bf4e19","rarity":"Epic","price":220000,"gem":410,"featured":true,"build":"male"},
  {"id":"striker","name":"Striker","fa":"شتاب","faTag":"قهرمان پیست","theme":["#ff4642","#ced6e5"],"skin":"#d6a180","hair":"#883342","hairStyle":"none","shirt":"#ced6e5","accent":"#ff4642","pants":"#19253a","shoes":"#0c1420","face":"visor","faceColor":"#ff4642","gear":["helmet","backpack"],"gearColor":"#883342","rarity":"Uncommon","price":120,"gem":60,"featured":true,"build":"male"},
  {"id":"pulse","name":"Pulse","fa":"پالس","faTag":"ردیاب دیجیتال","theme":["#52ffef","#0b4e5a"],"skin":"#96634a","hair":"#0c9dbe","hairStyle":"long","shirt":"#0b4e5a","accent":"#52ffef","pants":"#19253a","shoes":"#0c1420","face":"cool","faceColor":"#52ffef","gear":["antenna","antenna"],"gearColor":"#0c9dbe","rarity":"Legendary","price":540000,"gem":690,"featured":true,"build":"female"},
  {"id":"shale","name":"Shale","fa":"کوهستان","faTag":"تیرانداز کوهستان","theme":["#bec184","#485b41"],"skin":"#f2c69d","hair":"#2c3e29","hairStyle":"none","shirt":"#485b41","accent":"#bec184","pants":"#19253a","shoes":"#0c1420","face":"angry","faceColor":"#bec184","gear":["helmet","antenna"],"gearColor":"#2c3e29","rarity":"Uncommon","price":980,"gem":100,"featured":true,"build":"male"},
  {"id":"aurora","name":"Aurora","fa":"شفق قطبی","faTag":"نور قطبی","theme":["#6befff","#5960a7"],"skin":"#d6a180","hair":"#9d89fd","hairStyle":"long","shirt":"#5960a7","accent":"#6befff","pants":"#19253a","shoes":"#0c1420","face":"visor","faceColor":"#6befff","gear":["cape","backpack"],"gearColor":"#9d89fd","rarity":"Legendary","price":450000,"gem":620,"featured":true,"build":"female"},
  { id:"dusk",name:"Dusk",fa:"شفق",faTag:"سایه‌های اسکله",price: 580000,gem: 720,rarity:"Legendary",featured:true,
    theme:["#ca8bfa","#291e4f"],skin:"#a9785e",hair:"#251d38",hairStyle:"hood",shirt:"#443762",accent:"#b096ff",pants:"#282742",shoes:"#171326",face:"mask",faceColor:"#452d81",gear:["headband","backpack"],gearColor:"#9858ff", build:"female"},
  {
    id: "ninja", name: "Shadow Ninja", price: 2700, rarity: "Uncommon",
    skin: "#e8bf95", hair: "#111827", hairStyle: "hood", shirt: "#1f2937", accent: "#ef4444", pants: "#111827", shoes: "#0b0f19",
    face: "mask", faceColor: "#151a26", gear: ["headband"], gearColor: "#dc2626",
  },
  {
    id: "soldier", name: "Commando", price: 4800, rarity: "Uncommon",
    skin: "#d9a679", hair: "#3b2a1a", hairStyle: "none", shirt: "#566d3a", accent: "#3f4f2a", pants: "#4a5a30", shoes: "#2b2a22",
    face: "angry", faceColor: "#4d6b3a", gear: ["helmet", "backpack"], gearColor: "#4d6b3a",
  },
  {
    id: "zombie", name: "Zombie", price: 7200, rarity: "Rare",
    skin: "#7fae5d", hair: "#2f3d1f", hairStyle: "short", shirt: "#2a8f9e", accent: "#1d6572", pants: "#3a3a8a", shoes: "#222222",
    face: "zombie", faceColor: "#c0392b", gear: [], gearColor: "#2f3d1f",
  },
  {
    id: "robot", name: "Mecha-X", price: 9600, rarity: "Rare",
    skin: "#aeb7c2", hair: "#6b7280", hairStyle: "none", shirt: "#6b7280", accent: "#f97316", pants: "#374151", shoes: "#111827",
    face: "robot", faceColor: "#22e5ff", gear: ["antenna"], gearColor: "#f97316",
  },
  {
    id: "pirate", name: "Captain Redbeard", price: 14400, rarity: "Rare",
    skin: "#e0ac7e", hair: "#b3361b", hairStyle: "short", shirt: "#8b1d1d", accent: "#f5f5f4", pants: "#3b2a1a", shoes: "#1c1208",
    face: "pirate", faceColor: "#111111", gear: ["tricorn"], gearColor: "#1f1a17",
  },
  {
    id: "astro", name: "Astronaut", price: 20400, rarity: "Epic",
    skin: "#f1c9a0", hair: "#7c5a2e", hairStyle: "short", shirt: "#f3f4f6", accent: "#f97316", pants: "#e5e7eb", shoes: "#9ca3af",
    face: "smile", faceColor: "#f5c542", gear: ["astro", "backpack"], gearColor: "#f5c542",
  },
  {
    id: "samurai", name: "Cyber Samurai", price: 25500, rarity: "Epic",
    skin: "#d7a67e", hair: "#0b0b12", hairStyle: "short", shirt: "#6d28d9", accent: "#f0abfc", pants: "#1e1b4b", shoes: "#0b0b12",
    face: "visor", faceColor: "#ff2bd6", gear: ["kabuto"], gearColor: "#4c1d95",
  },
  {
    id: "frost", name: "Frost Knight", price: 33000, rarity: "Epic",
    skin: "#cfeaff", hair: "#f8fafc", hairStyle: "long", shirt: "#60a5fa", accent: "#dbeafe", pants: "#1e40af", shoes: "#1e293b",
    face: "angry", faceColor: "#7dd3fc", gear: ["crown", "cape"], gearColor: "#a5f3fc",
  },
  {
    id: "king", name: "Golden King", price: 54000, rarity: "Legendary",
    skin: "#f5cf9a", hair: "#fcd34d", hairStyle: "short", shirt: "#eab308", accent: "#fef08a", pants: "#7c2d12", shoes: "#451a03",
    face: "king", faceColor: "#fcd34d", gear: ["crown", "cape"], gearColor: "#fbbf24",
  },
  {
    id: "spectre", name: "Spectre", price: 42000, rarity: "Epic",
    skin: "#dfe9f5", hair: "#a5f3fc", hairStyle: "hood", shirt: "#0f766e", accent: "#5eead4", pants: "#0b1220", shoes: "#111827",
    face: "visor", faceColor: "#2dd4bf", gear: ["cape"], gearColor: "#14b8a6",
  },
  {
    id: "raider", name: "Desert Raider", price: 11400, rarity: "Rare",
    skin: "#c98f5b", hair: "#2b1a0f", hairStyle: "spiky", shirt: "#c2853f", accent: "#facc15", pants: "#7c5330", shoes: "#3f2d1c",
    face: "mask", faceColor: "#b45309", gear: ["headband", "backpack"], gearColor: "#b45309",
  },

  /* ---------------- season one: the two mains ---------------- */
  {
    // Lucía — redesigned: warm brown skin, long dark hair with a copper streak,
    // crimson jacket over a black top, ability = steadier aim
    id: "lucia",
    name: "Lucía", fa: "لوسیا", faTag: "قهرمان اصلی · نشانه‌گیری آرام", price: 10500, rarity: "Rare",
    theme: ["#f43f5e", "#4c0519"], ability: "steady",
    skin: "#d9a273", hair: "#1e1a26", hairStyle: "long", shirt: "#c81e3a", accent: "#fde68a", pants: "#2a2233", shoes: "#141019",
    face: "smile", faceColor: "#c81e3a", gear: ["headband"], gearColor: "#e11d48",
  },
  /* ---------------- guest stars (first row, premium) ---------------- */
  {
    id: "ghostf",
    gun: "ghost", name: "Ghost", fa: "گوست", faTag: "سُرخوردن طولانی", price: 660000, rarity: "Legendary", featured: true,
    theme: ["#0ea5e9", "#0b1220"], ability: "slide",
    skin: "#e8e6e1", hair: "#15181d", hairStyle: "none", shirt: "#1b1f27", accent: "#0ea5e9", pants: "#232833", shoes: "#0b0d10",
    face: "skull", faceColor: "#e8e6e1", gear: ["helmet"], gearColor: "#1b1f27",
  },
  {
    id: "legendir",
    gun: "titan", name: "Iranian Legend", fa: "افسانه ایرانی", faTag: "پرچم ایران · نسخه ویژه", price: 1800000, rarity: "Legendary", featured: true,
    theme: ["#22c55e", "#052e16"], flag: "ir", ability: "steady",
    skin: "#3a3f4a", hair: "#0b0d10", hairStyle: "none", shirt: "#12151b", accent: "#e11d48", pants: "#0f1218", shoes: "#05070a",
    face: "visor", faceColor: "#ef4444", gear: ["helmet", "cape"], gearColor: "#0b0d10",
  },
  {
    id: "spidey",
    gun: "viper", name: "Spider-Man", fa: "اسپایدرمن", faTag: "قهرمان محله", price: 1140000, rarity: "Legendary", featured: true,
    theme: ["#ef4444", "#1e3a8a"],
    skin: "#cf2f2f", hair: "#cf2f2f", hairStyle: "none", shirt: "#cf2f2f", accent: "#f8fafc", pants: "#1e3a8a", shoes: "#111827",
    face: "spider", faceColor: "#f8fafc", gear: [], gearColor: "#cf2f2f",
  },
  {
    id: "ironman",
    gun: "titan", name: "Iron Man", fa: "آیرون‌من", faTag: "زره طلایی", price: 1440000, rarity: "Legendary", featured: true,
    theme: ["#f59e0b", "#7c2d12"],
    skin: "#d4a017", hair: "#b8860b", hairStyle: "none", shirt: "#b91c1c", accent: "#fde68a", pants: "#b91c1c", shoes: "#7f1d1d",
    face: "iron", faceColor: "#fde68a", gear: [], gearColor: "#f59e0b",
  },
  {
    id: "chief",
    gun: "heavy", name: "Master Chief", fa: "مستر چیف", faTag: "زره اسپارتان", price: 1020000, rarity: "Legendary", featured: true,
    theme: ["#65a30d", "#1a2e05"],
    skin: "#8ea36a", hair: "#4d6b2f", hairStyle: "none", shirt: "#4d6b2f", accent: "#d9f99d", pants: "#3f5525", shoes: "#26331a",
    face: "visor", faceColor: "#fbbf24", gear: ["helmet", "backpack"], gearColor: "#4d6b2f",
  },
  {
    id: "wick",
    gun: "nova", name: "John Wick", fa: "جان ویک", faTag: "کت‌وشلوار · بیباک", price: 900000, rarity: "Legendary", featured: true,
    theme: ["#64748b", "#0f172a"],
    skin: "#e9c3a0", hair: "#1c1917", hairStyle: "short", shirt: "#1f2937", accent: "#94a3b8", pants: "#111827", shoes: "#0b0f19",
    face: "beard", faceColor: "#1c1917", gear: [], gearColor: "#111827",
  },
  {
    id: "kratos",
    gun: "heavy", name: "Kratos", fa: "کریتوس", faTag: "خشم اسپارتان", price: 960000, rarity: "Legendary", featured: true,
    theme: ["#dc2626", "#450a0a"],
    skin: "#e8ddd2", hair: "#f1f5f9", hairStyle: "short", shirt: "#6b7280", accent: "#dc2626", pants: "#3f3f46", shoes: "#27272a",
    face: "beard", faceColor: "#e11d48", gear: [], gearColor: "#dc2626",
  },
  {
    id: "joker",
    name: "Joker", fa: "جوکر", faTag: "لبخند همیشگی", price: 870000, rarity: "Legendary", featured: true,
    theme: ["#a855f7", "#2e1065"],
    skin: "#f5f0ea", hair: "#22c55e", hairStyle: "spiky", shirt: "#7c3aed", accent: "#22c55e", pants: "#4c1d95", shoes: "#1e1b4b",
    face: "grin", faceColor: "#a855f7", gear: [], gearColor: "#22c55e",
  },
  {
    id: "scorpion",
    gun: "rail", name: "Scorpion", fa: "اسکورپیون", faTag: "نینجای زرد", price: 840000, rarity: "Legendary", featured: true,
    theme: ["#eab308", "#422006"],
    skin: "#e8cfa0", hair: "#eab308", hairStyle: "hood", shirt: "#eab308", accent: "#111827", pants: "#111827", shoes: "#0b0d10",
    face: "mask", faceColor: "#111827", gear: ["headband"], gearColor: "#facc15",
  },
  {
    id: "naruto",
    gun: "viper", name: "Naruto", fa: "ناروتو", faTag: "نینجای نارنجی", price: 810000, rarity: "Legendary", featured: true,
    theme: ["#f97316", "#431407"],
    skin: "#f6c99a", hair: "#facc15", hairStyle: "spiky", shirt: "#f97316", accent: "#1e3a8a", pants: "#f97316", shoes: "#1e3a8a",
    face: "whiskers", faceColor: "#f97316", gear: ["headband"], gearColor: "#1e3a8a",
  },
  {
    id: "tracker",
    gun: "awm", name: "Urban Tracker", fa: "ردیاب شهری", faTag: "پرچم ایران · تک‌تیرانداز", price: 780000, rarity: "Legendary", featured: true,
    theme: ["#ec4899", "#500724"], flag: "ir", ability: "steady",
    skin: "#efc9a4", hair: "#8b5a2b", hairStyle: "long", shirt: "#111318", accent: "#ec4899", pants: "#0d0f14", shoes: "#05070a",
    face: "cool", faceColor: "#ec4899", gear: ["cap"], gearColor: "#111318",
  },
  {
    id: "cj",
    gun: "heavy", name: "CJ", fa: "سی‌جی", faTag: "خیابان‌های لس‌سانتوس", price: 600000, rarity: "Epic", featured: true,
    theme: ["#22c55e", "#0f2f18"],
    skin: "#8a5a3b", hair: "#141310", hairStyle: "short", shirt: "#e5e7eb", accent: "#1e3a8a", pants: "#1d4ed8", shoes: "#e5e7eb",
    face: "angry", faceColor: "#8a5a3b", gear: [], gearColor: "#1e3a8a",
  },
  {
    id: "jason",
    gun: "heavy", name: "Jason", fa: "جیسون", faTag: "ماسک هاکی", price: 630000, rarity: "Epic", featured: true,
    theme: ["#64748b", "#0b1220"],
    skin: "#c9c6bf", hair: "#2b2b2b", hairStyle: "none", shirt: "#3f4a3a", accent: "#8f8b82", pants: "#2f3a2c", shoes: "#1b1f1a",
    face: "hockey", faceColor: "#14161b", gear: [], gearColor: "#3f4a3a",
  },
  {
    id: "marsh",
    gun: "nova", name: "Marshmello", fa: "مارشملو", faTag: "دی‌جی نقاب‌دار", price: 615000, rarity: "Epic", featured: true,
    theme: ["#f8fafc", "#334155"],
    skin: "#f8fafc", hair: "#f8fafc", hairStyle: "none", shirt: "#f1f5f9", accent: "#0f172a", pants: "#e2e8f0", shoes: "#94a3b8",
    face: "grin", faceColor: "#0f172a", gear: ["helmet"], gearColor: "#f1f5f9",
  },
  {
    id: "pishro",
    gun: "viper", name: "Reza Pishro", fa: "رضا پیشرو", faTag: "رپ فارسی", price: 585000, rarity: "Epic", featured: true,
    theme: ["#facc15", "#1c1917"], flag: "ir",
    skin: "#d9a273", hair: "#141210", hairStyle: "short", shirt: "#14161b", accent: "#facc15", pants: "#1f232b", shoes: "#e5e7eb",
    face: "beard", faceColor: "#141210", gear: ["cap"], gearColor: "#14161b",
  },
  {
    id: "ronaldo",
    gun: "rail", name: "CR7", fa: "رونالدو", faTag: "شماره ۷", price: 780000, rarity: "Legendary", featured: true,
    theme: ["#16a34a", "#7f1d1d"], flag: "pt",
    skin: "#e0ab7e", hair: "#1c1917", hairStyle: "short", shirt: "#dc2626", accent: "#16a34a", pants: "#15803d", shoes: "#f8fafc",
    face: "smile", faceColor: "#dc2626", gear: [], gearColor: "#16a34a",
  },
  {
    id: "messi",
    gun: "nova", name: "Messi", fa: "مسی", faTag: "شماره ۱۰", price: 780000, rarity: "Legendary", featured: true,
    theme: ["#1d4ed8", "#7f1d1d"], flag: "br",
    skin: "#dfae83", hair: "#221a14", hairStyle: "short", shirt: "#1d4ed8", accent: "#dc2626", pants: "#1e40af", shoes: "#f8fafc",
    face: "beard", faceColor: "#221a14", gear: [], gearColor: "#dc2626",
  },

  /* ---------------- female roster ---------------- */
  {
    id: "lara", gun: "viper", name: "Lara", fa: "لارا", faTag: "کاوشگر معبد · پرش بلند", price: 900000, rarity: "Legendary", featured: true, build: "female",
    theme: ["#0d9488", "#3f2a12"], ability: "slide",
    skin: "#e8b48d", hair: "#3b2314", hairStyle: "long", shirt: "#0f766e", accent: "#fcd34d", pants: "#3f2a12", shoes: "#78350f",
    face: "cool", faceColor: "#0f766e", gear: ["backpack"], gearColor: "#92400e",
  },
  {
    id: "valkyrie", gun: "titan", name: "Valkyrie", fa: "والکیری", faTag: "دختر جنگ · نشانه‌گیری ثابت", price: 1260000, rarity: "Legendary", featured: true, build: "female",
    theme: ["#f59e0b", "#1e293b"], ability: "steady",
    skin: "#f3cfae", hair: "#f8d24a", hairStyle: "long", shirt: "#b45309", accent: "#fde68a", pants: "#1e293b", shoes: "#111827",
    face: "angry", faceColor: "#b45309", gear: ["headband"], gearColor: "#fbbf24",
  },
  {
    id: "nyx", gun: "rail", name: "Nyx", fa: "نیکس", faTag: "سایه‌ی شب · سُر طولانی", price: 750000, rarity: "Legendary", featured: true, build: "female",
    theme: ["#7c3aed", "#0b1020"], ability: "slide",
    skin: "#d8a98a", hair: "#1f1235", hairStyle: "long", shirt: "#3b0764", accent: "#a78bfa", pants: "#1e1136", shoes: "#0b1020",
    face: "mask", faceColor: "#7c3aed", gear: ["cape"], gearColor: "#4c1d95",
  },
  {
    id: "kira", gun: "awm", name: "Kira", fa: "کیرا", faTag: "تک‌تیرانداز سایبری", price: 1020000, rarity: "Legendary", featured: true, build: "female",
    theme: ["#06b6d4", "#0f172a"], ability: "steady",
    skin: "#eec7a9", hair: "#22d3ee", hairStyle: "long", shirt: "#0e7490", accent: "#67e8f9", pants: "#0f172a", shoes: "#082f49",
    face: "visor", faceColor: "#22d3ee", gear: ["headband"], gearColor: "#06b6d4",
  },
  {
    id: "zara", gun: "nova", name: "Zara", fa: "زارا", faTag: "تیرانداز صحرا", price: 645000, rarity: "Epic", featured: true, build: "female",
    theme: ["#d97706", "#78350f"], ability: "steady",
    skin: "#d9a373", hair: "#2b1a0f", hairStyle: "long", shirt: "#b45309", accent: "#fed7aa", pants: "#78350f", shoes: "#451a03",
    face: "smile", faceColor: "#b45309", gear: ["cap"], gearColor: "#92400e",
  },
  {
    id: "ravenqueen", gun: "heavy", name: "Raven Queen", fa: "ملکه کلاغ", faTag: "ملکه‌ی آسمان · ویژه", price: 1560000, rarity: "Legendary", featured: true, build: "female",
    theme: ["#6366f1", "#111827"], ability: "slide",
    skin: "#f2cfb6", hair: "#0f172a", hairStyle: "long", shirt: "#312e81", accent: "#c7d2fe", pants: "#111827", shoes: "#020617",
    face: "cool", faceColor: "#312e81", gear: ["crown"], gearColor: "#818cf8",
  },
  {
    id: "mia", name: "Mia", fa: "میا", faTag: "تازه‌کار اما سریع", price: 19500, rarity: "Rare", build: "female",
    theme: ["#f472b6", "#831843"],
    skin: "#f0c6a4", hair: "#7c2d12", hairStyle: "long", shirt: "#db2777", accent: "#fbcfe8", pants: "#831843", shoes: "#3f0b24",
    face: "smile", faceColor: "#db2777", gear: [], gearColor: "#f472b6",
  },
  {
    id: "sara", name: "Sara", fa: "سارا", faTag: "تک‌تیرانداز تیم", price: 28500, rarity: "Epic", build: "female",
    theme: ["#22d3ee", "#0e7490"],
    skin: "#e7b995", hair: "#111827", hairStyle: "long", shirt: "#0891b2", accent: "#a5f3fc", pants: "#164e63", shoes: "#0b1220",
    face: "cool", faceColor: "#0891b2", gear: ["headband"], gearColor: "#22d3ee",
  },

  /* ---------------- wave two: the movie & crime-saga faces ---------------- */
  {
    id: "batman",
    gun: "ghost", name: "Batman", fa: "بتمن", faTag: "شب‌گرد گاتهام · سُر طولانی",
    price: 1170000, rarity: "Legendary", featured: true, ability: "slide",
    theme: ["#64748b", "#020617"],
    skin: "#2a2f3a", hair: "#111827", hairStyle: "hood", shirt: "#20242e", accent: "#f5c542",
    pants: "#1b1f27", shoes: "#0b0f19",
    face: "mask", faceColor: "#111827", gear: ["cape", "helmet"], gearColor: "#171b24",
  },
  {
    id: "michael",
    gun: "viper", name: "Michael", fa: "مایکل", faTag: "دزد بانک بازنشسته",
    price: 1020000, rarity: "Legendary", featured: true, ability: "steady",
    theme: ["#a3b3c2", "#1f2937"],
    skin: "#e6bb95", hair: "#6b5b4a", hairStyle: "short", shirt: "#8f9aa6", accent: "#f8fafc",
    pants: "#3f5a80", shoes: "#1b1b1f",
    face: "beard", faceColor: "#4b3f33", gear: [], gearColor: "#8f9aa6",
  },
  {
    id: "franklin",
    gun: "rail", name: "Franklin", fa: "فرانکلین", faTag: "راننده‌ی خیابان",
    price: 990000, rarity: "Legendary", featured: true, ability: "steady",
    theme: ["#1e40af", "#0b1220"],
    skin: "#6f4a34", hair: "#141210", hairStyle: "short", shirt: "#1e3a8a", accent: "#f8fafc",
    pants: "#334155", shoes: "#0b0f19",
    face: "cool", faceColor: "#1e3a8a", gear: [], gearColor: "#1e3a8a",
  },
  {
    id: "trevor",
    gun: "heavy", name: "Trevor", fa: "تروور", faTag: "بی‌رحم و بی‌پروا",
    price: 960000, rarity: "Legendary", featured: true, ability: "slide",
    theme: ["#e8dcc0", "#3f2a14"],
    skin: "#e2b98f", hair: "#7c5a33", hairStyle: "short", shirt: "#f1ead7", accent: "#a3a3a3",
    pants: "#4b5563", shoes: "#e5e7eb",
    face: "beard", faceColor: "#8a6a45", gear: [], gearColor: "#f1ead7",
  },
  {
    id: "claude",
    name: "Claude", fa: "کلود", faTag: "سکوت خیابان‌های لیبرتی",
    price: 900000, rarity: "Legendary", featured: true, ability: "steady",
    theme: ["#334155", "#0b1220"],
    skin: "#e9c6a3", hair: "#1b1b1f", hairStyle: "short", shirt: "#1f2329", accent: "#475569",
    pants: "#3f5233", shoes: "#171a1f",
    face: "cool", faceColor: "#3f5233", gear: [], gearColor: "#1f2329",
  },
  {
    id: "tommy",
    gun: "nova", name: "Tommy", fa: "تامی", faTag: "سلطان ساحل وایس",
    price: 1080000, rarity: "Legendary", featured: true, ability: "slide",
    theme: ["#22d3ee", "#7e22ce"],
    skin: "#e5b58c", hair: "#2a2118", hairStyle: "short", shirt: "#2dd4bf", accent: "#f0abfc",
    pants: "#3b82f6", shoes: "#f8fafc",
    face: "smile", faceColor: "#2dd4bf", gear: [], gearColor: "#2dd4bf",
  },
  {
    id: "niko",
    gun: "titan", name: "Niko", fa: "نیکو", faTag: "کهنه‌سرباز بالکان",
    price: 930000, rarity: "Legendary", featured: true, ability: "steady",
    theme: ["#8b5e3c", "#1c1917"],
    skin: "#e3bd97", hair: "#2b2118", hairStyle: "short", shirt: "#7a5236", accent: "#d6d3d1",
    pants: "#3f5a80", shoes: "#1b1b1f",
    face: "beard", faceColor: "#3f2f22", gear: [], gearColor: "#7a5236",
  },
  {
    // the personal skin: every field is replaced by the player's own choices
    id: "custom", name: "My Skin", fa: "اسکین من", faTag: "طرح شخصی خودت", price: 0, rarity: "Epic",
    theme: ["#60a5fa", "#0b1220"],
    skin: "#e8b98f", hair: "#241a12", hairStyle: "short", shirt: "#2563eb", accent: "#f59e0b",
    pants: "#1e293b", shoes: "#111827",
    face: "smile", faceColor: "#2563eb", gear: [], gearColor: "#2563eb",
  },
];

export const CUSTOM_ID = "custom";

export interface CustomSkinCfg {
  photo: string;
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  accent: string;
}

/** the default look of the personal skin until the player paints it */
export const CUSTOM_DEFAULT: CustomSkinCfg = {
  photo: "",
  shirt: "#2563eb",
  pants: "#1e293b",
  skin: "#e8b98f",
  hair: "#241a12",
  accent: "#f59e0b",
};

export const SKIN_MAP: Record<string, SkinDef> = Object.fromEntries(SKINS.map((s) => [s.id, s]));
export const getSkin = (id: string) => SKIN_MAP[id] || SKINS[0];

export const RARITY_COLOR: Record<Rarity, string> = {
  Common: "#b9c8d2", Uncommon:"#69e1a2",Mythic:"#ff5168",
  Rare: "#38bdf8",
  Epic: "#c084fc",
  Legendary: "#ffa232",
};

/* ---------- country patch ---------- */
const FLAG_COLORS: Record<string, [string, string, string]> = {
  ir: ["#239f40", "#f8fafc", "#da0000"],
  gb: ["#012169", "#f8fafc", "#c8102e"],
  br: ["#009c3b", "#ffdf00", "#002776"],
  pt: ["#046a38", "#da291c", "#ffd700"],
};

/** three-band flag patch; `vertical` gives the Iranian / Portuguese style */
export function drawFlag(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, kind: string) {
  const c = FLAG_COLORS[kind];
  if (!c) return;
  if (kind === "ir" || kind === "pt") {
    const band = h / 3;
    ctx.fillStyle = c[0]; ctx.fillRect(x, y, w, band);
    ctx.fillStyle = c[1]; ctx.fillRect(x, y + band, w, band);
    ctx.fillStyle = c[2]; ctx.fillRect(x, y + band * 2, w, band);
    if (kind === "ir") {
      // little red emblem in the middle band
      ctx.fillStyle = "#da0000";
      const cx = x + w / 2, cy = y + h / 2, r = Math.max(1, Math.min(w, h) * 0.16);
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillRect(cx - r * 0.4, cy - r * 1.5, r * 0.8, r);
    }
  } else {
    const band = w / 3;
    ctx.fillStyle = c[0]; ctx.fillRect(x, y, band, h);
    ctx.fillStyle = c[1]; ctx.fillRect(x + band, y, band, h);
    ctx.fillStyle = c[2]; ctx.fillRect(x + band * 2, y, band, h);
  }
}

/* ---------- colour helpers ---------- */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  let r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  if (amt >= 0) {
    r += (255 - r) * amt;
    g += (255 - g) * amt;
    b += (255 - b) * amt;
  } else {
    r *= 1 + amt;
    g *= 1 + amt;
    b *= 1 + amt;
  }
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return "#" + h(r) + h(g) + h(b);
}

/* ---------- pixel-art face (shared by 3D head texture and 2D avatars) ---------- */
/* ---------- uploaded faces: decoded once per data url ---------- */
const photoImgs = new Map<string, HTMLImageElement>();
export function photoFor(url: string | undefined): HTMLImageElement | null {
  if (!url) return null;
  const hit = photoImgs.get(url);
  if (hit) return hit.complete && hit.naturalWidth ? hit : null;
  if (typeof Image === "undefined") return null;
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  photoImgs.set(url, img);
  return null;
}

export function drawFace(ctx: CanvasRenderingContext2D, S: number, s: SkinDef, withGear: boolean) {
  const p = S / 16;
  const R = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x * p), Math.round(y * p), Math.max(1, Math.round(w * p)), Math.max(1, Math.round(h * p)));
  };
  if(["glacier","flamewing"].includes(s.id)){
    const gold=s.id==="flamewing",base=gold?"#4b2821":"#688baa",e=gold?"#ba4a1a":"#bfddf9";
    R(0,0,16,16,"#111b2a");R(0,0,16,4,base);R(2,0,12,3,e);R(6,0,4,4,base);R(7,1,2,1,s.accent);
    R(1,6,14,4,gold?"#c73f09":"#06547b");R(2,6,12,2,gold?"#ffad22":"#00caff");R(3,6,4,1,"#ddfbff");
    R(7,9,2,1,"#111b2a");R(3,11,10,4,base);R(6,12,4,2,"#111b2a");R(7,12,2,.75,s.accent);
    R(0,10,2,4,base);R(14,10,2,4,base);return;
  }
  R(0, 0, 16, 16, s.skin);
  R(0, 14, 16, 2, shade(s.skin, -0.1));

  const shot = photoFor(s.photo);
  if (shot) {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(shot, Math.round(2 * p), Math.round(2.4 * p), Math.round(12 * p), Math.round(12 * p));
    ctx.imageSmoothingEnabled = false;
    if (withGear && s.gear.includes("headband")) R(0, 2.6, 16, 1.2, s.gearColor);
    return;
  }

  // hair / hood
  switch (s.hairStyle) {
    case "short":
      R(0, 0, 16, 3, s.hair);
      R(0, 3, 2, 3, s.hair);
      R(14, 3, 2, 3, s.hair);
      R(2, 3, 4, 1, s.hair);
      R(10, 3, 4, 1, s.hair);
      break;
    case "long":
      R(0, 0, 16, 3, s.hair);
      R(0, 3, 3, 12, s.hair);
      R(13, 3, 3, 12, s.hair);
      R(3, 3, 10, 1, s.hair);
      R(3, 4, 3, 1, s.hair);
      break;
    case "spiky":
      R(0, 0, 16, 3, s.hair);
      R(0, 3, 2, 2, s.hair);
      R(14, 3, 2, 2, s.hair);
      break;
    case "hood":
      R(0, 0, 16, 4, s.hair);
      R(0, 4, 3, 12, s.hair);
      R(13, 4, 3, 12, s.hair);
      R(3, 4, 10, 1, shade(s.hair, 0.12));
      break;
    default:
      break;
  }

  const eyes = (pupil = "#1b1b1f") => {
    R(3, 7, 3, 2, "#ffffff");
    R(10, 7, 3, 2, "#ffffff");
    R(4, 7, 2, 2, pupil);
    R(10, 7, 2, 2, pupil);
  };
  const brow = (c: string) => {
    R(3, 6, 3, 1, c);
    R(10, 6, 3, 1, c);
  };

  switch (s.face) {
    case "smile":
      eyes();
      brow(s.hair);
      R(5, 11, 6, 1, "#7a2a2a");
      R(4, 10, 1, 1, "#7a2a2a");
      R(11, 10, 1, 1, "#7a2a2a");
      R(2, 10, 2, 1, "#f0a0a0");
      R(12, 10, 2, 1, "#f0a0a0");
      break;
    case "angry":
      eyes(s.faceColor === "#7dd3fc" ? "#38bdf8" : "#1b1b1f");
      R(3, 5, 3, 1, "#1b1b1f");
      R(5, 6, 1, 1, "#1b1b1f");
      R(10, 5, 3, 1, "#1b1b1f");
      R(10, 6, 1, 1, "#1b1b1f");
      R(5, 11, 6, 1, "#4a1a1a");
      R(4, 12, 1, 1, "#4a1a1a");
      R(11, 12, 1, 1, "#4a1a1a");
      break;
    case "visor":
      R(2, 6, 12, 3, "#0b0b14");
      R(2, 6, 12, 3, s.faceColor);
      R(3, 6, 5, 1, shade(s.faceColor, 0.55));
      R(2, 8, 12, 1, shade(s.faceColor, -0.35));
      R(6, 11, 4, 1, "#5a2a2a");
      break;
    case "robot":
      R(3, 6, 4, 3, "#0b1220");
      R(9, 6, 4, 3, "#0b1220");
      R(4, 7, 2, 1, s.faceColor);
      R(10, 7, 2, 1, s.faceColor);
      R(3, 6, 4, 1, shade(s.faceColor, -0.2));
      R(9, 6, 4, 1, shade(s.faceColor, -0.2));
      R(4, 11, 8, 3, "#1f2937");
      for (let i = 0; i < 4; i++) R(5 + i * 2, 11, 1, 3, "#9ca3af");
      R(0, 0, 16, 1, "#7b8794");
      R(7, 2, 2, 2, s.faceColor);
      break;
    case "zombie":
      R(3, 6, 4, 4, "#e8ecd0");
      R(5, 7, 2, 2, s.faceColor);
      R(5, 7, 1, 1, "#220000");
      R(10, 7, 3, 2, "#1b1b1f");
      R(3, 5, 4, 1, "#3d5230");
      R(11, 2, 1, 5, "#5b3a3a");
      R(10, 3, 3, 1, "#5b3a3a");
      R(10, 5, 3, 1, "#5b3a3a");
      R(4, 11, 8, 2, "#2a0f0f");
      R(5, 11, 1, 1, "#e8ecd0");
      R(7, 11, 1, 1, "#e8ecd0");
      R(9, 11, 1, 1, "#e8ecd0");
      R(1, 12, 2, 2, "#5f8a45");
      break;
    case "cool":
      R(2, 6, 12, 3, "#0a0a0e");
      R(3, 6, 3, 1, "#59606e");
      R(9, 6, 3, 1, "#59606e");
      R(6, 11, 5, 1, "#6a2a2a");
      R(11, 10, 1, 1, "#6a2a2a");
      break;
    case "mask":
      R(0, 9, 16, 7, s.faceColor);
      R(0, 9, 16, 1, shade(s.faceColor, 0.2));
      R(5, 12, 6, 1, shade(s.faceColor, 0.12));
      R(3, 7, 3, 2, "#ffffff");
      R(10, 7, 3, 2, "#ffffff");
      R(4, 7, 2, 2, "#1b1b1f");
      R(10, 7, 2, 2, "#1b1b1f");
      R(3, 5, 4, 1, "#0b0b10");
      R(5, 6, 2, 1, "#0b0b10");
      R(9, 5, 4, 1, "#0b0b10");
      R(9, 6, 2, 1, "#0b0b10");
      break;
    case "pirate":
      eyes();
      R(1, 5, 14, 1, "#111111");
      R(2, 6, 5, 4, "#111111");
      R(10, 7, 3, 2, "#ffffff");
      R(10, 7, 2, 2, "#1b1b1f");
      R(10, 6, 3, 1, s.hair);
      R(2, 10, 12, 6, s.hair);
      R(5, 10, 6, 1, shade(s.hair, 0.2));
      R(6, 12, 4, 1, "#3a0d0d");
      break;
    case "king":
      eyes();
      brow(s.hair);
      R(3, 10, 10, 2, s.hair);
      R(5, 12, 6, 1, "#7a2a2a");
      R(5, 13, 6, 2, s.hair);
      break;
    case "spider":
      // full red mask with black webbing and two big white lenses
      R(0, 0, 16, 16, "#cf2f2f");
      for (let i = 0; i < 16; i += 4) {
        R(i, 0, 1, 16, "#8a1414");
        R(0, i, 16, 1, "#8a1414");
      }
      for (let i = 0; i < 16; i += 4) {
        R(i, 0, 16, 1, "#00000022");
      }
      R(2, 5, 5, 4, "#f8fafc");
      R(9, 5, 5, 4, "#f8fafc");
      R(2, 8, 5, 1, "#111318");
      R(9, 8, 5, 1, "#111318");
      R(4, 6, 2, 1, "#dfe7f5");
      R(10, 6, 2, 1, "#dfe7f5");
      break;
    case "skull":
      // black balaclava with a white skull mask
      R(0, 0, 16, 16, "#15181d");
      R(1, 2, 14, 11, "#e7e5df");
      R(1, 2, 14, 1, "#ffffff");
      R(3, 5, 3, 4, "#0b0d10");
      R(10, 5, 3, 4, "#0b0d10");
      R(7, 8, 2, 2, "#0b0d10");
      R(5, 11, 6, 1, "#0b0d10");
      R(4, 12, 8, 1, "#e7e5df");
      R(5, 13, 1, 2, "#e7e5df");
      R(7, 13, 2, 2, "#e7e5df");
      R(11, 13, 1, 2, "#e7e5df");
      R(0, 9, 1, 6, "#0b0d10");
      R(15, 9, 1, 6, "#0b0d10");
      break;
    case "grin":
      eyes();
      R(2, 8, 12, 1, "#111318");
      R(2, 9, 12, 3, "#f8fafc");
      for (let i = 2; i < 14; i += 2) R(i, 9, 1, 3, "#111318");
      R(2, 12, 12, 1, "#111318");
      R(0, 14, 16, 2, "#111318");
      break;
    case "beard":
      eyes();
      brow(s.hair);
      R(3, 9, 10, 1, s.hair);
      R(2, 10, 12, 5, s.hair);
      R(6, 11, 4, 2, "#5a2a2a");
      R(5, 10, 1, 1, shade(s.hair, 0.2));
      break;
    case "whiskers":
      eyes();
      brow(s.hair);
      R(5, 11, 6, 1, "#7a2a2a");
      for (let i = 0; i < 3; i++) {
        R(1, 10 + i, 3, 1, "#c98f6a");
        R(12, 10 + i, 3, 1, "#c98f6a");
      }
      R(7, 13, 2, 1, "#c98f6a");
      break;
    case "hockey":
      R(0, 0, 16, 16, "#c9c6bf");
      R(1, 1, 14, 14, "#ddd9d1");
      R(2, 3, 5, 3, "#14161b");
      R(9, 3, 5, 3, "#14161b");
      R(2, 3, 5, 1, "#3a3d45");
      R(9, 3, 5, 1, "#3a3d45");
      R(6, 8, 4, 3, "#a8a49a");
      R(4, 10, 1, 1, "#14161b");
      R(11, 10, 1, 1, "#14161b");
      R(3, 12, 10, 2, "#14161b");
      R(0, 15, 16, 1, "#8f8b82");
      break;
    case "iron":
      R(0, 0, 16, 16, "#8a6400");
      R(1, 1, 14, 14, "#f0c14b");
      R(1, 1, 14, 1, "#ffe9a8");
      R(3, 6, 4, 2, "#eaf7ff");
      R(9, 6, 4, 2, "#eaf7ff");
      R(3, 6, 4, 1, "#ffffff");
      R(9, 6, 4, 1, "#ffffff");
      R(6, 9, 4, 2, "#a8791a");
      R(5, 12, 6, 1, "#a8791a");
      R(0, 0, 1, 16, "#6e4f00");
      R(15, 0, 1, 16, "#6e4f00");
      break;
  }

  if (withGear) {
    for (const g of s.gear) {
      switch (g) {
        case "helmet":
          R(0, 0, 16, 5, s.gearColor);
          R(0, 5, 2, 6, s.gearColor);
          R(14, 5, 2, 6, s.gearColor);
          R(0, 4, 16, 1, shade(s.gearColor, -0.3));
          R(3, 1, 4, 1, shade(s.gearColor, 0.2));
          break;
        case "tricorn":
          R(0, 0, 16, 4, s.gearColor);
          R(0, 3, 16, 1, "#3a312a");
          R(6, 1, 4, 2, "#f5f5f4");
          break;
        case "astro":
          R(0, 0, 16, 2, "#f8fafc");
          R(0, 0, 2, 16, "#f8fafc");
          R(14, 0, 2, 16, "#f8fafc");
          R(0, 14, 16, 2, "#f8fafc");
          ctx.globalAlpha = 0.45;
          R(2, 3, 12, 10, s.gearColor);
          ctx.globalAlpha = 1;
          R(3, 4, 4, 1, "#fff6c9");
          break;
        case "kabuto":
          R(0, 0, 16, 4, s.gearColor);
          R(0, 4, 2, 5, s.gearColor);
          R(14, 4, 2, 5, s.gearColor);
          R(6, 0, 4, 3, "#f5c542");
          break;
        case "crown":
          R(1, 0, 14, 2, s.gearColor);
          for (let i = 0; i < 4; i++) R(2 + i * 4, 2, 2, 1, s.gearColor);
          R(7, 0, 2, 1, "#ef4444");
          break;
        case "headband":
          R(0, 3, 16, 2, s.gearColor);
          R(0, 3, 16, 1, shade(s.gearColor, 0.25));
          break;
        case "cap":
          R(0, 0, 16, 4, s.gearColor);
          break;
        default:
          break;
      }
    }
  }
}

/* ---------- flag badge image ---------- */
const flagCache = new Map<string, string>();
export function flagURL(kind: string): string {
  const hit = flagCache.get(kind);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 30;
  c.height = 20;
  const ctx = c.getContext("2d")!;
  drawFlag(ctx, 0, 0, 30, 20, kind);
  const url = c.toDataURL();
  flagCache.set(kind, url);
  return url;
}

/* ---------- 2D avatar images ---------- */
const faceCache = new Map<string, string>();
const bodyCache = new Map<string, string>();
const cacheKey = (s: SkinDef) => s.id + (s.stamp ? "|" + s.stamp : "");

export function faceURL(s: SkinDef): string {
  const hit = faceCache.get(cacheKey(s));
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  drawFace(ctx, 64, s, true);
  const url = c.toDataURL();
  faceCache.set(cacheKey(s), url);
  return url;
}

export function bodyURL(s: SkinDef): string {
  const hit = bodyCache.get(cacheKey(s));
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 104;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const R = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
  };
  if (s.gear.includes("cape")) {
    R(14, 26, 36, 46, shade(s.gearColor === "#a5f3fc" ? "#2563eb" : "#b91c1c", -0.1));
  }
  // legs
  R(16, 58, 16, 36, s.pants);
  R(32, 58, 16, 36, shade(s.pants, -0.12));
  R(16, 88, 16, 8, s.shoes);
  R(32, 88, 16, 8, s.shoes);
  // arms
  R(4, 28, 12, 30, s.shirt);
  R(48, 28, 12, 30, shade(s.shirt, -0.12));
  R(4, 50, 12, 10, s.skin);
  R(48, 50, 12, 10, shade(s.skin, -0.08));
  // torso
  R(16, 28, 32, 30, s.shirt);
  R(16, 28, 32, 4, shade(s.shirt, 0.15));
  R(16, 50, 32, 3, s.accent);
  R(28, 28, 8, 10, shade(s.shirt, -0.08));
  if (s.flag) drawFlag(ctx, 41, 31, 6, 4, s.flag);
  // head
  ctx.save();
  ctx.translate(16, 2);
  drawFace(ctx, 32, s, true);
  ctx.restore();
  if (s.gear.includes("antenna")) {
    R(31, -0, 2, 2, s.gearColor);
  }
  const url = c.toDataURL();
  bodyCache.set(cacheKey(s), url);
  return url;
}

/* ------------------------------------------------------------------ */
/* the player's own skin                                               */
/* ------------------------------------------------------------------ */
/** rewrites the `custom` roster entry in place; call it on load and on every edit */
export function setCustomSkin(cfg: CustomSkinCfg) {
  const c = SKIN_MAP[CUSTOM_ID];
  if (!c) return;
  c.skin = cfg.skin;
  c.hair = cfg.hair;
  c.shirt = cfg.shirt;
  c.pants = cfg.pants;
  c.accent = cfg.accent;
  c.shoes = shade(cfg.pants, -0.35);
  c.gearColor = cfg.accent;
  c.faceColor = cfg.shirt;
  c.photo = cfg.photo;
  c.theme = [cfg.accent, "#0b1220"];
  // bumping the stamp throws every cached face / body / texture away
  c.stamp = (cfg.photo ? cfg.photo.slice(-12) : "") + cfg.shirt + cfg.pants + cfg.skin + cfg.hair + cfg.accent;
  // the photo needs a moment to decode: refresh the caches once it has
  if (cfg.photo) {
    const img = new Image();
    img.onload = () => {
      faceCache.clear();
      bodyCache.clear();
      if (typeof window !== "undefined") window.dispatchEvent(new Event("raven:skin"));
    };
    img.src = cfg.photo;
  }
  faceCache.clear();
  bodyCache.clear();
}
