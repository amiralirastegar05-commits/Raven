import chart from "./assets/caspianArt.webp";
import {BestPlay} from "./AfterHUD";
import {isRoyale} from "./modes";
import {isMelee} from "./weapons";
import {posters} from "./StormArt";
import {art} from "./Skyline";
import type {Engine} from "./engine";
import {useEffect,useState, useRef} from "react";
import {ChevronsDown, Crosshair, RotateCcw, House, Shield, Timer, Trophy, UsersRound, Flame, CircleDot, HeartPulse, MapPinned, Navigation, X, Eye} from "lucide-react";
import {useLang,useT,locMap} from "./i18n";
import {getMode} from "./modes";
import {getWeapon} from "./weapons";
import {getMap,mapPreviewURL} from "./maps";
import {getSave,useSave} from "./storage";
import {nightState,division} from "./NightProgress";
import type {HudState,MatchResult} from "./engine";
import {locationArt, RavenMark} from "./Skyline";
import {Avatar,Coin,fmtTime} from "./common";
import {teamOf} from "./teams";
import {sfx} from "./audio";

export function Insertion({mapId}:{mapId:string}){
 const lang=useLang(),s=useSave(),fa=lang==="fa",map=locMap(lang,getMap(mapId)),mode=getMode(s.mode),xl=s.mode==="br"&&!s.storm.classicBR;
 return <div className="nf-load" dir="ltr">
  <img src={xl?chart:locationArt(mapId)} alt=""/><RavenMark/>
  <section dir={fa?"rtl":"ltr"}>
   <small>05 &nbsp; / &nbsp; {mode?.name.toUpperCase()} &nbsp; • &nbsp; OFFLINE</small>
   <h2>{xl?(fa?"جزیره بزرگ ایزولیتد":"Isolated Island"):map.name}</h2>
   <p>{xl?(fa?"نقشه را بزن و مقصد را نشانه بگذار. با تیمت به مقصد می‌پری. خط‌چین سفید زون بعدی را نشان می‌دهد.":"Mark the map to jump with your squad. The dashed circle shows the next safe zone."):isRoyale(s.mode)?(fa?"وقتی به محل فرود رسیدی بپر. چتر را خودت باز کن یا منتظر باز شدن خودکار آن بمان.":"Jump over your landing spot. Open the chute early or let it deploy automatically."):(fa?mode?.faDesc:mode?.desc)}</p>
   <div><i/></div>
  </section>
 </div>
}
/* ------------------------------------------------------------------ */
/* tactical map + waypoint                                             */
/* ------------------------------------------------------------------ */
type Box = { x0: number; x1: number; z0: number; z1: number };
const toPct = (v: number, a: number, b: number) => (b === a ? 50 : ((v - a) / (b - a)) * 100);

