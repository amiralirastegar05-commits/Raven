import plate_atlas from "./assets/studio/atlas.webp";
import plate_awm from "./assets/studio/awm.webp";
import plate_cinder from "./assets/studio/cinder.webp";
import plate_comet from "./assets/studio/comet.webp";
import plate_drake from "./assets/studio/drake.webp";
import plate_dynamo from "./assets/studio/dynamo.webp";
import plate_falcon from "./assets/studio/falcon.webp";
import plate_ghost from "./assets/studio/ghost.webp";
import plate_harrier from "./assets/studio/harrier.webp";
import plate_heavy from "./assets/studio/heavy.webp";
import plate_lotusx from "./assets/studio/lotusx.webp";
import plate_lynx from "./assets/studio/lynx.webp";
import plate_nova from "./assets/studio/nova.webp";
import plate_prism from "./assets/studio/prism.webp";
import plate_rail from "./assets/studio/rail.webp";
import plate_reef from "./assets/studio/reef.webp";
import plate_rukh from "./assets/studio/rukh.webp";
import plate_seer from "./assets/studio/seer.webp";
import plate_sirocco from "./assets/studio/sirocco.webp";
import plate_snowfall from "./assets/studio/snowfall.webp";
import plate_solstice from "./assets/studio/solstice.webp";
import plate_surge from "./assets/studio/surge.webp";
import plate_titan from "./assets/studio/titan.webp";
import plate_tundra from "./assets/studio/tundra.webp";
import plate_umbra from "./assets/studio/umbra.webp";
import plate_viper from "./assets/studio/viper.webp";
import plate_zenith from "./assets/studio/zenith.webp";
const studio:Record<string,string>={atlas:plate_atlas,awm:plate_awm,cinder:plate_cinder,comet:plate_comet,drake:plate_drake,dynamo:plate_dynamo,falcon:plate_falcon,ghost:plate_ghost,harrier:plate_harrier,heavy:plate_heavy,lotusx:plate_lotusx,lynx:plate_lynx,nova:plate_nova,prism:plate_prism,rail:plate_rail,reef:plate_reef,rukh:plate_rukh,seer:plate_seer,sirocco:plate_sirocco,snowfall:plate_snowfall,solstice:plate_solstice,surge:plate_surge,titan:plate_titan,tundra:plate_tundra,umbra:plate_umbra,viper:plate_viper,zenith:plate_zenith};
import {profiles} from "./Forge";
import {isMelee} from "./weapons";
import type { WeaponId } from "./weapons";
import { getCharm, getScope, getSticker, type AttachmentSet } from "./attachments";

/* ------------------------------------------------------------------ */
/* hand drawn side views — no emoji, no bitmaps, scales to any size     */
/* ------------------------------------------------------------------ */

type Parts = {
  /** overall silhouette kind */
  body: "bolt" | "bullpup" | "heavy" | "rail" | "rifle" | "pump" | "pistol";
  metal: string;
  dark: string;
  wood?: string;
  accent: string;
};

