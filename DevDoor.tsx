import { useCallback, useEffect, useRef, useState } from "react";
import { sfx } from "./audio";
import { useLang } from "./i18n";
import { authUser, isAdmin } from "./cloud";
import DevPanel from "./DevPanel";

/**
 * The way in: tap the raven logotype ten times in a row (each tap within two
 * seconds of the previous one) and the console asks the server whether this
 * account is the creator. Nothing is drawn while tapping — no counter, no bar.
 * Access is checked server-side against the signed-in creator account — no
 * passwords are shipped in the client bundle.
 */
const TAPS = 10;
const GAP = 2000;

export function useDevDoor() {
  const [ask, setAsk] = useState(false);
  const [open, setOpen] = useState(false);
  const taps = useRef<number[]>([]);

  const tap = useCallback(() => {
    if (open) return;
    const now = performance.now();
    taps.current = taps.current.filter((t) => now - t < GAP);
    taps.current.push(now);
    // quiet audible ticks only once the runner is clearly on to something
    if (taps.current.length >= 5) sfx.tick();
    if (taps.current.length >= TAPS) {
      taps.current = [];
      setAsk(true);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    taps.current = [];
  }, [open]);

  return { ask, setAsk, open, setOpen, tap };
}

export function DevDoor({ ask, setAsk, open, setOpen }: {
  ask: boolean;
  setAsk: (v: boolean) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const fa = useLang() === "fa";
  const [state, setState] = useState<"checking" | "signed_out" | "denied">("checking");

  useEffect(() => {
    if (!ask) return;
    let alive = true;
    if (!authUser()) {
      setState("signed_out");
      sfx.error();
      return;
    }
    setState("checking");
    void isAdmin().then((ok) => {
      if (!alive) return;
      if (ok) {
        sfx.buy();
        setAsk(false);
        setOpen(true);
      } else {
        sfx.error();
        setState("denied");
      }
    });
    return () => { alive = false; };
  }, [ask, setAsk]);

  if (!ask && !open) return null;

  return (
    <>
      {ask && (
        <div className="fixed inset-0 z-[75] grid place-items-center p-3" dir={fa ? "rtl" : "ltr"} style={{ background: "rgba(3,6,14,.9)" }}>
          <div className="w-full max-w-[330px] rounded-[16px] border p-4 text-center"
            style={{ borderColor: state === "checking" ? "rgba(34,211,238,.45)" : "rgba(248,113,113,.6)", background: "linear-gradient(180deg,#0b1424,#060a14)" }}>
            <div className="mb-2 text-[14px] font-black text-amber-200">{fa ? "بررسی دسترسی توسعه‌دهنده" : "Developer access"}</div>
            <div className="mb-3 text-[12px] leading-relaxed text-white/70">
              {state === "checking"
                ? (fa ? "در حال بررسی حساب سازنده روی سرور…" : "Verifying creator account on server…")
                : state === "signed_out"
                  ? (fa ? "اول از بخش «حساب» با ایمیل سازنده وارد شو." : "Sign in with a creator account from the Account screen first.")
                  : (fa ? "این حساب دسترسی توسعه‌دهنده ندارد." : "This account does not have developer access.")}
            </div>
            <button type="button" onClick={() => setAsk(false)}
              className="rounded-[9px] border border-white/20 bg-white/10 px-4 py-1.5 text-[12px] font-black text-white">
              {fa ? "بستن" : "close"}
            </button>
          </div>
        </div>
      )}
      {open && <DevPanel onClose={() => setOpen(false)} />}
    </>
  );
}