/** the mini map in the corner: tap it for the full map and drop a marker */
function MapPanel({ h, engine }: { h: HudState; engine?: Engine }) {
  const [big, setBig] = useState(false);
  /* Tab on a keyboard or View on a pad opens the same tactical map the button does */
  useEffect(() => {
    const toggle = () => {
      setBig((v) => {
        const next = !v;
        if (next && document.pointerLockElement) document.exitPointerLock();
        return next;
      });
      sfx.click();
    };
    window.addEventListener("raven:tactical-map", toggle);
    return () => window.removeEventListener("raven:tactical-map", toggle);
  }, []);
  const fa = useLang() === "fa";
  const box: Box = h.meta.bounds || { x0: -414, x1: 414, z0: -414, z1: 414 };
  const me = h.meta.me || { x: h.meta.radar?.x ?? 0, z: h.meta.radar?.z ?? 0, heading: h.meta.radar?.heading ?? 0 };
  const wp = h.meta.wp;
  const radar = h.meta.radar;
  /* the island preview belongs to the royale map only — every other map
     uses its own terrain art so nothing stacks under the real minimap */
  const mapDef = getMap(h.mapId || "island");
  const src = mapPreviewURL(mapDef);
  const spanX = Math.max(1, Math.abs(box.x1 - box.x0));
  const zonePct = radar ? Math.min(100, (radar.circle / spanX) * 200) + "%" : "0%";
  const pin = (x: number, z: number) => ({
    left: toPct(x, box.x0, box.x1) + "%",
    top: toPct(z, box.z0, box.z1) + "%",
  });

  /* contacts: the old second radar that sat under this one is gone, so the
     tactical map carries its markers itself */
  const contacts: { x: number; z: number; ally: boolean }[] = [];
  const sites: { x: number; z: number; live: boolean }[] = [];
  if (engine) {
    const p = engine.player;
    try {
      for (const f of engine.fighters) {
        if (f === p || !f.alive || f.pos.distanceTo(p.pos) > 26) continue;
        const ally = !!engine.field?.ally?.(f, p);
        if (!ally && !engine.world.hasLOS(p.pos.x, p.pos.y + 1, p.pos.z, f.pos.x, f.pos.y + 1, f.pos.z)) continue;
        contacts.push({ x: f.pos.x, z: f.pos.z, ally });
      }
      for (const v of engine.after.sites) if (v.mesh.visible) sites.push({ x: v.mesh.position.x, z: v.mesh.position.z, live: !!v.live });
    } catch {
      /* the map must draw even while a mode is still booting */
    }
  }

  const mark = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!engine) return;
    const r = e.currentTarget.getBoundingClientRect();
    const fx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const fz = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    engine.setWaypoint(box.x0 + fx * (box.x1 - box.x0), box.z0 + fz * (box.z1 - box.z0));
    sfx.click();
  };

  return (
    <>
      <button type="button" className={"nf-map" + (radar && !h.meta.safe ? " danger" : "")}
        onClick={() => { sfx.click(); setBig(true); }} title={fa ? "نقشه و علامت‌گذاری" : "map & marker"}>
        <span className="nf-map-art" style={{ backgroundImage: "url(" + src + ")" }}>
          {radar && <i className="nf-map-zone" style={{ width: zonePct }} />}
          <i className="nf-map-me" style={{ ...pin(me.x, me.z), transform: "translate(-50%,-50%) rotate(" + -me.heading + "rad)" }} />
          {wp && <i className="nf-map-pin" style={pin(wp.x, wp.z)} />}
          {contacts.map((c, i) => (
            <i key={"c" + i} className={"nf-map-dot" + (c.ally ? " ally" : "")} style={pin(c.x, c.z)} />
          ))}
          {sites.map((v, i) => (
            <i key={"s" + i} className={"nf-map-site" + (v.live ? " live" : "")} style={pin(v.x, v.z)} />
          ))}
        </span>
        <b><MapPinned size={11} />{wp ? wp.dist + " m" : fa ? "نقشه" : "map"}</b>
      </button>

      {big && (
        <div className="nf-bigmap" dir="ltr">
          <header>
            <b>{fa ? "نقشه تاکتیکی" : "TACTICAL MAP"}</b>
            <span>{fa ? "روی نقشه بزن تا علامت بگذاری" : "tap the map to drop a marker"}</span>
            <button type="button" onClick={() => { sfx.back(); setBig(false); }}><X size={16} /></button>
          </header>
          <div className="nf-bigmap-art" onPointerDown={mark}
            style={{ backgroundImage: "url(" + src + ")", aspectRatio: Math.abs(box.x1 - box.x0) + " / " + Math.abs(box.z1 - box.z0) }}>
            {radar && <i className="nf-map-zone" style={{ width: zonePct }} />}
            <i className="nf-map-me big" style={{ ...pin(me.x, me.z), transform: "translate(-50%,-50%) rotate(" + -me.heading + "rad)" }} />
            {wp && <i className="nf-map-pin big" style={pin(wp.x, wp.z)}><span>{wp.dist} m</span></i>}
            {contacts.map((c, i) => (
              <i key={"bc" + i} className={"nf-map-dot" + (c.ally ? " ally" : "")} style={pin(c.x, c.z)} />
            ))}
            {sites.map((v, i) => (
              <i key={"bs" + i} className={"nf-map-site" + (v.live ? " live" : "")} style={pin(v.x, v.z)} />
            ))}
            <small className="n">N</small>
          </div>
          <footer>
            <button type="button" onClick={() => { engine?.clearWaypoint(); sfx.back(); }}>{fa ? "پاک کردن علامت" : "clear marker"}</button>
            <button type="button" onClick={() => { sfx.back(); setBig(false); }}>{fa ? "بستن" : "close"}</button>
          </footer>
        </div>
      )}
    </>
  );
}

