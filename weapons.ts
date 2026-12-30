/** Sniper rifle definitions. All of them kill in one shot — they differ in feel. */
export type WeaponId = "atlas" | "seer" | "sirocco" | "reef" | "cinder" | "prism" | "snowfall" | "rukh" | "lotusx" | "harrier" | "comet" | "dynamo" | "umbra" | "zenith" | "surge" | "karambit" | "balisong" | "sabre" | "katana" | "axe" | "machete" | "hammer" | "knuckle" | "rift" | "trident" | "lynx" | "solstice" | "awm" | "rail" | "heavy" | "viper" | "nova" | "titan" | "ghost" | "falcon" | "tundra" | "drake" | "knife" | "smg" | "ar" | "sg" | "pistol";
export type WeaponRarity = "Mythic" | "Uncommon" | "Common" | "Rare" | "Epic" | "Legendary";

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
  /** the same gun bought with diamonds */
  gem?: number;
  rarity: WeaponRarity;
  /** body damage per pellet (default 100 = a sniper one-tap) */
  damage?: number;
  /** head damage per pellet (default 150) */
  headDamage?: number;
  /** pellets per trigger pull (default 1) */
  pellets?: number;
  /** hip-fire / shotgun cone in radians (default 0.022) */
  spread?: number;
  /** rounds in a full magazine */
  mag: number;
  /** spare rounds off the body at the start of a match */
  reserve: number;
  /** seconds to seat a fresh magazine */
  reload: number;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: "awm", icon: "sniper", name: "AWM-S", fa: "ای‌دبلیوام", tagline: "Balanced bolt-action", taglineFa: "بالانس‌شده",
    cooldown: 0.7, scopeFov: 14, recoil: 1, accent: "#6ad0ff", price: 0, gem: 0, rarity: "Common",
    mag: 5, reserve: 25, reload: 2.4,
  },
  {"id":"falcon","name":"Falcon S","fa":"شاهین","icon":"sniper","tagline":"Precision marksman","taglineFa":"تیرانداز دقیق","cooldown":0.355,"scopeFov":16,"recoil":0.7,"accent":"#9bdd67","price":550,"gem":80,"rarity":"Uncommon","damage":68,"headDamage":126,"mag":10,"reserve":60,"reload":1.96,"pellets":1,"spread":0.017},
  {"id":"tundra","name":"Tundra X","fa":"توندرا","icon":"sniper","tagline":"Deep zoom","taglineFa":"تک‌تیر دوربرد","cooldown":1.05,"scopeFov":6,"recoil":1.6,"accent":"#83cfff","price":530000,"gem":680,"rarity":"Legendary","damage":138,"headDamage":204,"mag":4,"reserve":24,"reload":2.8,"pellets":1,"spread":0.017},
  {"id":"drake","name":"Drake","fa":"اژدها","icon":"sniper","tagline":"Crimson rail","taglineFa":"شلیک آتشین","cooldown":0.48,"scopeFov":12,"recoil":0.92,"accent":"#ff485d","price":620000,"gem":780,"rarity":"Mythic","damage":92,"headDamage":184,"mag":8,"reserve":48,"reload":2.24,"pellets":1,"spread":0.017},
  {"id":"atlas","fa":"اطلس","name":"Atlas • 70","icon":"sniper","tagline":"Precision • 11°","taglineFa":"وزن متعادل","mag":5,"reserve":25,"cooldown":0.79,"scopeFov":11,"recoil":0.88,"damage":112,"headDamage":235,"reload":2.29,"price":0,"gem":0,"accent":"#c6edfa","rarity":"Rare"},
  {"id":"seer","fa":"پیشگو","name":"Seer • 71","icon":"sniper","tagline":"Precision • 15°","taglineFa":"گلنگدن سریع","mag":7,"reserve":35,"cooldown":0.54,"scopeFov":15,"recoil":1.07,"damage":103,"headDamage":235,"reload":2.08,"price":1200,"gem":110,"accent":"#3df1a6","rarity":"Rare"},
  {"id":"sirocco","fa":"تندباد","name":"Sirocco • 72","icon":"sniper","tagline":"Precision • 8°","taglineFa":"برد بلند","mag":4,"reserve":20,"cooldown":0.97,"scopeFov":8,"recoil":0.55,"damage":135,"headDamage":235,"reload":2.48,"price":90000,"gem":240,"accent":"#fccc66","rarity":"Rare"},
  {"id":"reef","fa":"مرجان","name":"Reef • 73","icon":"sniper","tagline":"Precision • 12°","taglineFa":"شاسی دریایی","mag":6,"reserve":30,"cooldown":0.68,"scopeFov":12,"recoil":0.95,"damage":110,"headDamage":235,"reload":2.23,"price":110000,"gem":280,"accent":"#ff7081","rarity":"Epic"},
  {"id":"cinder","fa":"اخگر","name":"Cinder • 74","icon":"sniper","tagline":"Precision • 7°","taglineFa":"گلوله سنگین","mag":3,"reserve":15,"cooldown":1.2,"scopeFov":7,"recoil":1.32,"damage":171,"headDamage":235,"reload":2.71,"price":170000,"gem":350,"accent":"#ff8643","rarity":"Epic"},
  {"id":"prism","fa":"منشور","name":"Prism • 75","icon":"sniper","tagline":"Precision • 10°","taglineFa":"پایدار در حرکت","mag":6,"reserve":30,"cooldown":0.57,"scopeFov":10,"recoil":0.8,"damage":112,"headDamage":235,"reload":2.16,"price":220000,"gem":410,"accent":"#c5a3ff","rarity":"Epic"},
  {"id":"snowfall","fa":"برفاب","name":"Snowfall • 76","icon":"sniper","tagline":"Precision • 13°","taglineFa":"استتار قطبی","mag":8,"reserve":40,"cooldown":0.62,"scopeFov":13,"recoil":0.77,"damage":103,"headDamage":235,"reload":2.22,"price":280000,"gem":480,"accent":"#77efff","rarity":"Epic"},
  {"id":"rukh","fa":"رخ","name":"Rukh • 77","icon":"sniper","tagline":"Precision • 9°","taglineFa":"دید دور","mag":5,"reserve":25,"cooldown":0.54,"scopeFov":9,"recoil":0.72,"damage":135,"headDamage":235,"reload":2.16,"price":320000,"gem":520,"accent":"#ffca45","rarity":"Legendary"},
  {"id":"lotusx","fa":"نیلوفر","name":"Lotusx • 78","icon":"sniper","tagline":"Precision • 17°","taglineFa":"واکنش سریع","mag":8,"reserve":40,"cooldown":0.43,"scopeFov":17,"recoil":1.05,"damage":110,"headDamage":235,"reload":2.07,"price":370000,"gem":560,"accent":"#f479bc","rarity":"Legendary"},
  {"id":"harrier","fa":"سنقر","name":"Harrier • 79","icon":"sniper","tagline":"Precision • 11°","taglineFa":"قنداق سبک","mag":7,"reserve":35,"cooldown":0.48,"scopeFov":11,"recoil":0.74,"damage":171,"headDamage":235,"reload":2.13,"price":420000,"gem":600,"accent":"#99ef68","rarity":"Legendary"},
  {"id":"comet","fa":"دنباله‌دار","name":"Comet • 80","icon":"sniper","tagline":"Precision • 6°","taglineFa":"زوم عمیق","mag":4,"reserve":20,"cooldown":0.7,"scopeFov":6,"recoil":0.54,"damage":112,"headDamage":235,"reload":2.34,"price":480000,"gem":640,"accent":"#fc846c","rarity":"Legendary"},
  {"id":"dynamo","fa":"دینام","name":"Dynamo • 81","icon":"sniper","tagline":"Precision • 14°","taglineFa":"هسته الکتریکی","mag":9,"reserve":45,"cooldown":0.49,"scopeFov":14,"recoil":0.7,"damage":103,"headDamage":235,"reload":2.16,"price":580000,"gem":720,"accent":"#49aaff","rarity":"Legendary"},
  {"id":"umbra","fa":"سایه‌ماه","name":"Umbra • 82","icon":"sniper","tagline":"Precision • 8°","taglineFa":"شکار در تاریکی","mag":6,"reserve":30,"cooldown":0.55,"scopeFov":8,"recoil":0.48,"damage":135,"headDamage":235,"reload":2.23,"price":740000,"gem":850,"accent":"#b58cff","rarity":"Mythic"},
  {"id":"zenith","fa":"اوج","name":"Zenith • 83","icon":"sniper","tagline":"Precision • 6°","taglineFa":"قفل افق","mag":5,"reserve":25,"cooldown":0.61,"scopeFov":6,"recoil":0.37,"damage":110,"headDamage":235,"reload":2.3,"price":860000,"gem":910,"accent":"#f1c955","rarity":"Mythic"},
  {"id":"surge","fa":"پس‌لرزه","name":"Surge • 84","icon":"sniper","tagline":"Precision • 10°","taglineFa":"ریل پلاسما","mag":7,"reserve":35,"cooldown":0.42,"scopeFov":10,"recoil":0.56,"damage":171,"headDamage":235,"reload":2.14,"price":980000,"gem":980,"accent":"#57fff9","rarity":"Mythic"},
  {"id":"karambit","fa":"کارامبیت","name":"Karambit","icon":"knife","tagline":"Melee • 2.45m","taglineFa":"برد ضربه 2.45 متر","mag":1,"reserve":0,"cooldown":0.36,"scopeFov":45,"recoil":0,"damage":105,"headDamage":105,"reload":1,"price":0,"gem":0,"accent":"#59edce","rarity":"Rare"},
  {"id":"balisong","fa":"پروانه‌ای","name":"Balisong","icon":"knife","tagline":"Melee • 2.52m","taglineFa":"برد ضربه 2.52 متر","mag":1,"reserve":0,"cooldown":0.34,"scopeFov":45,"recoil":0,"damage":102,"headDamage":102,"reload":1,"price":1200,"gem":110,"accent":"#b989fa","rarity":"Rare"},
  {"id":"sabre","fa":"شمشیر‌پارسی","name":"Sabre","icon":"knife","tagline":"Melee • 3.2m","taglineFa":"برد ضربه 3.2 متر","mag":1,"reserve":0,"cooldown":0.62,"scopeFov":45,"recoil":0,"damage":122,"headDamage":122,"reload":1,"price":110000,"gem":280,"accent":"#f8be5e","rarity":"Epic"},
  {"id":"katana","fa":"کاتانا","name":"Katana","icon":"knife","tagline":"Melee • 3.45m","taglineFa":"برد ضربه 3.45 متر","mag":1,"reserve":0,"cooldown":0.68,"scopeFov":45,"recoil":0,"damage":130,"headDamage":130,"reload":1,"price":320000,"gem":520,"accent":"#99daff","rarity":"Legendary"},
  {"id":"axe","fa":"تبر‌جنگی","name":"Axe","icon":"knife","tagline":"Melee • 2.96m","taglineFa":"برد ضربه 2.96 متر","mag":1,"reserve":0,"cooldown":0.78,"scopeFov":45,"recoil":0,"damage":155,"headDamage":155,"reload":1,"price":280000,"gem":280,"accent":"#ff9142","rarity":"Epic"},
  {"id":"machete","fa":"ساطور‌صحرایی","name":"Machete","icon":"knife","tagline":"Melee • 2.88m","taglineFa":"برد ضربه 2.88 متر","mag":1,"reserve":0,"cooldown":0.49,"scopeFov":45,"recoil":0,"damage":110,"headDamage":110,"reload":1,"price":200000,"gem":280,"accent":"#80d575","rarity":"Epic"},
  {"id":"hammer","fa":"پتک‌سنگین","name":"Hammer","icon":"knife","tagline":"Melee • 3.1m","taglineFa":"برد ضربه 3.1 متر","mag":1,"reserve":0,"cooldown":0.94,"scopeFov":45,"recoil":0,"damage":190,"headDamage":190,"reload":1,"price":580000,"gem":520,"accent":"#ec5663","rarity":"Legendary"},
  {"id":"knuckle","fa":"پنجه‌بوکس","name":"Knuckle","icon":"knife","tagline":"Melee • 2.07m","taglineFa":"برد ضربه 2.07 متر","mag":1,"reserve":0,"cooldown":0.24,"scopeFov":45,"recoil":0,"damage":85,"headDamage":85,"reload":1,"price":90000,"gem":110,"accent":"#ffe196","rarity":"Rare"},
  {"id":"rift","fa":"شکاف‌آذرخش","name":"Rift","icon":"knife","tagline":"Melee • 3.36m","taglineFa":"برد ضربه 3.36 متر","mag":1,"reserve":0,"cooldown":0.59,"scopeFov":45,"recoil":0,"damage":150,"headDamage":150,"reload":1,"price":620000,"gem":780,"accent":"#a684ff","rarity":"Mythic"},
  {"id":"trident","fa":"نیزه‌دریا","name":"Trident","icon":"knife","tagline":"Melee • 3.65m","taglineFa":"برد ضربه 3.65 متر","mag":1,"reserve":0,"cooldown":0.75,"scopeFov":45,"recoil":0,"damage":147,"headDamage":147,"reload":1,"price":980000,"gem":780,"accent":"#4affff","rarity":"Mythic"},
  {"id":"knife","name":"Talon","fa":"چاقوی چنگال","icon":"rifle","tagline":"Melee • 2.7m","taglineFa":"ضربه از نزدیک","cooldown":0.44,"scopeFov":44,"recoil":0.12,"accent":"#82f0ed","price":0,"gem":0,"rarity":"Uncommon","damage":108,"headDamage":160,"mag":1,"reserve":0,"reload":0.2,"pellets":1,"spread":0.017},
  {id:"lynx",name:"Lynx S",fa:"سیاه‌گوش",icon:"rifle",tagline:"Agile scout rifle",taglineFa:"چابک و دقیق",cooldown:.31,scopeFov:20,recoil:.53,accent:"#50d8e8",price:0,rarity:"Rare",damage:58,headDamage:115,mag:12,reserve:60,reload:1.68,spread:.017},
  {id:"solstice",name:"Solstice",fa:"خورشید",icon:"sniper",tagline:"Precision marksman",taglineFa:"تک‌تیرانداز دوربرد",cooldown:.84,scopeFov:8,recoil:.86,accent:"#ff9a3e",price: 18000,rarity:"Legendary",damage:108,headDamage:175,mag:5,reserve:30,reload:2.45,spread:.022},
  {
    id: "rail", icon: "rifle", name: "Ion Rail", fa: "یون ریل", tagline: "Fast cycle · deep zoom", taglineFa: "شلیک سریع · زوم عمیق",
    cooldown: 0.5, scopeFov: 10, recoil: 0.65, accent: "#7ef0ff", price: 0, gem: 0, rarity: "Common",
    mag: 4, reserve: 20, reload: 2.2,
  },
  {
    id: "heavy", icon: "sniper", name: "Heavy .50", fa: "هوی ۵۰", tagline: "Slow bolt · brutal kick", taglineFa: "کند · لگد شدید",
    cooldown: 0.98, scopeFov: 16, recoil: 1.4, accent: "#ffb12e", price: 0, gem: 0, rarity: "Common",
    mag: 3, reserve: 15, reload: 3.0,
  },
  {
    id: "viper", icon: "sniper", name: "Viper DSR", fa: "وایپر", tagline: "Quick-scope · blazing cycle", taglineFa: "کوچک و تند · برای نبرد نزدیک",
    cooldown: 0.4, scopeFov: 19, recoil: 1.6, accent: "#34d399", price: 60000, gem: 200, rarity: "Rare",
    mag: 6, reserve: 30, reload: 2.0,
  },
  {
    id: "nova", icon: "sniper", name: "Nova Lance", fa: "نووا لنس", tagline: "Extreme zoom · feather kick", taglineFa: "زوم بالا · لگد نرم",
    cooldown: 1.0, scopeFov: 7, recoil: 0.45, accent: "#a78bfa", price: 280000, gem: 480, rarity: "Epic",
    mag: 4, reserve: 16, reload: 2.8,
  },
  {
    id: "titan", icon: "rifle", name: "Titan Breaker", fa: "تایتان", tagline: "Premium all-round powerhouse", taglineFa: "قدرت همه‌کاره · سطح بالا",
    cooldown: 0.45, scopeFov: 11, recoil: 0.6, accent: "#f59e0b", price: 450000, gem: 620, rarity: "Legendary",
    mag: 8, reserve: 40, reload: 2.2,
  },
  {
    id: "ghost", icon: "rifle", name: "Ghost S", fa: "گوست", tagline: "Silent marksman · light kick", taglineFa: "تیرانداز بی‌صدا · لگد کم",
    cooldown: 0.58, scopeFov: 13, recoil: 0.75, accent: "#a3e635", price: 90000, gem: 240, rarity: "Rare",
    mag: 10, reserve: 50, reload: 2.1,
  },

  /* ---- automatics and the sidearm: they fire while the trigger is held ---- */
  {
    id: "smg", icon: "rifle", name: "Wasp SMG", fa: "زنبور", tagline: "Full auto · close quarters", taglineFa: "رگبار · نبرد نزدیک",
    cooldown: 0.085, scopeFov: 26, recoil: 0.5, accent: "#3ef5c4", price: 1200, gem: 110, rarity: "Rare",
    damage: 21, headDamage: 34, mag: 32, reserve: 160, reload: 1.5, spread: 0.026,
  },
  {
    id: "ar", icon: "rifle", name: "Aegis AR", fa: "آیجیس", tagline: "Full auto · all round", taglineFa: "رگبار · همه‌کاره",
    cooldown: 0.115, scopeFov: 20, recoil: 0.6, accent: "#ffb54a", price: 110000, gem: 280, rarity: "Epic",
    damage: 31, headDamage: 52, mag: 30, reserve: 150, reload: 2.0, spread: 0.02,
  },
  {
    id: "sg", icon: "shotgun", name: "Breaker", fa: "شکافنده", tagline: "Pump · eight pellets", taglineFa: "تک‌شلیک · هشت ساچمه",
    cooldown: 0.78, scopeFov: 26, recoil: 1.25, accent: "#ff7a3c", price: 31000, gem: 150, rarity: "Rare",
    damage: 15, headDamage: 22, pellets: 8, spread: 0.085, mag: 6, reserve: 30, reload: 2.5,
  },
  {
    id: "pistol", icon: "rifle", name: "Sidewinder", fa: "سایدوایندر", tagline: "Sidearm · quick draw", taglineFa: "سلاح کمری · سریع",
    cooldown: 0.19, scopeFov: 30, recoil: 0.42, accent: "#5cf0ff", price: 550, gem: 80, rarity: "Uncommon",
    damage: 36, headDamage: 62, mag: 12, reserve: 72, reload: 1.3, spread: 0.018,
  },

];

