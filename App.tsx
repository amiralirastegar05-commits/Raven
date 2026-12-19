import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import GameScreen from "./GameScreen";
import { MainMenu, MapSelectScreen, PlaySetupScreen, ProfileScreen, SettingsScreen, SkinScreen, WeaponScreen, type Screen } from "./MenuScreens";
import OnlineScreen from "./OnlineScreen";
import Leaderboard from "./Leaderboard";
import { AccountScreen, FriendsScreen, MissionsScreen, WheelScreen } from "./Extras";
import { Splash, WarpTransition } from "./Intro";
import { enterFullscreen } from "./common";
import { sfx } from "./audio";
import { addCoins, addGems, getSave } from "./storage";
import { chatWipe, claimGrants } from "./cloud";
import { startProgressSync } from "./sync";
import { syncDay } from "./progress";
import { isRTL, useLang } from "./i18n";
import { Icon } from "./icons";
import { NetSession, type MatchConfig } from "./net";
import { InviteBanner, useRoomInvites } from "./Rooms";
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

  const drag = useRef<{ id: number; x: number; y: number; el: HTMLElement; sl: number; st: number } | null>(null);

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
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, el, sl: el.scrollLeft, st: el.scrollTop };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dl = toStageDelta(e.clientX - d.x, e.clientY - d.y);
        d.el.scrollLeft = d.sl - dl.x;
        d.el.scrollTop = d.st - dl.y;
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      onLostPointerCapture={() => {
        drag.current = null;
      }}
    >
      {children}
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [matchKey, setMatchKey] = useState(0);
  const [warp, setWarp] = useState(false);
  const [splash, setSplash] = useState(() => {
    try {
      return sessionStorage.getItem(SPLASH_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [netMatch, setNetMatch] = useState<MatchConfig | null>(null);
  const netRef = useRef<NetSession | null>(null);
  if (!netRef.current) netRef.current = new NetSession();
  const net = netRef.current;
  const lang = useLang();

  /* room invites land as a banner: tap join and the room opens by itself */
  const [joinCode, setJoinCode] = useState<string | null>(null);
  const { list: invites, drop: dropInvite } = useRoomInvites(screen !== "game");

  /* language direction */
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL(lang) ? "rtl" : "ltr";
    document.body.setAttribute("data-lang", lang);
  }, [lang]);

  /* admin gifts land on boot, when the tab wakes up, after a match and every 90 s */
  const [gift, setGift] = useState<{ coins: number; gems: number; id: number } | null>(null);
  const drainGrants = useCallback(() => {
    void claimGrants().then((g) => {
      if (!g.coins && !g.gems) return;
      if (g.coins) addCoins(g.coins);
      if (g.gems) addGems(g.gems);
      setGift({ coins: g.coins, gems: g.gems, id: Date.now() });
    });
  }, []);

  /* wallet + inventory follow the signed-in account */
  useEffect(() => startProgressSync(), []);

  /* once a day ask the server to drop chat rows older than 24 hours */
  useEffect(() => {
    try {
      const day = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem("raven.chatwipe.v1") === day) return;
      localStorage.setItem("raven.chatwipe.v1", day);
      void chatWipe();
    } catch {
      /* private mode */
    }
  }, []);

  useEffect(() => {
    syncDay();
    drainGrants();
    const wake = () => {
      if (document.visibilityState === "visible") drainGrants();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", drainGrants);
    const timer = window.setInterval(drainGrants, 90000);
    return () => {
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("focus", drainGrants);
      window.clearInterval(timer);
    };
  }, [drainGrants]);

  /* a match just finished: collect anything the admin sent meanwhile */
  useEffect(() => {
    if (screen === "menu") drainGrants();
  }, [screen, drainGrants]);

  useEffect(() => {
    if (!gift) return;
    const id = window.setTimeout(() => setGift(null), 5000);
    return () => window.clearTimeout(id);
  }, [gift]);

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
    setNetMatch(null);
    spinInto(() => {
      setMatchKey((k) => k + 1);
      setScreen("game");
    });
  }, [spinInto]);

  const startNet = useCallback(
    (cfg: MatchConfig) => {
      setNetMatch(cfg);
      spinInto(() => {
        setMatchKey((k) => k + 1);
        setScreen("game");
      });
    },
    [spinInto]
  );

  const exitGame = useCallback(() => {
    if (netMatch) {
      net.leave();
      setNetMatch(null);
    }
    setScreen("menu");
  }, [net, netMatch]);

  const replay = useCallback(() => {
    if (netMatch) {
      net.leave();
      setNetMatch(null);
      setScreen("menu");
      return;
    }
    setMatchKey((k) => k + 1);
  }, [net, netMatch]);

  return (
    <Stage>
      <div className="absolute inset-0 overflow-hidden bg-[#070b16] text-white" style={{ fontFamily: "var(--font-body)" }}>
        {/* the lobby stays on screen; every other page opens as a card on top of it */}
        <div className={screen === "menu" || screen === "game" ? "absolute inset-0" : "pointer-events-none absolute inset-0"}>
          {screen !== "game" && <MainMenu go={go} covered={screen !== "menu"} />}
        </div>

        {screen !== "menu" && screen !== "game" && (
          <div className="absolute inset-0 z-40 flex items-stretch justify-center p-[clamp(6px,2.2vh,18px)] anim-fade">
            <div className="absolute inset-0" style={{ background: "rgba(3,7,18,.62)" }} />
            <div
              className="relative h-full w-full overflow-hidden rounded-[20px] border border-white/15"
              style={{ background: "#070b16", boxShadow: "0 26px 70px rgba(0,0,0,.75), 0 0 0 1px rgba(120,160,255,.22), inset 0 1px 0 rgba(255,255,255,.16)" }}
            >
              {screen === "play" && <PlaySetupScreen back={toMenu} start={start} />}
              {screen === "maps" && <MapSelectScreen back={toMenu} />}
              {screen === "characters" && <SkinScreen mode="characters" back={toMenu} />}
              {screen === "weapons" && <WeaponScreen back={toMenu} />}
              {screen === "shop" && <SkinScreen mode="shop" back={toMenu} />}
              {screen === "settings" && <SettingsScreen back={toMenu} />}
              {screen === "profile" && <ProfileScreen back={toMenu} />}
              {screen === "board" && <Leaderboard back={toMenu} />}
              {screen === "missions" && <MissionsScreen back={toMenu} />}
              {screen === "wheel" && <WheelScreen back={toMenu} />}
              {screen === "friends" && <FriendsScreen back={toMenu} />}
              {screen === "account" && <AccountScreen back={toMenu} />}
              {screen === "online" && (
                <OnlineScreen
                  session={net}
                  onBack={toMenu}
                  onLeave={() => {
                    setJoinCode(null);
                    toMenu();
                  }}
                  onStarted={startNet}
                  initialCode={joinCode || undefined}
                  autoJoin={!!joinCode}
                />
              )}
            </div>
          </div>
        )}

        {screen === "game" && (
          <div key={matchKey} className="anim-spin-in absolute inset-0">
            <GameScreen
              onExit={exitGame}
              onReplay={replay}
              net={netMatch ? net : null}
              match={netMatch}
            />
          </div>
        )}
        {screen !== "game" && invites[0] && (
          <InviteBanner
            invite={invites[0]}
            onJoin={() => {
              const c = invites[0].code;
              dropInvite(invites[0].id);
              setJoinCode(c);
              setScreen("online");
            }}
            onSkip={() => dropInvite(invites[0].id)}
          />
        )}
        {gift && (
          <div
            key={gift.id}
            className="glass anim-pop safe-pad pointer-events-none absolute inset-x-0 top-1 z-[80] mx-auto flex w-fit items-center gap-2 rounded-xl px-3 py-1.5"
            style={{ borderColor: "#fbbf24aa" }}
          >
            <Icon name="gift" size={16} color="#ffd54f" />
            <span className="text-[11px] font-black text-white">
              {lang === "fa" ? "از طرف مدیر:" : "From the admin:"}
              {gift.coins > 0 && <span className="ms-1 text-[#ffe27a]">{gift.coins.toLocaleString()} {lang === "fa" ? "سکه" : "coins"}</span>}
              {gift.gems > 0 && <span className="ms-1 text-[#ddd6fe]">{gift.gems.toLocaleString()} {lang === "fa" ? "الماس" : "gems"}</span>}
            </span>
          </div>
        )}
        {warp && <WarpTransition />}
        {splash && <Splash onDone={finishSplash} />}
      </div>
    </Stage>
  );
}
