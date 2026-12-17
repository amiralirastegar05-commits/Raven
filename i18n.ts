import { useCallback } from "react";
import { useSave, type SaveData } from "./storage";

export type Lang = "fa" | "en";

/* ------------------------------------------------------------------ */
/* dictionaries                                                        */
/* ------------------------------------------------------------------ */
const en = {
  "app.title": "BLOCK STRIKE",
  "app.tagline": "3D SNIPER ARENA",

  "nav.play": "PLAY",
  "nav.multiplayer": "2 PLAYER · WI-FI",
  "nav.maps": "MAP SELECTION",
  "nav.characters": "CHARACTERS",
  "nav.shop": "SHOP",
  "nav.settings": "SETTINGS",
  "nav.back": "BACK",

  "menu.level": "LV",
  "menu.free": "FREE",
  "menu.kills": "KILLS",
  "menu.kd": "K/D",
  "menu.wins": "WINS",
  "menu.best": "BEST",
  "menu.minutes": "min",
  "creators.button": "Creators",

  "setup.title": "MATCH SETUP",
  "setup.chooseMap": "Choose map",
  "setup.length": "Match length",
  "setup.difficulty": "Bot difficulty",
  "setup.weapon": "Sniper rifle",
  "maps.random": "Random",
  "maps.randomHint": "A different arena every match",
  "setup.start": "START MATCH",
  "setup.hint": "Hold FIRE to zoom · release to shoot · {n} AI opponents",
  "setup.diff.easy": "Easy",
  "setup.diff.normal": "Medium",
  "setup.diff.hard": "Very hard",
  "setup.dur.blitz": "Blitz",
  "setup.dur.classic": "Classic",
  "setup.dur.marathon": "Marathon",

  "maps.title": "MAP SELECTION",
  "maps.select": "SELECT",

  "shop.equipped": "EQUIPPED",
  "shop.owned": "OWNED",
  "shop.unlock": "UNLOCK",
  "shop.equip": "EQUIP",
  "shop.needCoins": "Need {n} more coins — win matches to earn them!",
  "shop.unlocked": "{name} unlocked & equipped!",
  "shop.gift": "FREE GIFT +{n}",
  "shop.giftIn": "Gift in {n}h",
  "welcome.title": "WELCOME, RECRUIT!",
  "welcome.text": "Choose your username. It appears above your head in every match.",
  "welcome.go": "LET'S GO",

  "set.username": "Username",
  "set.usernameHint": "Shown above your head (3-16 letters/numbers)",
  "set.sensitivity": "Look sensitivity",
  "set.sensitivityHint": "Swipe speed on the right side",
  "set.volume": "Master volume",
  "set.invertY": "Invert vertical look",
  "set.aimAssist": "Aim assist",
  "set.aimAssistHint": "Slows the camera slightly over enemies",
  "set.controlSize": "Control size",
  "set.controlSizeHint": "Joystick & button scale",
  "set.ambient": "Ambient sound",
  "set.quality": "Graphics quality",
  "set.qualityHint": "Lower for older phones",
  "set.quality.low": "Low",
  "set.quality.med": "Med",
  "set.quality.high": "High",
  "set.showFps": "Show FPS",
  "set.reset": "Reset all progress",
  "set.resetHint": "Coins, skins and stats",
  "set.resetBtn": "RESET",
  "set.sure": "SURE?",
  "set.no": "NO",
  "set.language": "Language",
  "set.languageHint": "Interface language & direction",
  "set.lang.fa": "فارسی",
  "set.lang.en": "English",

  "game.paused": "PAUSED",
  "game.resume": "RESUME",
  "game.quit": "QUIT MATCH",
  "game.quitQ": "QUIT?",
  "game.difficulty": "Difficulty",
  "game.difficultyHint": "Changes bots instantly — even mid-match",
  "game.died": "YOU DIED",
  "game.eliminatedBy": "Eliminated by",
  "game.headshot": "HEADSHOT",
  "game.respawn": "RESPAWN",
  "game.score": "SCORE",
  "game.deaths": "DEATHS",
  "game.streakLost": "STREAK LOST",
  "game.coinsEarned": "COINS EARNED",
  "game.victory": "VICTORY!",
  "game.wellPlayed": "WELL PLAYED!",
  "game.over": "MATCH OVER",
  "game.placed": "You placed",
  "game.bestStreak": "BEST STREAK",
  "game.playAgain": "PLAY AGAIN",
  "game.menu": "MENU",
  "game.timeUp": "TIME UP!",
  "game.fight": "FIGHT!",
  "game.getReady": "GET READY",
  "game.streak": "STREAK",
  "game.timeLeft": "Time Left",
  "game.spawnShield": "SPAWN SHIELD",
  "game.fire": "FIRE",
  "game.aim": "AIM",
  "game.rotate": "ROTATE YOUR DEVICE",
  "game.rotateHint": "Block Strike plays best in landscape mode.",
  "game.backMenu": "Back to menu",
  "game.building": "BUILDING ARENA…",
  "game.engineError": "Couldn't start the 3D engine",
  "game.leaveConfirm": "Leave the match?",

  "net.title": "WI-FI DUEL",
  "net.subtitle": "2 to 4 players · same Wi-Fi or anywhere",
  "net.create": "CREATE ROOM",
  "net.join": "JOIN ROOM",
  "net.code": "Room code",
  "net.enterCode": "Enter code",
  "net.copy": "COPY",
  "net.copied": "COPIED!",
  "net.waiting": "Waiting for players…",
  "net.waitingHint": "Share the code with your friend. Both phones must be online.",
  "net.connecting": "Connecting…",
  "net.lobby": "Lobby",
  "net.players": "Players",
  "net.you": "you",
  "net.host": "host",
  "net.start": "START DUEL",
  "net.needPlayers": "You need at least one opponent",
  "net.hostStarts": "The host starts the match",
  "net.leave": "LEAVE ROOM",
  "net.opponentLeft": "A player left the room",
  "net.error": "Connection problem",
  "net.badCode": "Room not found. Check the code and try again.",
  "net.full": "Room is full (4 players max)",
  "net.wifiNote": "Tip: connect both devices to the same Wi-Fi for the lowest ping. One-shot kills — first hit wins!",
  "net.myName": "Your name",
  "net.rejoin": "TRY AGAIN",
  "net.cancel": "CANCEL",
  "net.botsOff": "Duel mode has no bots — real players only.",
  "net.inGame": "DUEL",
  "net.disconnected": "Opponent disconnected",
  "net.ping": "PING",

  "diff.online": "Online difficulty does not apply",
};