/** ranks used by the shop, cheapest first */
export const WEAPON_ORDER: WeaponId[] = WEAPONS.slice().sort((a, b) => a.price - b.price).map((w) => w.id);

/** weapons every player starts with */
export const FREE_WEAPONS: WeaponId[] = ["awm", "lynx", "rail", "heavy", "atlas","karambit","knife","smg","pistol"];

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

/** safe ammo numbers for anything without a magazine spec */
export function ammoSpec(w: WeaponDef) {
  return { mag: Math.max(1, w.mag ?? 5), reserve: Math.max(0, w.reserve ?? 20), reload: Math.max(0.6, w.reload ?? 2.2) };
}

export const AUTO=new Set<string>(["smg","ar"]);
export const LADDER=["lynx","awm","falcon","atlas","titan","drake","solstice","tundra","surge","knife"];
export const REACH:Record<string,number>={"knife":2.7,"karambit":2.45,"balisong":2.52,"sabre":3.2,"katana":3.45,"axe":2.96,"machete":2.88,"hammer":3.1,"knuckle":2.07,"rift":3.36,"trident":3.65};
export const isMelee=(id?:string)=>!!id && Object.prototype.hasOwnProperty.call(REACH,id);
export const MARKSMEN=["atlas","seer","sirocco","reef","cinder","prism","snowfall","rukh","lotusx","harrier","comet","dynamo","umbra","zenith","surge"];