const LOOK: Record<WeaponId, Parts> = {
atlas:{"body":"bolt","metal":"#ab874f","dark":"#162332","accent":"#c6edfa"},
seer:{"body":"rail","metal":"#337286","dark":"#162332","accent":"#3df1a6"},
sirocco:{"body":"heavy","metal":"#bca581","dark":"#162332","accent":"#fccc66"},
reef:{"body":"bullpup","metal":"#315966","dark":"#162332","accent":"#ff7081"},
cinder:{"body":"rifle","metal":"#673a3f","dark":"#162332","accent":"#ff8643"},
prism:{"body":"bolt","metal":"#877acb","dark":"#162332","accent":"#c5a3ff"},
snowfall:{"body":"rail","metal":"#e7e9ef","dark":"#162332","accent":"#77efff"},
rukh:{"body":"heavy","metal":"#383f4c","dark":"#162332","accent":"#ffca45"},
lotusx:{"body":"bullpup","metal":"#a16d8e","dark":"#162332","accent":"#f479bc"},
harrier:{"body":"rifle","metal":"#617258","dark":"#162332","accent":"#99ef68"},
comet:{"body":"bolt","metal":"#574248","dark":"#162332","accent":"#fc846c"},
dynamo:{"body":"rail","metal":"#455884","dark":"#162332","accent":"#49aaff"},
umbra:{"body":"heavy","metal":"#654699","dark":"#162332","accent":"#b58cff"},
zenith:{"body":"bullpup","metal":"#ac8443","dark":"#162332","accent":"#f1c955"},
surge:{"body":"rifle","metal":"#2c6e7c","dark":"#162332","accent":"#57fff9"},
karambit:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#59edce"},
balisong:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#b989fa"},
sabre:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#f8be5e"},
katana:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#99daff"},
axe:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#ff9142"},
machete:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#80d575"},
hammer:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#ec5663"},
knuckle:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#ffe196"},
rift:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#a684ff"},
trident:{"body":"bolt","metal":"#8aa7be","dark":"#13202e","accent":"#4affff"},

  lynx:{body:"rifle",metal:"#94bdc7",dark:"#1c3448",accent:"#36e4f6"},
  solstice:{body:"heavy",metal:"#e8ad66",dark:"#31262e",accent:"#ff8837"},
  awm: { body: "bolt", metal: "#6b7480", dark: "#232830", wood: "#7a5631", accent: "#6ad0ff" },
  rail: { body: "rail", metal: "#a9e2ef", dark: "#1f3b45", accent: "#7ef0ff" },
  heavy: { body: "heavy", metal: "#9a8a68", dark: "#312a20", wood: "#5b4326", accent: "#ffb12e" },
  viper: { body: "bullpup", metal: "#46614f", dark: "#16241d", accent: "#34d399" },
  nova: { body: "bolt", metal: "#9a9ee4", dark: "#22233d", accent: "#a78bfa" },
  titan: { body: "heavy", metal: "#d8b354", dark: "#362d1c", wood: "#7a5c22", accent: "#f59e0b" },
  ghost: { body: "rifle", metal: "#68784f", dark: "#1b2216", accent: "#a3e635" },
  falcon:{"body":"bolt","metal":"#9bdd67","dark":"#1d3134","accent":"#9bdd67"},
  tundra:{"body":"rail","metal":"#83cfff","dark":"#1d3134","accent":"#83cfff"},
  drake:{"body":"rail","metal":"#ff485d","dark":"#22344b","accent":"#ff485d"},
  knife:{"body":"pistol","metal":"#82f0ed","dark":"#1d3134","accent":"#82f0ed"},
  smg: { body: "rifle", metal: "#3d4753", dark: "#1c2430", accent: "#3ef5c4" },
  ar: { body: "rifle", metal: "#4a5361", dark: "#20262f", accent: "#ffb54a" },
  sg: { body: "pump", metal: "#4f5866", dark: "#221c16", wood: "#5a3f26", accent: "#ff7a3c" },
  pistol: { body: "pistol", metal: "#59636f", dark: "#191f27", accent: "#5cf0ff" },
};

