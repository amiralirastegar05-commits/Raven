import {BestPlay} from "./AfterHUD";
import {isRoyale} from "./modes";
import {isMelee} from "./weapons";
import {RadarDetail} from "./StormHUD";
import {posters} from "./StormArt";
import {art} from "./Skyline";
import type {Engine} from "./engine";
import {useEffect,useState, useRef} from "react";
import {ChevronsDown, Crosshair, RotateCcw, House, Shield, Timer, Trophy, UsersRound, Flame, CircleDot, HeartPulse} from "lucide-react";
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
 const lang=useLang(),s=useSave(),fa=lang==="fa",map=locMap(lang,getMap(mapId)),mode=getMode(s.mode);
 return <div className="nf-load" dir="ltr">
  <img src={locationArt(mapId)} alt=""/><RavenMark/>
  <section dir={fa?"rtl":"ltr"}>
   <small>04 &nbsp; / &nbsp; {mode?.name.toUpperCase()} &nbsp; • &nbsp; OFFLINE</small>
   <h2>{map.name}</h2>
   <p>{isRoyale(s.mode)?(fa?"وقتی به محل فرود رسیدی بپر. چتر را خودت باز کن یا منتظر باز شدن خودکار آن بمان.":"Jump over your landing spot. Open the chute early or let it deploy automatically."):(fa?mode?.faDesc:mode?.desc)}</p>
   <div><i/></div>
  </section>
 </div>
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
  {r&&<div className={"nf-radar"+(h.meta.safe?"":" danger")} dir="ltr">
   <div><img src={mapPreviewURL(getMap("island"))} alt=""/><svg viewBox="-414 -414 828 828">
    <path d="M-400 -88L400 88" stroke="#ffe08f" strokeWidth="6" strokeDasharray="15 10" opacity={air?1:0}/>
    <circle r={Math.max(r.circle,2)} stroke="#9dfcff" strokeWidth={6} fill="#69e9ff1a"/>
    <RadarDetail e={engine}/>
    <path d="M0 -48L34 32 0 16 -34 32Z" fill="#ffb521" stroke="#182e4d" strokeWidth="6" transform={"translate("+r.x+","+r.z+") rotate("+(-r.heading*180/Math.PI)+")"}/>
   </svg><small>N</small></div>
   <b><CircleDot/>{h.meta.mine}m <span>{fmtTime(r.countdown)}</span></b>
  </div>}
  {air?<div className="nf-alt" dir="ltr"><ChevronsDown/><strong>{h.meta.alt} m</strong><small>{h.meta.drop==="plane"?t("br.plane"):h.meta.drop==="fall"?t("br.freefall"):t("br.chute")}</small>
    <i><u style={{width:Math.min(100,h.meta.alt/1.23)+"%"}}/></i>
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
 const title=r.won?t("game.victory"):r.rank<=3&&r.mode!=="duel"?t("game.wellPlayed"):t("game.over");
 const meta=isRoyale(r.mode)?(fa?"بازمانده‌ها ":"Survivors ")+r.meta.alive:r.mode==="zombie"?t("mode.wave")+" "+r.meta.wave:r.mode==="tdm"?r.teamKills.join(" • "):r.mode==="point"?r.meta.mine+" • "+r.meta.theirs:r.mode==="bounty"?r.meta.bountyKills+" "+t("mode.bounties"):r.meta.obj;
 return <div className="nf-result" dir="ltr">
  <img src={locationArt(mapId)} alt=""/>
  <section className="nf-briefing" dir={fa?"rtl":"ltr"}>
   {r.replay?<button className="as-watch" onClick={()=>open(true)}>▶ {fa?"بازپخش تاکتیکی بهترین حذف":"BEST PLAY"} · {Math.round(r.replay.distance)}m</button>:<small>RAVEN &nbsp; / &nbsp; AFTER ACTION &nbsp; 04</small>}
   {play&&r.replay&&<BestPlay r={r.replay} close={()=>open(false)}/>}
   <h1>{title}</h1>
   <p>{fa?md?.fa:md?.name} &nbsp;·&nbsp; {locMap(lang,getMap(mapId)).name}</p>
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