export function Tactical({hud:h,engine}:{hud:HudState;engine?:Engine}){
 const fa=useLang()==="fa",r=h.meta.radar,air=h.meta.drop!=="ground";
 const t=useT();
 return <>
  <div className="nf-clock" dir="ltr">
   {r?<span><UsersRound/>{h.meta.alive}<small>/100</small></span>:<span><Flame/>{h.streak}</span>}
   <b data-low={h.timeLeft<11}><Timer/>{fmtTime(h.timeLeft)}</b>
   <span><Crosshair/>{h.kills}</span>
  </div>
  {h.spectate!==undefined&&<div className="nf-spectate" dir="ltr">
   <Eye/>
   <button type="button" onClick={()=>engine?.stepSpectate(-1)} aria-label="prev">‹</button>
   <b>{h.spectateName||(fa?"تماشای بازمانده‌ها":"SPECTATING")}</b>
   {typeof h.spectateKills==="number"&&<small>· {h.spectateKills}K</small>}
   <button type="button" onClick={()=>engine?.stepSpectate(1)} aria-label="next">›</button>
   <span>{h.spectate}s</span>
   <button type="button" onClick={()=>engine?.skipSpectate()}>{fa?"پایان":"end"}</button>
  </div>}
  {/* Caspian XL already draws its own map in this corner: rendering the classic
     panel as well put two mini maps on top of each other */}
  {!engine?.xl&&<MapPanel h={h} engine={engine}/>}
  {r&&<div className={"nf-zone"+(h.meta.safe?"":" danger")} dir="ltr"><CircleDot/>{h.meta.mine}m <span>{fmtTime(r.countdown)}</span></div>}
  {h.meta.wp&&<div className="nf-wp" dir="ltr">
   <Navigation style={{transform:"rotate("+h.meta.wp.rel+"rad)"}}/>
   <b>{h.meta.wp.dist} m</b>
   <button type="button" onClick={()=>engine?.clearWaypoint()} title="clear"><X size={10}/></button>
  </div>}
  {air?<div className="nf-alt" dir="ltr"><ChevronsDown/><strong>{h.meta.alt} m</strong><small>{h.meta.drop==="plane"?t("br.plane"):h.meta.drop==="fall"?t("br.freefall"):t("br.chute")}</small>
    <i><u style={{width:Math.min(100,h.meta.alt/(engine?.xl?2.3:1.23))+"%"}}/></i>
  </div>:<div className="nf-vitals" dir="ltr">
    <div><HeartPulse/>{Math.max(0,Math.ceil(h.health))}{h.armor>0&&<><Shield/>{Math.ceil(h.armor)}</>}<b>{getWeapon(h.weaponId).name}</b>
    {isMelee(h.weaponId)?<strong>∞</strong>:<><strong className={h.mag<2?"empty":""}>{h.mag}</strong> / {h.reserve}</>}</div>
    <i><u style={{width:Math.min(100,Math.max(0,h.health/(h.mode==="juggernaut"?6.5:1)))+"%",background:h.health<35?"#ff6352":undefined}}/></i>
    {h.armor>0&&<i><u style={{width:Math.min(100,h.armor)+"%"}}/></i>}
    {h.reload>0&&<div className="nf-reloading"><RotateCcw/>{fa?"خشاب‌گذاری":"RELOADING"} &nbsp; {Math.round(h.reload*100)}%</div>}
  </div>}
 </>
}
export function Results({r,mapId,onReplay,onExit}:{r:MatchResult;mapId:string;onReplay:()=>void;onExit:()=>void}){
 const lang=useLang(),fa=lang==="fa",t=useT(),md=getMode(r.mode),n=nightState(getSave()),rank=division(n.rating,fa);
 const [play,open]=useState(false);const player=useRef<HTMLDivElement>(null);
 useEffect(()=>{const el=player.current;if(el?.parentElement)el.parentElement.scrollTop=el.offsetTop-el.parentElement.clientHeight*.42},[]);
 const xl=r.mode==="br"&&!getSave().storm.classicBR;
 const title=r.won?t("game.victory"):r.rank<=3&&r.mode!=="duel"?t("game.wellPlayed"):t("game.over");
 const meta=isRoyale(r.mode)?(fa?"بازمانده‌ها ":"Survivors ")+r.meta.alive:r.mode==="zombie"?t("mode.wave")+" "+r.meta.wave:r.mode==="tdm"?r.teamKills.join(" • "):r.mode==="point"?r.meta.mine+" • "+r.meta.theirs:r.mode==="bounty"?r.meta.bountyKills+" "+t("mode.bounties"):r.meta.obj;
 return <div className="nf-result" dir="ltr">
  <img src={xl?chart:locationArt(mapId)} alt=""/>
  <section className="nf-briefing" dir={fa?"rtl":"ltr"}>
   {r.replay?<button className="as-watch" onClick={()=>open(true)}>▶ {fa?"بازپخش تاکتیکی بهترین حذف":"BEST PLAY"} · {Math.round(r.replay.distance)}m</button>:<small>RAVEN &nbsp; / &nbsp; AFTER ACTION &nbsp; 05</small>}
   {play&&r.replay&&<BestPlay r={r.replay} close={()=>open(false)}/>}
   <h1>{title}</h1>
   <p>{fa?md?.fa:md?.name} &nbsp;·&nbsp; {xl?(fa?"جزیره بزرگ ایزولیتد":"Isolated Island"):locMap(lang,getMap(mapId)).name}</p>
   <div className="nf-place" dir="ltr"><Trophy/><strong>#{r.rank}</strong><b>/ {r.rows.length}</b><span>{r.mode==="range"?r.meta.obj+" "+(fa?"اصابت":"hits"):meta}</span></div>
   <div className="nf-stats">{[[t("menu.kills"),r.kills],[fa?"هدشات":"Headshots",r.headshots],[t("game.deaths"),r.deaths],[t("game.bestStreak"),r.bestStreak]].map(([key,v])=><div key={key}><strong>{v}</strong>{key}</div>)}</div>
   <div className="nf-awards" dir="ltr"><span><Coin size={18}/>+{r.coins}</span><span>+{r.xp} XP</span><span>+{n.lastPoints} RP</span><b>{rank.name}</b></div>
   <div className="nf-meter"><i style={{width:rank.progress+"%"}}/></div>
   <footer><button className="nf-go" onClick={()=>{sfx.click();onReplay()}}><RotateCcw/>{t("game.playAgain")}</button>
    <button onClick={()=>{sfx.back();onExit()}}><House/>{fa?"لابی":"Lobby"}</button></footer>
  </section>
  <section className="nf-leaders">
   {r.rows.length>=3&&<aside className="s-podium">{[1,0,2].map(i=>{const a=r.rows[i];return <figure key={a.id}><img src={posters[a.skinId]||(a.skinId==="glacier"?art.glacier:art.ember)} alt=""/><figcaption><b>{i+1}</b> {a.name}</figcaption></figure>})}</aside>}
   <header><b>#</b><b>{fa?"بازیکن":"Player"}</b><span>{t("menu.kills")}</span><span>{t("game.deaths")}</span></header>
   <div className="scroll-y">{r.rows.map((p,i)=><div key={p.id} ref={p.isPlayer?player:undefined} data-me={p.isPlayer}>
    <b>{i+1}</b><div><Avatar skinId={p.skinId} size={32}/><b style={{color:p.team>=0?teamOf(p.team).color:undefined}}>{p.name}</b></div>
    <span>{p.kills}</span><span>{p.deaths}</span>
   </div>)}</div>
  </section>
 </div>
}
