import { useEffect } from "react";
import { useSave } from "./storage";
import { sfx } from "./audio";
import { RavenMark } from "./Skyline";

export function Splash({ onDone }: { onDone: () => void }) {
  const save=useSave();
  useEffect(()=>{
    const timer=window.setTimeout(onDone,2050);
    return ()=>window.clearTimeout(timer);
  },[onDone]);
  return <button type="button" className="rv-splash" dir="ltr" onClick={()=>{sfx.resume();onDone();}}>
    <RavenMark/><span className="rv-intro-meter"/><span>{save.langSet && save.lang==="en"?"Tap to skip":"برای رد کردن بزن"}</span>
  </button>;
}

export function WarpTransition(){
  return <div className="rv-transfer" dir="ltr"><RavenMark/><i/></div>;
}

