import {posters} from "./StormArt";
import {useEffect,useRef,useState} from "react";
import {Check,Lock,Music,VolumeX,PackageOpen,Shield,ChevronRight,Medal,Trophy,WifiOff,Target,Crosshair,Plane} from "lucide-react";
import {useLang} from "./i18n";
import {Avatar, ScreenFrame} from "./common";
import {getSave,updateSave,useSave} from "./storage";
import {art} from "./Skyline";
import {sfx} from "./audio";
import {menuMusic, menuTrackPlaying} from "./music";
import type {Screen} from "./MenuScreens";
import {passActive} from "./progress";
import {division,nightState,claim,prize,levels,openCase,ranks} from "./NightProgress";
export {division,nightState};

export function NightWeather({light}:{light:boolean}){
 return <div className={"nf-weather"+(light?" light":"")} aria-hidden>
 <div className="nf-mist"/><div className="nf-search"/><div className="nf-rain"/>
 {!light&&<><div className="nf-rain far"/><div className="nf-ripples">{Array.from({length:14},(_,i)=><i key={i} style={{left:((29*i)%63+16)+"%",top:((i*13)%30+70)+"%",animationDelay:-.17*i+"s"}}/>)}</div></>}
 </div>;
}
export function MusicToggle(){
 const n=nightState(useSave()),fa=useLang()==="fa";
 return <button className="rv-icon nf-music" aria-pressed={n.music} title={fa?"موسیقی لابی":"Lobby music"} onClick={()=>{sfx.resume();sfx.click();updateSave({night:{...n,music:!n.music}})}}>{n.music?<Music/>:<VolumeX/>}</button>
}
// The shipped menu track (or the player's own file) sits at low volume under the
// menus and stops dead in a match. The old oscillator ostinato stays as the
// fallback for a device where the audio element refuses to start.
export function MenuSound({active}:{active:boolean}){
 const on=nightState(useSave()).music;
 useEffect(()=>{menuMusic(active,!!on)},[active,on]);
 useEffect(()=>{
  if(!active||!on)return;
  let bus:GainNode|undefined,poll=0,stop=false,timer=0;
  const play=()=>{
   const c=sfx.ctx; if(!c||!sfx.master||document.hidden||c.state!=="running")return;
   if(!bus){bus=c.createGain();bus.gain.value=.58;bus.connect(sfx.master)}
   const tone=(f:number,len:number,volume:number,kind:OscillatorType)=>{
    const o=c.createOscillator(),a=c.createGain(),t=c.currentTime;
    o.type=kind;o.frequency.value=f;o.connect(a);a.connect(bus!);
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(volume,t+.055);
    a.gain.exponentialRampToValueAtTime(.0001,t+len);
    o.start(t);o.stop(t+len+.01);o.onended=()=>{o.disconnect();a.disconnect()};
   };
   const root=[73.416,58.27,87.31,65.41][Math.floor(step/8)%4];
   if(step%8===0){tone(root,3.5,.11,"triangle");tone(1.5*root,3.25,.055,"sine")}
   const note=[4,6,8,0,6,4,3,0,4,6,8,12,0,6,8,0][step%16];
   if(note)tone(root*note,1.45,.038,"sine");
   step++;
  };
  let step=0;
  // the real track owns the menus; the ostinato only steps in when it fails to start
  timer=window.setTimeout(()=>{
   if(stop||menuTrackPlaying())return;
   poll=window.setInterval(play,365);
  },1800);
  const resume=()=>sfx.resume();
  window.addEventListener("pointerdown",resume);
  return ()=>{stop=true;clearTimeout(timer);clearInterval(poll);window.removeEventListener("pointerdown",resume);bus?.disconnect()}
 },[active,on]);
 return null;
}
type Page="online"|"account"|"board"|"pass"|"crate";
export function LocalHub({page,back,go}:{page:Page;back:()=>void;go:(s:Screen)=>void}){
 const s=useSave(),fa=useLang()==="fa",t=(a:string,b:string)=>fa?a:b,n=nightState(s),d=division(n.rating,fa);
 const [tab,select]=useState(0),[stage,animate]=useState(0),[reward,reveal]=useState("");
 const timer=useRef(0);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 const title={online:t("بازی گروهی","Squad up"),pass:t("بتل‌پس کاسپین","Caspian pass"),board:t("رتبه‌بندی شخصی","My division"),crate:t("جایزه‌ها","Cases"),account:t("پروندهٔ بازیکن","Player card")};
 const poster={online:[art.squad,art.glacier,art.island][tab],account:art.glacier,board:art.deck,crate:art.cache,pass:posters.serac};
 const nav=(p:Screen)=>{sfx.click();go(p)};
 const modes=[t("تیمی","Squad"),t("دوئل","Duel"),t("بتل رویال","Battle Royale")];
 const label=[t("گروه چهار نفره","Squad of four"),t("یک در برابر یک","Head to head"),t("جزیرهٔ کاسپین","Caspian Island")];
 const stats=[[t("مسابقه","Matches"),s.stats.matches],[t("پیروزی","Wins"),s.stats.wins],[t("حذف","Kills"),s.stats.kills],[t("هدشات","Headshots"),s.stats.headshots]];
 function open(){
  if(stage===1||!nightState(getSave()).crates)return;
  const r=openCase(fa);if(!r)return;
  sfx.click();animate(1);reveal("");
  timer.current=window.setTimeout(()=>{animate(2);reveal(r);sfx.buy()},1320);
 }
 return <ScreenFrame title={title[page]} onBack={back}>
 <div className={"nf-hub nf-"+page+"-view"} dir="ltr">
  <div className={"nf-poster stage"+stage}>
   <img key={poster[page].slice(-55)} src={poster[page]} alt=""/>
   <div className="nf-kicker"><i/> RAVEN &nbsp; / &nbsp; CASPIAN XL</div>
   {page==="board"&&<div className="nf-medal"><Shield/><Trophy/><b>{["I","II","III","IV","V","VI","VII"][d.i]}</b></div>}
   <div className="nf-caption" dir={fa?"rtl":"ltr"}>
    {page==="online"&&<><small>LOCAL PREVIEW</small><strong>{label[tab]}</strong></>}
    {page==="pass"&&<><small>SERAC &nbsp; / &nbsp; 100</small><strong>{t("یخچال","Serac")}</strong></>}
    {page==="account"&&<><Avatar size={48} skinId={s.skin}/><strong>{s.name}</strong></>}
    {page==="board"&&<><small>{n.rating} RP</small><strong>{d.name}</strong></>}
    {page==="crate"&&<><small>{stage===2?"SUPPLY RECEIVED":"CASPIAN XL"}</small><strong aria-live="polite">{reward||(stage===1?t("در حال باز شدن…","Opening…"):t("محمولهٔ شبانه","Midnight drop"))}</strong></>}
   </div>
  </div>
  <section className="nf-sheet scroll-y" dir={fa?"rtl":"ltr"}>
   {page==="online"&&<>
    <h2><WifiOff/>{t("نسخهٔ نمایشی","Offline preview")}</h2>
    <div className="nf-pills">{modes.map((m,i)=>{const Icon=[Shield,Crosshair,Plane][i];return <button key={m} onClick={()=>{sfx.click();select(i)}} aria-pressed={tab===i}><Icon/>{m}</button>})}</div>
    <div className="nf-slots">{[s.name,...Array(tab===0?3:1).fill(t("جای خالی","Vacant"))].map((name,i)=><div key={i}>{!i?<Avatar skinId={s.skin} size={38}/>:<Lock/>}<b>{name}</b><small>{!i?"01":("0"+(i+1))}</small></div>)}</div>
    <p>{t("این صفحه فعلاً نمایشیه؛ برای بازی، با ربات‌ها تمرین کن.","This page is a preview for now — practice against bots.")}</p>
    <button className="nf-go" onClick={()=>{updateSave({mode:(["tdm","duel","br"] as const)[tab],map:tab===2?"island":s.map==="island"?"milad":s.map});nav("play")}}>{t("تمرین آفلاین با ربات‌ها","Practice offline with bots")}<ChevronRight/></button>
   </>}
   {page==="pass"&&<>
    <h2><Medal/>{t("مسیر جوایز","Reward track")}<small>{s.xp} XP &nbsp; / &nbsp; {n.tiers.length} {t("دریافت‌شده","claimed")}</small></h2>
    <div className="nf-meter"><i style={{width:Math.min(100,100*s.xp/levels[99])+"%"}}/></div>
    <div className="nf-levels">{levels.map((xp,i)=>{
     const done=n.tiers.includes(i),ok=s.xp>=xp&&!done;
     return <button key={xp} data-ready={ok} data-done={done} disabled={!ok} onClick={()=>{claim(i);sfx.coin()}}>
      <small>{String(i+1).padStart(2,"0")}</small>{done?<Check/>:ok?<PackageOpen/>:<Lock/>}
      <b>{prize(i,fa)}</b><span>{done?t("دریافت شد","Claimed"):ok?t("دریافت","Claim"):xp+" XP"}</span>
     </button>
    })}</div>
    <p>{passActive()?t("با پاس ویژه، هر مرحله ۱۰۰ ری‌کوین اضافه دارد.","Premium adds 100 RayCoins per tier."):t("با گرفتن XP در مسابقه‌ها، مرحله‌ها باز می‌شوند. جایزهٔ تکراری به ۱۲۰۰ ری‌کوین تبدیل می‌شود.","Earn XP in matches to unlock tiers. Duplicates convert to 1,200 RayCoins.")}</p>
   </>}
   {page==="crate"&&<>
    <h2><PackageOpen/>{t("صندوق‌های من","My crates")}<small>× {n.crates}</small></h2>
    <p>{t("هر سه مسابقه یک صندوق رایگان می‌گیری. جایزهٔ تکراری ۸۰۰ ری‌کوین می‌ارزد.","One free case every three matches. Duplicate gear pays 800 RayCoins.")}</p>
    <div className="nf-meter"><i style={{width:s.stats.matches%3*100/3+"%"}}/></div>
    <div className="nf-odds">{[[t("اسکین شفق","Dusk operator"),"5.5%"],["RUKH • 77","9.5%"],[t("۶ الماس","6 gems"),"20%"],[t("۲۵۰ یا ۵۰۰ ری‌کوین","250 or 500 RayCoins"),"65%"]].map(([l,v])=><div key={v}><b>{l}</b><span>{v}</span></div>)}</div>
    <button className="nf-go" disabled={!n.crates||stage===1} onClick={open}>{stage===1?t("در حال باز شدن…","Opening…"):n.crates?t("باز کردن صندوق","Open case"):(3-s.stats.matches%3)+t(" مسابقه تا صندوق بعدی"," matches to next case")}</button>
   </>}
   {(page==="board"||page==="account")&&<>
    <h2><Trophy/>{d.name}<small>{n.rating} {d.next?"/ "+d.next:""} RP</small></h2>
    <div className="nf-meter"><i style={{width:d.progress+"%"}}/></div>
    {page==="board"?<>
    <div className="nf-odds">{ranks.map((p,i)=><div key={p} className={i===d.i?"active":""}><Medal/><b>{division(p,fa).name}</b><span>{p} RP</span>{i<=d.i?<Check/>:<Lock/>}</div>)}</div>
    <p>{t("رتبهٔ آفلاین با بازی، حذف حریف، پیروزی و جایگاه در جزیره بالا می‌رود.","Earn local rank points for matches, kills, wins and island placement.")}</p>
    </>:<>
    <div className="nf-data">{stats.map(([key,v])=><div key={key}><b>{v}</b>{key}</div>)}</div>
    <p>{t("پیشرفتت فقط روی همین گوشی می‌مونه.","Your progress lives on this phone only.")}</p>
    <div className="nf-pills"><button onClick={()=>nav("profile")}><Target/>{t("آمار و نام","Stats & name")}</button><button onClick={()=>nav("missions")}><Medal/>{t("مأموریت‌ها","Missions")}</button></div>
    <button className="nf-go" onClick={()=>nav("board")}>{title.board}<ChevronRight/></button>
    </>}
   </>}
  </section>
 </div></ScreenFrame>
}
