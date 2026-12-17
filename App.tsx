import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import GameScreen from "./GameScreen";
import { MainMenu, MapSelectScreen, PlaySetupScreen, SettingsScreen, SkinScreen, type Screen } from "./MenuScreens";
import OnlineScreen from "./OnlineScreen";
import { Splash, WarpTransition } from "./Intro";
import { enterFullscreen } from "./common";
import { sfx } from "./audio";
import { getSave } from "./storage";
import { isRTL, useLang } from "./i18n";
import { NetSession, type MatchConfig } from "./net";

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

  const style: CSSProperties = forceLandscape
    ? {
        position: "fixed",
        top: 0,
        left: 0,
        width: `${dim.h}px`,
        height: `${dim.w}px`,
        transformOrigin: "top left",
        transform: `translateX(${dim.w}px) rotate(90deg)`,
      }
    : { position: "fixed", inset: 0 };

  return (
    <div style={style} className="overflow-hidden bg-[#070b16] text-white">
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

  /* language direction */
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRTL(lang) ? "rtl" : "ltr";
    document.body.setAttribute("data-lang", lang);
  }, [lang]);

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
        {screen === "menu" && <MainMenu go={go} />}
        {screen === "play" && <PlaySetupScreen back={toMenu} start={start} />}
        {screen === "maps" && <MapSelectScreen back={toMenu} />}
        {screen === "characters" && <SkinScreen mode="characters" back={toMenu} />}
        {screen === "shop" && <SkinScreen mode="shop" back={toMenu} />}
        {screen === "settings" && <SettingsScreen back={toMenu} />}
        {screen === "online" && <OnlineScreen session={net} onBack={toMenu} onLeave={toMenu} onStarted={startNet} />}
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
        {warp && <WarpTransition />}
        {splash && <Splash onDone={finishSplash} />}
      </div>
    </Stage>
  );
}