/** length of the barrel per silhouette, in viewBox units */
/** hex helpers so the metal never crushes to pure black on dark cards */
const toRgb = (c: string) => {
  const h = c.replace("#", "");
  const n = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)] as const;
};
const mix = (a: string, b: string, t: number) => {
  const A = toRgb(a);
  const B = toRgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("")}`;
};

const REACH: Record<Parts["body"], number> = { bolt: 84, rail: 92, heavy: 86, bullpup: 78, rifle: 80, pump: 78, pistol: 62 };

export default function WeaponArt({
  id,
  className = "",
  level = 1,
  attachments,
}: {
  id: WeaponId;
  className?: string;
  level?: number;
  /** the optic / charm / sticker currently bolted on */
  attachments?: AttachmentSet;
}) {
  if(isMelee(id)){
    const c=LOOK[id].accent;
    return <svg viewBox="-30 -26 124 54" className={className} aria-label={id} role="img">
    <g transform="scale(1 -1)"><rect x="-26" y="-4" width="32" height="8" fill="#6a7685"/><rect x="-4" y="-8" width="4" height="16" fill={c}/>
    {[1,2,3,4].map(i=><path key={i} d={"M"+(-6-i*4)+" -4l2 8"} stroke={c} strokeWidth="2"/>)}<polygon points={profiles[id].map(p=>p.join(",")).join(" ")} fill="#c6d8e6" stroke={c} strokeWidth="1.5"/></g></svg>
  }
  const L = LOOK[id] ?? LOOK.awm;
  const optic = attachments ? getScope(attachments.scope) : null;
  const charm = attachments ? getCharm(attachments.charm) : null;
  const sticker = attachments ? getSticker(attachments.sticker) : null;
  if(studio[id])return <svg viewBox="0 0 768 236" role="img" aria-label={id} className={className} preserveAspectRatio="xMidYMid meet">
   <image href={studio[id]} x="0" y="0" width="768" height="236"/>
   {level>=5&&<path d="M296 124l13 -3 13 3 -11 9Z" fill="#ffdb72"/>}
   {charm&&charm.id!=="none"&&<g><path d="M370 139v43" stroke={charm.color2} strokeWidth="4"/><path d="M370 165l12 15 -12 18 -12 -18Z" fill={charm.color}/></g>}
   {sticker&&sticker.id!=="none"&&<path d="M339 108l16 -2 6 13 -15 9 -9 -7Z" stroke={sticker.color2} fill={sticker.color} strokeWidth="3"/>}
  </svg>
  const u = `w-${id}`;
  const reach = REACH[L.body];
  const gold = level >= 5;
  return (
    <svg viewBox="0 0 128 44" className={className} preserveAspectRatio="xMidYMid meet" role="img" aria-label={id}>
      <defs>
        <linearGradient id={`${u}-metal`} x1="0" y1="0" x2="0.15" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="0.16" stopColor={L.metal} />
          <stop offset="0.62" stopColor={mix(L.metal, L.dark, 0.5)} />
          <stop offset="1" stopColor={mix(L.dark, "#8fa6c4", 0.38)} />
        </linearGradient>
        <linearGradient id={`${u}-dark`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix(L.dark, L.metal, 0.35)} />
          <stop offset="1" stopColor={mix(L.dark, "#8fa6c4", 0.3)} />
        </linearGradient>
        <linearGradient id={`${u}-wood`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={L.wood ?? L.dark} />
          <stop offset="1" stopColor={mix(L.wood ?? L.dark, "#2a1a08", 0.55)} />
        </linearGradient>
        <radialGradient id={`${u}-lens`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.28" stopColor={L.accent} />
          <stop offset="1" stopColor="#04121a" />
        </radialGradient>
        <filter id={`${u}-glow`} x="-30%" y="-60%" width="170%" height="230%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* soft shadow so the rifle sits on the card instead of floating */}
      <ellipse cx="64" cy="39" rx="46" ry="3" fill="#000" opacity="0.45" />

      <g filter={level >= 3 ? `url(#${u}-glow)` : undefined}>
        {/* ---------------- stock ---------------- */}
        {L.body === "pump" ? (
          <path d="M2 21 L16 19 L18 27 L4 29 Z" fill={`url(#${u}-wood)`} stroke="#00000066" strokeWidth="0.8" />
        ) : L.body === "pistol" ? null : L.body === "bullpup" ? (
          <path d="M6 18 L30 16 L32 26 L8 28 Z" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.8" />
        ) : (
          <>
            <path d="M3 20 L17 17.5 L19 26 L7 28.5 Z" fill={`url(#${u}-wood)`} stroke="#00000066" strokeWidth="0.8" />
            <path d="M3 20 L8 19.5 L9 27 L7 28.5 Z" fill="#00000044" />
            {/* cheek rest */}
            <rect x="10" y="15.5" width="9" height="2.6" rx="1.2" fill={L.dark} stroke="#00000055" strokeWidth="0.6" />
          </>
        )}

        {/* ---------------- receiver ---------------- */}
        {L.body === "pistol" ? (
          <>
            <rect x="24" y="14" width="40" height="9" rx="1.6" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.8" />
            <rect x="26" y="15.4" width="34" height="1.5" rx="0.7" fill="#ffffff" opacity="0.22" />
            {/* slide serrations */}
            {Array.from({ length: 4 }).map((_, i) => (
              <rect key={i} x={30 + i * 3.4} y="17.4" width="1" height="4.4" fill="#00000055" />
            ))}
            <path d="M28 22.4 L25.5 36 L37 36 L39.5 22.4 Z" fill={`url(#${u}-dark)`} stroke="#00000066" strokeWidth="0.7" />
            <path d="M31 25 L30 33" stroke="#ffffff" strokeWidth="0.7" opacity="0.18" />
            <rect x="38" y="22.6" width="3" height="1.4" rx="0.4" fill={L.dark} />
          </>
        ) : (
          <>
            <rect x="14" y="15.6" width="40" height="9.4" rx="1.7" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.8" />
            <rect x="15" y="16.8" width="38" height="1.6" rx="0.8" fill="#ffffff" opacity="0.2" />
            {/* ejection port + charging handle */}
            <rect x="26" y="18.6" width="10" height="3.2" rx="0.8" fill="#05070c" opacity="0.75" />
            <rect x="24" y="18.2" width="2.4" height="4" rx="0.6" fill={L.metal} opacity="0.8" />
            {/* fire selector */}
            <circle cx="20" cy="22" r="1.1" fill={L.accent} opacity="0.9" />
            {/* rail on top of the receiver */}
            {Array.from({ length: 9 }).map((_, i) => (
              <rect key={i} x={17 + i * 3.4} y="14.2" width="2.2" height="1.5" rx="0.3" fill="#05070c" opacity="0.65" />
            ))}
          </>
        )}

        {/* ---------------- barrel assembly ---------------- */}
        {L.body === "pump" ? (
          <>
            <rect x="50" y="15.8" width={reach - 46} height="5.4" rx="1" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.7" />
            <rect x="44" y="21.4" width="30" height="5.6" rx="2.2" fill={`url(#${u}-wood)`} stroke="#00000055" strokeWidth="0.6" />
            <rect x="47" y="22.6" width="24" height="1.1" rx="0.5" fill="#ffffff" opacity="0.16" />
            <rect x={reach - 2} y="15" width="7" height="7" rx="1" fill={`url(#${u}-dark)`} />
            <circle cx={reach + 6} cy="18.5" r="1.7" fill="#05070c" />
          </>
        ) : L.body === "pistol" ? (
          <>
            <rect x="62" y="15.6" width="8" height="6.2" rx="1" fill={`url(#${u}-dark)`} />
            <circle cx="70.6" cy="18.7" r="1.9" fill="#05070c" stroke={L.accent} strokeWidth="0.5" opacity="0.9" />
          </>
        ) : (
          <>
            {/* main tube */}
            <rect x="50" y="16.6" width={reach - 46} height="5.2" rx="1" fill={`url(#${u}-metal)`} stroke="#00000066" strokeWidth="0.7" />
            <rect x="50" y="17.4" width={reach - 46} height="1.1" rx="0.5" fill="#ffffff" opacity="0.18" />
            {/* suppressor / muzzle brake */}
            {L.body === "bolt" || L.body === "rail" ? (
              <rect x={reach} y="15.4" width="12" height="7.6" rx="2.4" fill={`url(#${u}-dark)`} stroke="#00000066" strokeWidth="0.7" />
            ) : (
              <>
                <rect x={reach - 2} y="15.2" width="8" height="8" rx="1" fill={`url(#${u}-dark)`} />
                {Array.from({ length: 3 }).map((_, i) => (
                  <rect key={i} x={reach} y={16.4 + i * 2.2} width="5.4" height="0.9" rx="0.4" fill="#ffffff" opacity="0.16" />
                ))}
              </>
            )}
            <circle cx={reach + 6} cy="19.2" r="1.8" fill="#05070c" stroke={L.accent} strokeWidth="0.45" opacity="0.85" />

            {/* handguard vents */}
            {L.body === "rifle" || L.body === "bullpup" ? (
              <g fill="#05070c" opacity="0.6">
                {Array.from({ length: 5 }).map((_, i) => (
                  <rect key={i} x={56 + i * 5.2} y="18.4" width="3" height="1.8" rx="0.6" />
                ))}
              </g>
            ) : null}

            {/* under-barrel rail + bipod on the heavies */}
            {L.body === "heavy" && (
              <>
                <rect x="58" y="22" width="30" height="2.4" rx="0.8" fill={`url(#${u}-dark)`} />
                <path d="M64 24.4 L60 32 M80 24.4 L84 32" stroke={L.metal} strokeWidth="1.4" strokeLinecap="round" />
              </>
            )}
            {L.body === "bullpup" && <rect x="30" y="12.2" width="18" height="3.6" rx="1.2" fill={`url(#${u}-dark)`} />}
            {/* bolt handle */}
            {L.body === "bolt" && (
              <>
                <rect x="58" y="19.8" width="9" height="2.2" rx="1" fill={L.dark} />
                <circle cx="67.6" cy="20.9" r="2.4" fill={L.metal} stroke="#00000066" strokeWidth="0.6" />
              </>
            )}
          </>
        )}

        {/* ---------------- optic: whatever is mounted wins ---------------- */}
        {L.body !== "pistol" && (
          optic ? (
            optic.id === "iron" ? (
              <>
                <rect x="20" y="12.4" width="2.4" height="3.4" rx="0.6" fill={L.dark} stroke="#00000066" strokeWidth="0.5" />
                <rect x="52" y="11.6" width="2.2" height="4.2" rx="0.6" fill={L.dark} stroke="#00000066" strokeWidth="0.5" />
                <circle cx="53.1" cy="13.7" r="0.7" fill={optic.color} />
              </>
            ) : (
              <>
                {(() => {
                  const len = optic.id === "red" ? 13 : optic.id === "x4" ? 21 : optic.id === "x8" ? 27 : 30;
                  const x1 = 55;
                  const x0 = x1 - len;
                  const r = optic.id === "red" ? 2.0 : optic.id === "x4" ? 2.35 : optic.id === "x8" ? 2.7 : 2.95;
                  const cy = 12.6;
                  return (
                    <>
                      {/* mounts down to the rail */}
                      <rect x={x0 + 3} y={cy + r * 0.55} width={1.8} height={15.4 - (cy + r * 0.55)} fill="#10141c" />
                      <rect x={x1 - 5.4} y={cy + r * 0.55} width={1.8} height={15.4 - (cy + r * 0.55)} fill="#10141c" />
                      {/* tube: brushed metal with a bright top edge */}
                      <rect x={x0} y={cy - r} width={len} height={r * 2} rx={r * 0.8} fill={`url(#${u}-metal)`} stroke="#05070c" strokeWidth="0.8" />
                      <rect x={x0 + 1.4} y={cy - r * 0.62} width={len - 2.8} height={r * 0.3} rx={r * 0.15} fill="#ffffff" opacity="0.32" />
                      <rect x={x0 + 1.4} y={cy + r * 0.38} width={len - 2.8} height={r * 0.24} rx={r * 0.12} fill="#000000" opacity="0.35" />
                      {/* knurled rings */}
                      {[0.28, 0.72].map((f) => (
                        <rect key={f} x={x0 + len * f - 0.7} y={cy - r * 0.95} width="1.4" height={r * 1.9} fill="#0a0e16" opacity="0.5" />
                      ))}
                      {/* objective bell + ocular bell */}
                      <circle cx={x0 + 1.1} cy={cy} r={r * 0.94} fill={`url(#${u}-metal)`} stroke="#05070c" strokeWidth="0.8" />
                      <circle cx={x0 + 1.1} cy={cy} r={r * 0.66} fill="#0a1220" stroke="#00000099" strokeWidth="0.5" />
                      <circle cx={x0 + 1.1} cy={cy} r={r * 0.66} fill="none" stroke={optic.color} strokeOpacity="0.5" strokeWidth="0.5" />
                      <circle cx={x1 - 0.2} cy={cy} r={r * 1.04} fill={`url(#${u}-metal)`} stroke="#05070c" strokeWidth="0.8" />
                      <circle cx={x1 - 0.2} cy={cy} r={r * 0.74} fill="#0c1420" stroke={optic.color} strokeOpacity="0.65" strokeWidth="0.55" />
                      <circle cx={x1 - 0.6} cy={cy - r * 0.34} r={r * 0.2} fill="#ffffff" opacity="0.55" />
                      {optic.id === "red" && <circle cx={x1 - 0.4} cy={cy} r={r * 0.3} fill="#ff4545" />}
                      {optic.id === "thermal" && <circle cx={x1 - 0.4} cy={cy} r={r * 0.34} fill="#ff9a3a" opacity="0.85" />}
                      {/* turret + tag */}
                      <rect x={x0 + len / 2 - 2} y={cy - r - 1.9} width={4} height={2} rx={0.7} fill={L.metal} stroke="#00000055" strokeWidth="0.4" />
                      <text x={x0 + len / 2 + 2.8} y={cy - r - 1.2} fontSize="3" fill={optic.color} opacity="0.9" fontFamily="monospace">{optic.tag}</text>
                    </>
                  );
                })()}
              </>
            )
          ) : (
            <>
              <rect x="26" y="7.6" width="30" height="7.4" rx="3.2" fill={`url(#${u}-dark)`} stroke="#00000077" strokeWidth="0.8" />
              <rect x="28" y="8.6" width="26" height="1.4" rx="0.7" fill="#ffffff" opacity="0.22" />
              <rect x="38" y="5" width="5" height="3" rx="1" fill={L.metal} />
              <rect x="39.4" y="3.6" width="2.2" height="2" rx="0.8" fill={L.metal} />
              <circle cx="57" cy="11.3" r="3.7" fill={`url(#${u}-lens)`} stroke="#05070c" strokeWidth="0.8" />
              <circle cx="56" cy="10.2" r="0.9" fill="#fff" opacity="0.9" />
              <rect x="32" y="13.6" width="3" height="2.2" fill={L.dark} />
              <rect x="48" y="13.6" width="3" height="2.2" fill={L.dark} />
            </>
          )
        )}

        {/* ---------------- charm hanging under the handguard ---------------- */}
        {charm && charm.id !== "none" && (
          <g>
            <path d="M62 23 L64 30" stroke="#0f1722" strokeWidth="0.9" />
            {charm.id === "gem" ? (
              <path d="M64 30 l3 3 -3 3 -3 -3 Z" fill={charm.color} stroke="#00000088" strokeWidth="0.6" />
            ) : charm.id === "medal" ? (
              <circle cx="64" cy="32" r="3.1" fill={charm.color} stroke="#7c4a06" strokeWidth="0.8" />
            ) : charm.id === "dogtag" ? (
              <rect x="61.4" y="29.4" width="5.2" height="7" rx="1" fill={charm.color} stroke="#00000088" strokeWidth="0.6" />
            ) : (
              <path d="M64 29 l3.4 4.2 -3.4 3.4 -3.4 -3.4 Z" fill={charm.color} stroke={charm.color2} strokeWidth="0.8" />
            )}
            <circle cx="64" cy="30" r="1" fill={charm.color2} />
          </g>
        )}

        {/* ---------------- sticker decal on the receiver ---------------- */}
        {sticker && sticker.id !== "none" && (
          <g>
            <rect x="31" y="17.6" width="10.4" height="5.6" rx="1.4" fill={sticker.color2} opacity="0.8" stroke="#00000066" strokeWidth="0.4" />
            {sticker.id === "crown" ? (
              <path d="M31.6 22.4 l0 -3 2 1.4 2.4 -2 2.4 2 2 -1.4 0 3 Z" fill={sticker.color} />
            ) : sticker.id === "bolt" ? (
              <path d="M37 17.9 l-3 3 h2 l-2 3 4 -3.4 h-2 Z" fill={sticker.color} />
            ) : sticker.id === "skull" ? (
              <g fill={sticker.color}><circle cx="36" cy="20.2" r="1.9" /><rect x="34.6" y="21.6" width="2.8" height="1.4" rx="0.5" /><circle cx="35.4" cy="20.1" r="0.5" fill={sticker.color2} /><circle cx="36.8" cy="20.1" r="0.5" fill={sticker.color2} /></g>
            ) : sticker.id === "flame" ? (
              <path d="M36 17.9 q2.6 2 1.4 3.6 q1.6 -0.4 1.2 -1.8 q1.6 2.6 -1.8 3.9 q-3.2 -1 -2.6 -3.1 q0.8 0.9 1.6 0.4 q-1 -1.4 0.2 -3z" fill={sticker.color} />
            ) : (
              <path d="M32 20.6 q3 2.4 4 0 q1 2.4 4 0 q-1.6 3.6 -4 3.5 q-2.4 0.1 -4 -3.5z" fill={sticker.color} />
            )}
          </g>
        )}

        {/* ---------------- magazine, grip, trigger ---------------- */}
        {L.body !== "pump" && L.body !== "pistol" && (
          <>
            <path d="M24 25 L29.5 25 L28.4 36.4 L22.4 36.4 Z" fill={`url(#${u}-dark)`} stroke="#00000066" strokeWidth="0.7" />
            <path d="M25 26.4 L27.6 26.4 L27 30" stroke="#ffffff" strokeWidth="0.6" opacity="0.16" />
            <rect x="36" y="24.6" width="6.6" height="8.4" rx="1.4" fill={`url(#${u}-dark)`} stroke="#00000066" strokeWidth="0.6" />
            <path d="M33.6 24.6 Q34.4 28 33 29.4" stroke={L.metal} strokeWidth="1.5" fill="none" strokeLinecap="round" />
            {/* bolt-on carry handle */}
            {L.body === "heavy" && <rect x="44" y="19.6" width="10" height="1.6" rx="0.8" fill={L.accent} opacity="0.55" />}
          </>
        )}
      </g>

      {/* upgrade tier: a small gem that brightens with every level */}
      {level >= 2 && (
        <g>
          <rect x="14" y="15.6" width="40" height="9.4" rx="1.7" fill={L.accent} opacity={level >= 4 ? 0.2 : 0.1} />
        </g>
      )}
      {level >= 3 && (
        <g filter={`url(#${u}-glow)`}>
          <path d="M118 8 l3.2 3.4 -3.2 3.4 -3.2 -3.4 Z" fill={gold ? "#ffe27a" : L.accent} opacity="0.95" />
        </g>
      )}
      {Array.from({ length: Math.max(0, level - 3) }).map((_, i) => (
        <circle key={i} cx={116 + i * 4} cy="19.4" r="1.5" fill={gold ? "#ffd54f" : L.accent} opacity="0.9" />
      ))}
    </svg>
  );
}
