import { posters } from "./StormArt";
import { useEffect, useState } from "react";
import { Maximize, Minimize, Play } from "lucide-react";
import { getMap, mapPreviewURL } from "./maps";
import deck from "./assets/nightfall/tehran.webp";
import circuit from "./assets/nightfall/circuit.webp";
import island from "./assets/nightfall/island.webp";
import ember from "./assets/nightfall/ember.webp";
import glacier from "./assets/nightfall/glacier.webp";
import contract from "./assets/skyline/contract.webp";
import squad from "./assets/skyline/squad.webp";
import cache from "./assets/skyline/cache.webp";
import armory from "./assets/skyline/armory.webp";
import milad from "./assets/skyline/maps/milad.webp";
import city from "./assets/skyline/maps/city.webp";
import desert from "./assets/skyline/maps/desert.webp";
import industrial from "./assets/skyline/maps/industrial.webp";
import jungle from "./assets/skyline/maps/jungle.webp";
import ice from "./assets/skyline/maps/ice.webp";
import cyber from "./assets/skyline/maps/cyber.webp";
import harbor from "./assets/skyline/maps/harbor.webp";
import citadel from "./assets/skyline/maps/citadel.webp";
import shipment from "./assets/skyline/maps/shipment.webp";
import villa from "./assets/skyline/maps/villa.webp";
import vault from "./assets/skyline/maps/vault.webp";

// Share a single inlined image between markup and backgrounds in the portable build.
for (const [name,src] of Object.entries({deck,contract,cache,squad,island,ember,glacier})){
  document.documentElement.style.setProperty("--rv-"+name, 'url("'+src+'")');
}
const atlas: Record<string,string> = { milad, city, desert, industrial, jungle, ice, cyber, harbor, citadel, shipment, villa, vault, circuit, island,neocity:posters.neocity,bunker3:posters.bunker3,subway:posters.subway,arctic:posters.arctic,gulf:posters.gulf };
export const art = { deck, contract, squad, cache, armory, circuit, island, glacier, ember };
export function locationArt(id:string, schematic = false) {
  if (id === "random") return deck;
  if (schematic || !atlas[id]) return mapPreviewURL(getMap(id));
  return atlas[id];
}

/** Hand-drawn logotype and bird silhouette. Keep the stencil readable at HUD size. */
export function RavenMark() {
  return <svg className="rv-mark" viewBox="0 0 317 62" role="img" aria-label="Raven" fill="currentColor">
    <path fill="var(--sun)" fillRule="evenodd" d="M0 1 45 9 60 20 73 23 77 36 59 30 51 34 38 61 31 46 39 35 23 40 16 29 38 26 12 24 7 17 35 19 5 10Z M44 17 54 21 50 24 45 22Z"/>
    <g transform="translate(86 10) skewX(-9)" fillRule="evenodd">
      <path d="M0 0H36L43 7V21L35 28 45 42H29L17 24V20H30V11H13V42H0Z"/>
      <path d="M43 42 61 0H78L95 42H81L70 12 64 27H72L76 37H60L58 42Z"/>
      <path d="M82 0H96L106 28 117 0H131L113 42H98Z"/>
      <path d="M133 0H175L171 11H146V16H169L165 26H146V31H174L170 42H133Z"/>
      <path d="M178 42V0H192L211 22V0H224V42H211L191 20V42Z"/>
    </g>
  </svg>
}

export function Fullscreen({fa}:{fa:boolean}) {
  const [on,setOn] = useState(!!document.fullscreenElement);
  useEffect(()=>{
    const sync = () => setOn(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);
  if (!document.fullscreenEnabled) return null;
  return <button className="rv-icon rv-full" title={on ? fa ? "خروج از تمام‌صفحه" : "Exit fullscreen" : fa ? "تمام‌صفحه" : "Fullscreen"}
    onClick={()=>{ (on ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(()=>{}); }}>
    {on?<Minimize/>:<Maximize/>}
  </button>;
}

export function Launch({label, action, disabled=false,submit=false}:{label:string; action?:()=>void; disabled?:boolean;submit?:boolean}) {
  return <button type={submit?"submit":"button"} disabled={disabled} onClick={action} className="rv-launch" dir="ltr">
    <Play fill="currentColor" strokeWidth={1}/><span dir="auto">{label}</span><i aria-hidden="true"/>
  </button>;
}

