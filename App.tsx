import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { LocalHub, MenuSound } from "./Nightfall";
import CloudAccount from "./CloudAccount";
import SocialScreen from "./SocialScreen";
import RoomsScreen from "./RoomsScreen";
import { startCloudSync } from "./sync";
import { startGlobalChat } from "./globalChat";
import GameScreen from "./GameScreen";
import { clearPendingMatch } from "./RoomsScreen";
import { MainMenu, MapSelectScreen, PlaySetupScreen, ProfileScreen, SettingsScreen, SkinScreen, WeaponScreen, type Screen } from "./MenuScreens";
import { MissionsScreen, WheelScreen } from "./Extras";
import GiftCodes from "./GiftCodes";
import { Splash, WarpTransition } from "./Intro";
import { enterFullscreen } from "./common";
import { sfx } from "./audio";
import { addCoins, addGems, getSave } from "./storage";
import { authUser, claimGrants, inviteSeen, invitesIn, joinCloudSafe, linkAccount, type RoomInvite } from "./cloud";
import { syncDay } from "./progress";
import { isRTL, useLang } from "./i18n";
import { setStageGeometry, toStageDelta } from "./stage";

const SPLASH_KEY = "blockstrike.intro.v1";

/* ------------------------------------------------------------------ */
/* landscape stage                                                      */
/* ------------------------------------------------------------------ */
/**
 * The game is always landscape. On touch devices held upright the whole app is
 * rotated 90° (and its width/height swapped) so the arena is never portrait —
 * the player only has to turn the phone to read it the right way up.
 */
