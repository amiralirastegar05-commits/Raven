import { useCallback, useEffect, useState } from "react";
import GameScreen from "./ui/GameScreen";
import { MainMenu, MapSelectScreen, PlaySetupScreen, SettingsScreen, SkinScreen, type Screen } from "./ui/MenuScreens";
import { enterFullscreen } from "./ui/common";
import { sfx } from "./game/audio";
import { getSave } from "./game/storage";

export default function App() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [matchKey, setMatchKey] = useState(0);

  // unlock WebAudio on the first user gesture
  useEffect(() => {
    const unlock = () => {
      sfx.setVolume(getSave().settings.volume);
      sfx.resume();
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const go = useCallback((s: Screen) => setScreen(s), []);
  const toMenu = useCallback(() => setScreen("menu"), []);

  const start = useCallback(() => {
    sfx.resume();
    enterFullscreen();
    setMatchKey((k) => k + 1);
    setScreen("game");
  }, []);

  const replay = useCallback(() => {
    setMatchKey((k) => k + 1);
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#070b16] text-white" style={{ fontFamily: "var(--font-body)" }}>
      {screen === "menu" && <MainMenu go={go} />}
      {screen === "play" && <PlaySetupScreen back={toMenu} start={start} />}
      {screen === "maps" && <MapSelectScreen back={toMenu} />}
      {screen === "characters" && <SkinScreen mode="characters" back={toMenu} />}
      {screen === "shop" && <SkinScreen mode="shop" back={toMenu} />}
      {screen === "settings" && <SettingsScreen back={toMenu} />}
      {screen === "game" && <GameScreen key={matchKey} onExit={toMenu} onReplay={replay} />}
    </div>
  );
}