export type StrKey = keyof typeof en;

const fa: Record<StrKey, string> = {
  "app.title": "بلوک استرایک",
  "app.tagline": "میدان تک‌تیرانداز سه‌بعدی",

  "nav.play": "بازی",
  "nav.multiplayer": "دو نفره · وای‌فای",
  "nav.maps": "انتخاب نقشه",
  "nav.characters": "شخصیت‌ها",
  "nav.shop": "فروشگاه",
  "nav.settings": "تنظیمات",
  "nav.back": "بازگشت",

  "menu.level": "سطح",
  "menu.free": "هدیه",
  "menu.kills": "کشته‌ها",
  "menu.kd": "نسبت",
  "menu.wins": "بردها",
  "menu.best": "رکورد",
  "menu.minutes": "دقیقه",
  "creators.button": "کانال سازنده",

  "setup.title": "تنظیم مسابقه",
  "setup.chooseMap": "انتخاب نقشه",
  "setup.length": "مدت مسابقه",
  "setup.difficulty": "سطح سختی ربات‌ها",
  "setup.weapon": "تفنگ تک‌تیرانداز",
  "maps.random": "تصادفی",
  "maps.randomHint": "هر مسابقه یک میدان متفاوت",
  "setup.start": "شروع مسابقه",
  "setup.hint": "برای زوم نگه دار و رها کن تا شلیک شود · {n} حریف هوش مصنوعی",
  "setup.diff.easy": "آسان",
  "setup.diff.normal": "متوسط",
  "setup.diff.hard": "خیلی سخت",
  "setup.dur.blitz": "سریع",
  "setup.dur.classic": "کلاسیک",
  "setup.dur.marathon": "ماراتن",

  "maps.title": "انتخاب نقشه",
  "maps.select": "انتخاب",

  "shop.equipped": "مجهز",
  "shop.owned": "خریداری‌شده",
  "shop.unlock": "خرید",
  "shop.equip": "تجهیز",
  "shop.needCoins": "{n} سکه دیگر لازم داری — با بردن مسابقه سکه بگیر!",
  "shop.unlocked": "{name} باز شد و تجهیز شد!",
  "shop.gift": "هدیه رایگان +{n}",
  "shop.giftIn": "هدیه بعد از {n} ساعت",
  "welcome.title": "خوش آمدی، سرباز!",
  "welcome.text": "یک نام کاربری انتخاب کن. این نام بالای سرت در مسابقه دیده می‌شود.",
  "welcome.go": "شروع کنیم",

  "set.username": "نام کاربری",
  "set.usernameHint": "بالای سرت نمایش داده می‌شود (۳ تا ۱۶ حرف/عدد)",
  "set.sensitivity": "حساسیت دید",
  "set.sensitivityHint": "سرعت چرخش در سمت راست صفحه",
  "set.volume": "صدای کل",
  "set.invertY": "برگرداندن دید عمودی",
  "set.aimAssist": "کمک نشانه‌گیری",
  "set.aimAssistHint": "دوربین روی دشمن کمی کند می‌شود",
  "set.controlSize": "اندازه کنترل‌ها",
  "set.controlSizeHint": "اندازه جوی‌استیک و دکمه‌ها",
  "set.ambient": "صدای محیط",
  "set.quality": "کیفیت گرافیک",
  "set.qualityHint": "برای گوشی‌های قدیمی پایین‌تر بگذار",
  "set.quality.low": "کم",
  "set.quality.med": "متوسط",
  "set.quality.high": "زیاد",
  "set.showFps": "نمایش FPS",
  "set.reset": "پاک کردن همه پیشرفت‌ها",
  "set.resetHint": "سکه‌ها، اسکین‌ها و آمار",
  "set.resetBtn": "پاک کردن",
  "set.sure": "مطمئنی؟",
  "set.no": "نه",
  "set.language": "زبان",
  "set.languageHint": "زبان و جهت رابط کاربری",
  "set.lang.fa": "فارسی",
  "set.lang.en": "English",

  "game.paused": "توقف",
  "game.resume": "ادامه",
  "game.quit": "خروج از مسابقه",
  "game.quitQ": "خارج شوم؟",
  "game.difficulty": "سطح سختی",
  "game.difficultyHint": "همان لحظه تغییر می‌کند — حتی وسط مسابقه",
  "game.died": "تو مردی",
  "game.eliminatedBy": "حذف شدی توسط",
  "game.headshot": "شلیک به سر",
  "game.respawn": "برگشت به بازی",
  "game.score": "امتیاز",
  "game.deaths": "مرگ",
  "game.streakLost": "استریک از دست رفت",
  "game.coinsEarned": "سکه‌های گرفته",
  "game.victory": "پیروزی!",
  "game.wellPlayed": "بازی خوبی بود!",
  "game.over": "پایان مسابقه",
  "game.placed": "رتبه‌ات",
  "game.bestStreak": "بهترین استریک",
  "game.playAgain": "دوباره بازی",
  "game.menu": "منو",
  "game.timeUp": "وقت تمام!",
  "game.fight": "بجنگ!",
  "game.getReady": "آماده باش",
  "game.streak": "استریک",
  "game.timeLeft": "زمان مانده",
  "game.spawnShield": "سپر شروع",
  "game.fire": "شلیک",
  "game.aim": "نشانه",
  "game.rotate": "گوشی را بچرخان",
  "game.rotateHint": "بازی در حالت افقی خیلی بهتر است.",
  "game.backMenu": "بازگشت به منو",
  "game.building": "در حال ساخت میدان…",
  "game.engineError": "موتور سه‌بعدی اجرا نشد",
  "game.leaveConfirm": "از مسابقه خارج شوی؟",

  "net.title": "دوئل وای‌فای",
  "net.subtitle": "۲ تا ۴ بازیکن · همان وای‌فای یا هر جای دیگر",
  "net.create": "ساخت اتاق",
  "net.join": "ورود به اتاق",
  "net.code": "کد اتاق",
  "net.enterCode": "کد را وارد کن",
  "net.copy": "کپی",
  "net.copied": "کپی شد!",
  "net.waiting": "در انتظار بازیکنان…",
  "net.waitingHint": "کد را برای دوستت بفرست. هر دو گوشی باید به اینترنت وصل باشند.",
  "net.connecting": "در حال اتصال…",
  "net.lobby": "اتاق انتظار",
  "net.players": "بازیکنان",
  "net.you": "تو",
  "net.host": "میزبان",
  "net.start": "شروع دوئل",
  "net.needPlayers": "حداقل به یک حریف نیاز داری",
  "net.hostStarts": "میزبان مسابقه را شروع می‌کند",
  "net.leave": "ترک اتاق",
  "net.opponentLeft": "یک بازیکن اتاق را ترک کرد",
  "net.error": "مشکل در اتصال",
  "net.badCode": "اتاقی پیدا نشد. کد را بررسی کن.",
  "net.full": "اتاق پر است (حداکثر ۴ بازیکن)",
  "net.wifiNote": "نکته: هر دو دستگاه را به یک وای‌فای وصل کن تا پینگ کمتر شود. هر شلیک کشنده است — اولین تیر برنده!",
  "net.myName": "نام تو",
  "net.rejoin": "تلاش دوباره",
  "net.cancel": "لغو",
  "net.botsOff": "حالت دوئل ربات ندارد — فقط بازیکن واقعی.",
  "net.inGame": "دوئل",
  "net.disconnected": "حریف قطع شد",
  "net.ping": "پینگ",

  "diff.online": "سختی در حالت آنلاین اعمال نمی‌شود",
};

