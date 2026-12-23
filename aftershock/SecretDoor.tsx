import { useState } from "react";
import { sfx } from "./audio";
import { BUILD_TAG } from "./build";
import DevPanel, { ADMIN_PASSWORD } from "./DevPanel";

/** the tiny build label in the settings rail doubles as the way in */
export default function SecretDoor() {
  const [taps, setTaps] = useState(0);
  const [open, setOpen] = useState(false);
  const tap = () => {
    const n = taps + 1;
    if (n < 5) {
      sfx.click();
      setTaps(n);
      return;
    }
    setTaps(0);
    const code = window.prompt("developer key");
    if (code === ADMIN_PASSWORD) {
      sfx.buy();
      setOpen(true);
    } else if (code !== null) sfx.error();
  };
  return (
    <>
      <small dir="ltr" onClick={tap} style={{ cursor: "pointer", userSelect: "none" }}>RAVEN · {BUILD_TAG}</small>
      {open && <DevPanel onClose={() => setOpen(false)} />}
    </>
  );
}
