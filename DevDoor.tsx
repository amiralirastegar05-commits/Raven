import { useCallback, useEffect, useRef, useState } from "react";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import DevPanel, { ADMIN_PASSWORD } from "./DevPanel";

/**
 * The way in: keep a finger on the raven mark in the main menu for ten seconds.
 * A golden ring fills while you hold, then a keypad asks for the developer key
 * (the senior console keeps its own, different key).
 */
export function useDevDoor() {
  const [pct, setPct] = useState(0);
  const [ask, setAsk] = useState(false);
  const [open, setOpen] = useState(false);
  const raf = useRef(0);
  const started = useRef(0);
  const holding = useRef(false);

  const stop = useCallback(() => {
    holding.current = false;
    cancelAnimationFrame(raf.current);
    if (!ask) setPct(0);
  }, [ask]);

  const begin = useCallback(() => {
    if (holding.current || open) return;
    holding.current = true;
    started.current = performance.now();
    const step = () => {
      if (!holding.current) return;
      const p = Math.min(1, (performance.now() - started.current) / 10000);
      setPct(p);
      if (p >= 0.999) {
        holding.current = false;
        sfx.buy();
        setAsk(true);
        return;
      }
      raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
  }, [open]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return { pct, ask, setAsk, open, setOpen, begin, stop };
}

export function DevDoor({ pct, ask, setAsk, open, setOpen }: {
  pct: number;
  ask: boolean;
  setAsk: (v: boolean) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const fa = useLang() === "fa";
  return (
    <>
      {pct > 0.02 && pct < 1 && !ask && (
        <span className="rv-latch" aria-hidden>
          <svg viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15" />
            <circle cx="18" cy="18" r="15" style={{ strokeDashoffset: 94.2 * (1 - pct) }} />
          </svg>
        </span>
      )}
      {ask && (
        <Keypad
          fa={fa}
          onClose={() => { setAsk(false); }}
          onOk={() => { setAsk(false); setOpen(true); }}
        />
      )}
      {open && <DevPanel onClose={() => setOpen(false)} />}
    </>
  );
}

function Keypad({ fa, onClose, onOk }: { fa: boolean; onClose: () => void; onOk: () => void }) {
  const [code, setCode] = useState("");
  const [bad, setBad] = useState(false);
  const press = (d: string) => {
    sfx.click();
    const next = (code + d).slice(0, 8);
    setCode(next);
    setBad(false);
    if (next.length === 8) {
      window.setTimeout(() => {
        if (next === ADMIN_PASSWORD) {
          sfx.buy();
          onOk();
        } else {
          sfx.error();
          setBad(true);
          setCode("");
        }
      }, 120);
    }
  };
  return (
    <div className="fixed inset-0 z-[75] grid place-items-center p-3" dir={fa ? "rtl" : "ltr"} style={{ background: "rgba(3,6,14,.9)" }}>
      <div className="w-full max-w-[330px] rounded-[16px] border p-3" style={{ borderColor: bad ? "rgba(248,113,113,.7)" : "rgba(250,204,21,.45)", background: "linear-gradient(180deg,#0b1424,#060a14)", boxShadow: "0 0 40px rgba(250,204,21,.18)" }}>
        <div className="mb-2 text-center text-[13px] font-black text-amber-200">{fa ? "کد توسعه‌دهنده" : "developer key"}</div>
        <div className="mb-3 flex justify-center gap-1.5" dir="ltr">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="grid h-8 w-6 place-items-center rounded-[6px] border text-[13px] font-black"
              style={{ borderColor: i < code.length ? "rgba(250,204,21,.8)" : "rgba(255,255,255,.18)", color: "#fde68a" }}>
              {i < code.length ? "•" : ""}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} type="button" onClick={() => press(d)} className="h-10 rounded-[9px] border border-white/15 bg-white/5 text-[16px] font-black text-white active:scale-95">{d}</button>
          ))}
          <button type="button" onClick={() => { setCode(""); setBad(false); }} className="h-10 rounded-[9px] border border-white/15 bg-white/5 text-[11px] font-black text-white/60">{fa ? "پاک" : "clear"}</button>
          <button type="button" onClick={() => press("0")} className="h-10 rounded-[9px] border border-white/15 bg-white/5 text-[16px] font-black text-white active:scale-95">0</button>
          <button type="button" onClick={onClose} className="h-10 rounded-[9px] border border-white/15 bg-white/5 text-[11px] font-black text-white/60">{fa ? "بستن" : "close"}</button>
        </div>
        {bad && <div className="mt-2 text-center text-[11px] font-bold text-red-300">{fa ? "کد اشتباه است" : "wrong key"}</div>}
      </div>
    </div>
  );
}
