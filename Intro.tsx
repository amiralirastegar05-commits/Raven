import { useEffect, useState } from "react";
import { useT } from "./i18n";
import { sfx } from "./audio";

/* ================================================================== */
/* animated logo intro (shown once per session, tap to skip)           */
/* ================================================================== */
export function Splash({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const a = window.setTimeout(() => setLeaving(true), 2350);
    const b = window.setTimeout(onDone, 3050);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [onDone]);

  const blocks = [
    { c: "#38bdf8", d: 0 },
    { c: "#f472b6", d: 0.08 },
    { c: "#fbbf24", d: 0.16 },
    { c: "#34d399", d: 0.24 },
  ];

  return (
    <div
      className="absolute inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden"
      style={{
        background: "radial-gradient(circle at 50% 45%, #1c3577 0%, #0d1633 45%, #05070f 100%)",
        animation: leaving ? "splashOut 0.7s cubic-bezier(.6,0,.8,.4) both" : undefined,
      }}
      onPointerDown={() => {
        sfx.resume();
        setLeaving(true);
        window.setTimeout(onDone, 380);
      }}
    >
      {/* rotating rays behind the logo */}
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[160vmax] w-[160vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.16]"
        style={{
          background: "conic-gradient(from 0deg, #ffffff 0deg 6deg, transparent 6deg 30deg)",
          animation: "logoRays 14s linear infinite",
        }}
      />

      {/* orbiting blocks */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0">
        {blocks.map((b, i) => (
          <span
            key={i}
            className="absolute h-4 w-4 rounded-[3px] shadow-lg"
            style={{
              background: b.c,
              boxShadow: `0 0 18px ${b.c}`,
              animation: `logoOrbit 2.6s cubic-bezier(.3,.7,.3,1) ${b.d}s both`,
              transform: `rotate(${i * 90}deg)`,
            }}
          />
        ))}
      </div>

      {/* logo */}
      <div className="relative flex flex-col items-center gap-2 px-6">
        <div className="flex items-end gap-1" style={{ animation: "logoDrop 0.6s cubic-bezier(.2,1.4,.4,1) both" }}>
          <span className="font-display block h-6 w-6 rounded-md" style={{ background: "#38bdf8", boxShadow: "0 0 16px #38bdf8" }} />
          <span className="font-display block h-9 w-9 rounded-md" style={{ background: "#fbbf24", boxShadow: "0 0 20px #fbbf24" }} />
          <span className="font-display block h-6 w-6 rounded-md" style={{ background: "#34d399", boxShadow: "0 0 16px #34d399" }} />
        </div>

        <div
          className="font-display font-logo text-center leading-none"
          style={{
            fontSize: "clamp(34px,12vh,84px)",
            color: "#ffb12e",
            textShadow: "0 5px 0 #9a3d00, 0 0 40px rgba(255,150,30,.75)",
            animation: "logoPop 0.75s cubic-bezier(.2,1.5,.35,1) 0.12s both",
          }}
        >
          BLOCK STRIKE
        </div>

        <div
          className="font-display tracking-[0.42em] text-[#7dd3fc]"
          style={{ fontSize: "clamp(10px,2.8vh,16px)", animation: "logoFade 0.7s ease 0.65s both" }}
        >
          {t("app.tagline")}
        </div>

        <div className="mt-3 h-1.5 w-44 overflow-hidden rounded-full bg-white/15" style={{ animation: "logoFade 0.5s ease 0.8s both" }}>
          <div className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] via-[#fbbf24] to-[#34d399]" style={{ animation: "logoLoad 2.1s ease-in-out both" }} />
        </div>
      </div>

      <div className="font-display absolute bottom-6 text-[11px] tracking-[0.3em] text-white/35" style={{ animation: "logoFade 0.6s ease 1.4s both" }}>
        {t("app.tagline")}
      </div>
    </div>
  );
}

/* ================================================================== */
/* screen-rotation transition used when a match starts                 */
/* ================================================================== */
export function WarpTransition() {
  return (
    <div className="pointer-events-none absolute inset-0 z-[110] overflow-hidden" style={{ perspective: "900px" }}>
      <div
        className="absolute inset-0"
        style={{
          background: "radial-gradient(circle at 50% 50%, #2a4bb0 0%, #0a1230 55%, #04060d 100%)",
          animation: "warpFade 0.82s ease-in-out both",
        }}
      />
      <div
        className="absolute left-1/2 top-1/2 h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2 opacity-25"
        style={{ background: "conic-gradient(from 90deg, #ffffff 0deg 5deg, transparent 5deg 26deg)", animation: "warpSpin 0.82s linear both" }}
      />
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          className="font-display font-logo text-center"
          style={{
            fontSize: "clamp(26px,9vh,64px)",
            color: "#ffb12e",
            textShadow: "0 0 36px rgba(255,180,40,.9)",
            animation: "warpLogo 0.82s cubic-bezier(.3,.9,.3,1) both",
          }}
        >
          BLOCK STRIKE
        </div>
      </div>
    </div>
  );
}