export const DICTS: Record<Lang, Record<StrKey, string>> = { en, fa };

export const isRTL = (l: Lang) => l === "fa";

export function translate(lang: Lang, key: StrKey, vars?: Record<string, string | number>): string {
  let s = DICTS[lang]?.[key] ?? en[key] ?? String(key);
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/* ------------------------------------------------------------------ */
/* react glue                                                          */
/* ------------------------------------------------------------------ */
export type TFn = (key: StrKey, vars?: Record<string, string | number>) => string;

export function useLang(): Lang {
  const save = useSave();
  return (save as SaveData).lang === "en" ? "en" : "fa";
}

export function useT(): TFn {
  const lang = useLang();
  return useCallback<TFn>((key, vars) => translate(lang, key, vars), [lang]);
}

/* ------------------------------------------------------------------ */
/* map localisation                                                    */
/* ------------------------------------------------------------------ */
export const MAP_LOCALE: Record<string, { name: string; tagline: string; desc: string; difficulty: string }> = {
  ice: {
    name: "میدان یخی",
    tagline: "قلعه یخ‌زده",
    desc: "یخچال‌های سرسره‌ای، سنگرهای ایگلو و یک برج یخی در وسط. سکوهای تک‌تیراندازی در شمال و جنوب.",
    difficulty: "متعادل",
  },
  city: {
    name: "شهر مدرن",
    tagline: "نبرد مرکز شهر",
    desc: "مرکز شهر در غروب؛ فواره میدان، ماشین‌های پارک‌شده، مغازه‌هایی با پشت‌بام بالا‌رفتنی و آسمان‌خراش‌های بلند.",
    difficulty: "باز",
  },
  desert: {
    name: "میدان صحرا",
    tagline: "ویرانه‌های آفتاب",
    desc: "دره‌ای سوزان با هرم پله‌ای، ویرانه‌های سنگی، چادرهای بازار و یک واحه پنهان.",
    difficulty: "برد بلند",
  },
  industrial: {
    name: "ساختمان صنعتی",
    tagline: "جنگ انبار",
    desc: "انباری غول‌آسا با کانتینرهای روی هم، راهروی فلزی مرکزی و ماشین‌آلات سنگین.",
    difficulty: "تنگ",
  },
  jungle: {
    name: "معبد جنگل",
    tagline: "ویرانه‌های سرسبز",
    desc: "معبدی در جنگل بارانی: ویرانه‌های پوشیده از پیچک، هرم پله‌ای، راهروهای چوبی روی تاج درختان و تالابی مه‌آلود.",
    difficulty: "نزدیک",
  },
  sky: {
    name: "قلعه آسمانی",
    tagline: "دژ بالای ابرها",
    desc: "دژی شناور بالای ابرها: چهار برج تک‌تیراندازی، پل‌های هوایی و برج فرماندهی شیشه‌ای با بهترین دید.",
    difficulty: "عمودی",
  },
  cyber: {
    name: "میدان سایبری نئون",
    tagline: "شبکه آینده",
    desc: "میدانی درخشان با حال‌وهوای سینت‌ویو. از برج‌های تک‌تیراندازی بالا برو، از پل‌های نئونی بگذر و دور راکتور بجنگ.",
    difficulty: "عمودی",
  },
};

/** translate a map definition (names & descriptions) */
export function locMap<T extends { id: string; name: string; tagline: string; desc: string; difficulty: string }>(lang: Lang, m: T): T {
  const tr = MAP_LOCALE[m.id];
  if (lang !== "fa" || !tr) return m;
  return { ...m, name: tr.name, tagline: tr.tagline, desc: tr.desc, difficulty: tr.difficulty };
}