function Stage({ children }: { children: ReactNode }) {
  const [dim, setDim] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const [coarse, setCoarse] = useState(() => window.matchMedia("(pointer:coarse)").matches);

  useEffect(() => {
    const read = () => {
      setDim({ w: window.innerWidth, h: window.innerHeight });
      setCoarse(window.matchMedia("(pointer:coarse)").matches);
    };
    read();
    window.addEventListener("resize", read);
    window.addEventListener("orientationchange", read);
    window.visualViewport?.addEventListener("resize", read);

    // best effort native lock (Android Chrome, once in fullscreen)
    const lock = () => {
      const o = screen.orientation as unknown as { lock?: (x: string) => Promise<void> };
      try {
        o?.lock?.("landscape")?.catch(() => {});
      } catch {
        /* not supported */
      }
    };
    lock();
    window.addEventListener("pointerdown", lock, { passive: true });

    return () => {
      window.removeEventListener("resize", read);
      window.removeEventListener("orientationchange", read);
      window.visualViewport?.removeEventListener("resize", read);
      window.removeEventListener("pointerdown", lock);
    };
  }, []);

  const upright = dim.h > dim.w * 1.02;
  const forceLandscape = coarse && upright;

  // publish the geometry before children render so pointer math can use it
  setStageGeometry(forceLandscape, dim.w, dim.h);

  type Drag = {
    id: number; x: number; y: number; el: HTMLElement;
    sl: number; st: number; l: number; t: number; q: boolean; x2: number; y2: number;
    kids: HTMLElement[]; rtl: boolean; maxX: number; maxY: number; direct: boolean;
    /* velocity in stage px per ms, used to keep the list gliding after a flick */
    vx: number; vy: number; t0: number; fling: number; over: boolean;
  };
  const drag = useRef<Drag | null>(null);

  /* the stage is turned 90°, so the browser cannot scroll it natively and the
     finger has to be translated into scrollTop/scrollLeft by hand. Writing those
     offsets every frame means a layout + a full repaint of the list, which is why
     the menus felt like they were inching along. Instead the drag only *pans* the
     layer with a compositor transform, and the real scroll offset is committed
     once, when the finger lifts. */
  /** jump straight to an absolute scroll offset; returns true at an edge */
  const applyPan = (d: Drag, nx: number, ny: number) => {
    const tx = d.rtl ? Math.min(0, Math.max(-d.maxX, nx)) : Math.min(d.maxX, Math.max(0, nx));
    const ty = Math.min(d.maxY, Math.max(0, ny));
    const edge = Math.abs(tx - nx) > 0.5 || Math.abs(ty - ny) > 0.5;
    d.l = tx;
    d.t = ty;
    if (d.direct) {
      const tf = `translate3d(${d.sl - tx}px,${d.st - ty}px,0)`;
      for (const k of d.kids) k.style.transform = tf;
    } else {
      // too many siblings to promote: write the offsets, one frame at a time
      if (d.el.scrollLeft !== Math.round(tx)) d.el.scrollLeft = tx;
      if (d.el.scrollTop !== Math.round(ty)) d.el.scrollTop = ty;
    }
    return edge;
  };

  const settle = (d: Drag) => {
    for (const k of d.kids) {
      k.style.transform = "";
      k.style.willChange = "";
    }
    if (d.el.scrollLeft !== Math.round(d.l)) d.el.scrollLeft = d.l;
    if (d.el.scrollTop !== Math.round(d.t)) d.el.scrollTop = d.t;
    if (drag.current === d) drag.current = null;
  };

  /* No inertia was the real reason the menus felt like they moved "a tiny bit at
     a time": every swipe stopped dead the instant the finger lifted, so a 14 000
     px list needed a dozen separate flicks. A flick now glides on, losing 0.25%
     of its speed per millisecond, and stops on its own at the end of the list. */
  const glide = (d: Drag) => {
    cancelAnimationFrame(d.fling);
    if (Math.hypot(d.vx, d.vy) < 0.12) {
      settle(d);
      return;
    }
    let last = performance.now();
    const step = () => {
      if (drag.current !== d) return;
      const now = performance.now();
      const dt = Math.max(1, Math.min(64, now - last));
      last = now;
      const damp = Math.pow(0.9975, dt);
      d.vx *= damp;
      d.vy *= damp;
      const edge = applyPan(d, d.l - d.vx * dt, d.t - d.vy * dt);
      if (!edge && Math.hypot(d.vx, d.vy) > 0.05) d.fling = requestAnimationFrame(step);
      else settle(d);
    };
    d.fling = requestAnimationFrame(step);
  };

  const commit = () => {
    const d = drag.current;
    // pointerup, pointercancel and lostpointercapture all land here: only the
    // first one ends the gesture, the rest must not kill the glide
    if (!d || d.over) return;
    d.over = true;
    if (Math.hypot(d.vx, d.vy) >= 0.12) glide(d);
    else settle(d);
  };

  /** find the nearest scroll container of a touch target */
  const scroller = (target: EventTarget | null): HTMLElement | null => {
    let el = target as HTMLElement | null;
    while (el && !el.classList?.contains("stage-root")) {
      if (el.classList?.contains("scroll-y") || el.classList?.contains("scroll-x")) return el;
      el = el.parentElement;
    }
    return null;
  };

  const style: CSSProperties = forceLandscape
    ? {
        position: "fixed",
        top: 0,
        left: 0,
        width: `${dim.h}px`,
        height: `${dim.w}px`,
        transformOrigin: "top left",
        transform: `translateX(${dim.w}px) rotate(90deg)`,
        // native panning does not follow a rotated box — we scroll by hand
        touchAction: "none",
      }
    : { position: "fixed", inset: 0 };

  return (
    <div
      style={style}
      className="stage-root overflow-hidden bg-[#070b16] text-white"
      onPointerDown={(e) => {
        if (!forceLandscape) return;
        const el = scroller(e.target);
        if (!el) return;
        /* only pan by transform when the scroller really has a handful of blocks:
           translating thirty siblings would promote thirty layers, which costs
           more than the repaint it saves */
        const all = Array.from(el.children).filter((k): k is HTMLElement => k instanceof HTMLElement);
        const direct = all.length > 0 && all.length <= 8;
        const kids = direct ? all : [];
        for (const k of kids) k.style.willChange = "transform";
        // a new touch grabs the list: whatever was still gliding stops here
        const prev = drag.current;
        if (prev) {
          cancelAnimationFrame(prev.fling);
          settle(prev);
        }
        drag.current = {
          id: e.pointerId, x: e.clientX, y: e.clientY, el,
          sl: el.scrollLeft, st: el.scrollTop, l: el.scrollLeft, t: el.scrollTop, q: false, x2: 0, y2: 0,
          kids, rtl: getComputedStyle(el).direction === "rtl",
          maxX: Math.max(0, el.scrollWidth - el.clientWidth),
          maxY: Math.max(0, el.scrollHeight - el.clientHeight),
          direct, vx: 0, vy: 0, t0: performance.now(), fling: 0, over: false,
        };
        // Do not redirect taps on scrollable menu buttons to the stage.
        if (!el.closest(".rv-page")) e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dl = toStageDelta(e.clientX - d.x, e.clientY - d.y);
        if (d.el.closest(".rv-page")) {
          if (Math.hypot(dl.x,dl.y)<6) return;
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.setPointerCapture(e.pointerId);
        }
        /* the finger can report 120–240 moves a second: keep the newest delta,
           track its speed, and paint one frame per animation tick */
        const now = performance.now();
        const ddt = Math.max(1, now - d.t0);
        d.t0 = now;
        const pdx = dl.x - d.x2;
        const pdy = dl.y - d.y2;
        // smoothed velocity, in stage px per ms
        d.vx = d.vx * 0.6 + (pdx / ddt) * 0.4;
        d.vy = d.vy * 0.6 + (pdy / ddt) * 0.4;
        if (d.q) {
          d.x2 = dl.x; d.y2 = dl.y;
          return;
        }
        d.q = true;
        d.x2 = dl.x; d.y2 = dl.y;
        requestAnimationFrame(() => {
          const g = drag.current;
          if (!g || g !== d) return;
          g.q = false;
          applyPan(g, g.sl - g.x2, g.st - g.y2);
        });
      }}
      onPointerUp={commit}
      onPointerCancel={commit}
      onLostPointerCapture={commit}
    >
      {children}
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [matchKey, setMatchKey] = useState(0);
  useEffect(() => startCloudSync(), []);
  /* while a finger is dragging a menu we let the browser skip every
     decorative animation and glow — scrolling stays at the display's
     refresh rate even on older phones */
  useEffect(() => {
    const root = document.documentElement;
    let idle = 0;
    let armed = false;
    /* One-time self check: if the first real gesture does not hold ~40 fps we
       stop paying for every blur and endless decorative animation for the rest
       of the session. Cheap phones then look flat instead of feeling broken. */
    let probed = root.classList.contains("rv-lean");
    const probeFrames = () => {
      if (probed) return;
      probed = true;
      let n = 0, spent = 0, prev = 0;
      const tick = (now: number) => {
        if (document.visibilityState === "visible" && prev) { spent += now - prev; n++; }
        prev = now;
        if (n < 36) { requestAnimationFrame(tick); return; }
        if (spent / n > 19) root.classList.add("rv-lean");
      };
      requestAnimationFrame(tick);
    };
    // one class flip per gesture, never one per scroll event: every flip makes
    // the browser restyle the whole menu tree
    const mark = () => {
      if (!armed) {
        armed = true;
        if (!root.classList.contains("rv-scroll")) root.classList.add("rv-scroll");
        probeFrames();
      }
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        armed = false;
        root.classList.remove("rv-scroll");
      }, 140);
    };
    window.addEventListener("scroll", mark, { capture: true, passive: true });
    window.addEventListener("touchmove", mark, { passive: true });
    window.addEventListener("wheel", mark, { passive: true });
    return () => {
      window.clearTimeout(idle);
      window.removeEventListener("scroll", mark, { capture: true } as EventListenerOptions);
      window.removeEventListener("touchmove", mark);
      window.removeEventListener("wheel", mark);
      root.classList.remove("rv-scroll");
    };
  }, []);
  /* the lobby channel lives for the whole session so unread counts work anywhere */
  useEffect(() => {
    startGlobalChat();
  }, []);
  /* RayCoins/gems the developer deposits from the admin panel land here: runs for
     both signed-in accounts (across all devices linked to user_id) AND guests */
  const [gift, setGift] = useState<{ coins: number; gems: number } | null>(null);
  useEffect(() => {
    let alive = true;
    let claiming = false;
    let started = 0;
    /* a single hung request must never freeze the payout loop for the session */
    const wait = <T,>(p: Promise<T>, ms: number) =>
      Promise.race([p, new Promise<undefined>((r) => window.setTimeout(r, ms))]);
    const pull = async (ensurePlayer = false) => {
      if (claiming && Date.now() - started < 20000) return;
      claiming = true;
      started = Date.now();
      try {
        if (ensurePlayer) {
          await wait(joinCloudSafe(), 5000);
          if (authUser()) await wait(linkAccount(), 5000);
        }
        const g = await claimGrants();
        if (!alive || (!g.coins && !g.gems)) return;
        if (g.coins) addCoins(g.coins);
        if (g.gems) addGems(g.gems);
        sfx.coin();
        setGift({ coins: g.coins, gems: g.gems });
        window.setTimeout(() => alive && setGift(null), 6500);
      } finally {
        claiming = false;
      }
    };
    const onClaimNow = () => void pull(false);
    const onAuthChanged = () => void pull(true);
    const onWake = () => {
      if (document.visibilityState === "visible") void pull(false);
    };
    void pull(true);
    const timer = window.setInterval(() => void pull(false), 15_000);
    window.addEventListener("raven-claim-now", onClaimNow);
    window.addEventListener("raven-auth-changed", onAuthChanged);
    window.addEventListener("online", onClaimNow);
    document.addEventListener("visibilitychange", onWake);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("raven-claim-now", onClaimNow);
      window.removeEventListener("raven-auth-changed", onAuthChanged);
      window.removeEventListener("online", onClaimNow);
      document.removeEventListener("visibilitychange", onWake);
    };
  }, []);
  /* live room-invite toast banner (works for friends and online invites) */
  const [roomInvite, setRoomInvite] = useState<RoomInvite | null>(null);
  const [joinCode, setJoinCode] = useState<string>("");
  useEffect(() => {
    let alive = true;
    const pollInv = async () => {
      if (document.visibilityState !== "visible") return;
      const list = await invitesIn();
      if (!alive) return;
      if (list.length) setRoomInvite(list[0]);
    };
    void pollInv();
    const timer = window.setInterval(() => void pollInv(), 15_000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);
  const [warp, setWarp] = useState(false);
  const [splash, setSplash] = useState(() => {
    try {
      return sessionStorage.getItem(SPLASH_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const lang=useLang();
  /* language direction */
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL(lang) ? "rtl" : "ltr";
    document.body.setAttribute("data-lang", lang);
  }, [lang]);

  useEffect(()=>syncDay(),[]);
  /* unlock WebAudio on the first user gesture */
  useEffect(() => {
    const unlock = () => {
      sfx.setVolume(getSave().settings.volume);
      sfx.resume();
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const finishSplash = useCallback(() => {
    setSplash(false);
    try {
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      /* ignore */
    }
  }, []);

  const go = useCallback((s: Screen) => setScreen(s), []);
  const toMenu = useCallback(() => {
    setScreen("menu");
  }, []);

  /** the spinning-screen transition that plays before the arena appears */
  const spinInto = useCallback((then: () => void) => {
    sfx.resume();
    enterFullscreen();
    setWarp(true);
    window.setTimeout(() => {
      then();
      setWarp(false);
    }, 760);
  }, []);

  const start = useCallback(() => {
    /* a lobby match is always offline: never inherit the room of a previous
       networked match */
    clearPendingMatch();
    spinInto(() => {
      setMatchKey((k) => k + 1);
      setScreen("game");
    });
  }, [spinInto]);

  const exitGame = useCallback(()=>{clearPendingMatch();setScreen("menu")},[]);
  const replay = useCallback(()=>setMatchKey(k=>k+1),[]);

  return (
    <Stage>
      <MenuSound active={screen!=="game"&&!warp}/>
      <div className="absolute inset-0 overflow-hidden bg-[#070b16] text-white" style={{ fontFamily: "var(--font-body)" }}>
        {/* the lobby stays on screen; it pauses under every full-screen menu */}
        <div className={screen === "menu" || screen === "game" ? "absolute inset-0" : "pointer-events-none absolute inset-0"}>
          {screen !== "game" && <MainMenu go={go} covered={screen !== "menu"} />}
        </div>

        {screen !== "menu" && screen !== "game" && (
          <div className="rv-page absolute inset-0 z-40" data-screen={screen}>
            <div className="relative h-full w-full overflow-hidden">
              {screen === "play" && <PlaySetupScreen back={toMenu} start={start} />}
              {screen === "maps" && <MapSelectScreen back={toMenu} />}
              {screen === "characters" && <SkinScreen mode="characters" back={toMenu} />}
              {screen === "weapons" && <WeaponScreen back={toMenu} />}
              {screen === "shop" && <SkinScreen mode="shop" back={toMenu} />}
              {screen === "settings" && <SettingsScreen back={toMenu} />}
              {screen === "profile" && <ProfileScreen back={toMenu} />}

              {screen === "missions" && <MissionsScreen back={toMenu} />}
              {screen === "wheel" && <WheelScreen back={toMenu} />}
              {screen === "gift" && <GiftCodes back={toMenu} />}
              {screen === "account" && <CloudAccount back={toMenu} start="account" onSocial={() => go("social")} />}
              {screen === "online" && <RoomsScreen back={toMenu} onPlay={() => go("game")} initialCode={joinCode} onClearCode={() => setJoinCode("")} />}
              {screen === "board" && <SocialScreen back={toMenu} start="board" onRoom={(c) => { setJoinCode(c); go("online"); }} />}
              {screen === "social" && <SocialScreen back={toMenu} start="board" onRoom={(c) => { setJoinCode(c); go("online"); }} />}
              {screen === "friends" && <SocialScreen back={toMenu} start="friends" onRoom={(c) => { setJoinCode(c); go("online"); }} />}
              {(screen==="pass"||screen==="crate") && <LocalHub page={screen} back={toMenu} go={go}/>}
            </div>
          </div>
        )}

        {screen === "game" && (
          <div key={matchKey} className="anim-spin-in absolute inset-0">
            <GameScreen
              onExit={exitGame}
              onReplay={replay}
            />
          </div>
        )}
        {gift && (
          <div className="pointer-events-none absolute inset-x-0 top-[max(6px,env(safe-area-inset-top))] z-[60] flex justify-center anim-fade" dir="ltr">
            <div className="flex items-center gap-2 rounded-full border border-amber-300/50 bg-[#1a1206]/90 px-3 py-1.5 text-[12px] font-black text-amber-100 shadow-lg">
              <span className="text-[14px]">🎁</span>
              {gift.coins > 0 && <span dir="ltr">+{gift.coins.toLocaleString()} {lang === "fa" ? "ری‌کوین" : "RayCoins"}</span>}
              {gift.gems > 0 && <span dir="ltr" className="text-fuchsia-200">+{gift.gems.toLocaleString()} ◆</span>}
              <span className="text-white/55">{lang === "fa" ? "واریز شد" : "deposited"}</span>
            </div>
          </div>
        )}
        {roomInvite && screen !== "game" && (
          <div className="absolute inset-x-0 top-[max(44px,env(safe-area-inset-top))] z-[61] flex justify-center px-3 anim-fade" dir={isRTL(lang) ? "rtl" : "ltr"}>
            <div className="flex items-center gap-2 rounded-[14px] border border-cyan-300/55 bg-[#071426]/95 px-3 py-2 text-[12px] shadow-xl">
              <b className="text-cyan-200">{roomInvite.from_name}</b>
              <span className="text-white/65">{lang === "fa" ? `دعوت به ${roomInvite.mode}` : `invited you (${roomInvite.mode})`}</span>
              <button
                type="button"
                onClick={() => {
                  const inv = roomInvite;
                  setRoomInvite(null);
                  void inviteSeen(inv.id);
                  setJoinCode(inv.code);
                  sfx.buy();
                  go("online");
                }}
                className="rounded-[8px] bg-emerald-400 px-2.5 py-1 text-[11px] font-black text-black"
              >
                {lang === "fa" ? "قبول" : "join"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const inv = roomInvite;
                  setRoomInvite(null);
                  void inviteSeen(inv.id);
                  sfx.back();
                }}
                className="rounded-[8px] border border-white/20 px-2 py-1 text-[11px] font-black text-white/70"
              >
                {lang === "fa" ? "رد" : "dismiss"}
              </button>
            </div>
          </div>
        )}
        {warp && <WarpTransition />}
        {splash && <Splash onDone={finishSplash} />}
      </div>
    </Stage>
  );
}
