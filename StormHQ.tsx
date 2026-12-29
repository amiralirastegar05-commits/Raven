import {useState,useRef} from "react";
import {Check,ArrowRight,CloudLightning,Gift,Download,FolderOpen,Target,Medal,Settings2,Shield,MapPin,Plane,RotateCcw} from "lucide-react";
import {useSave,getSave,updateSave,type SaveData,type StormData} from "./storage";
import {useLang} from "./i18n";
import {posters} from "./StormArt";
import {art,locationArt} from "./Skyline";
import {stageRect,toStage} from "./stage";
import {week} from "./NightProgress";
import {WHEEL_GAP} from "./progress";
import {WEAPONS,FREE_WEAPONS,isMelee,getWeapon} from "./weapons";
import {sfx} from "./audio";
import {getSkin} from "./skins";
import WeaponArt from "./WeaponArt";
export const modify=(patch:Partial<StormData>)=>updateSave({storm:{...getSave().storm,...patch}});
export function DropMap(){
 const fa=useLang()==="fa",mark=useSave().storm.drop;
 return <div className="s-map" dir="ltr">
 <button type="button" data-map="island" className="s-island" aria-label="Caspian" onClick={ev=>{
 const r=stageRect(ev.currentTarget),p=toStage(ev.clientX,ev.clientY);
 if(r.width===0||ev.clientX===0&&ev.clientY===0)return;
 const coord=(n:number)=>Math.round(Math.min(365,Math.max(-365,n*828-414)));
 modify({drop:{x:coord((p.x-r.left)/r.width),z:coord((p.y-r.top)/r.height)}});sfx.click();}}>
 <img alt="" src={locationArt("island",true)}/>
 <svg viewBox="-414 -414 828 828"><path d="M-360 -79L360 79" stroke="#ffdc87" strokeDasharray="9 5" strokeWidth="2.5" fill="none"/><circle r="392" stroke="white" strokeWidth="1" opacity=".4" fill="none"/></svg>
 <div className="as-names">{[["H",-.35,-.36],["⚓",.17,.16],["✈",.21,-.19],["+",0,-.045],["J",.35,.37],["≈",-.24,.276]].map(([label,x,z])=><i key={String(label)} style={{left:(.5+Number(x))*100+"%",top:(.5+Number(z))*100+"%"}}>{label}</i>)}</div>
 <Plane/>{mark&&<MapPin className="s-pin" style={{left:(.5+mark.x/828)*100+"%",top:(.5+mark.z/828)*100+"%"}}/>}
 </button>
 <section dir={fa?"rtl":"ltr"}><strong>CASPIAN</strong>
 <small>800 × 800 M &nbsp; / &nbsp; 100</small>
 <div className="as-legend">{fa?"H بیمارستان   ·   J زندان   ·   + آزمایشگاه":"H Hospital   ·   J Prison   ·   + Lab"}</div>
 <p>{fa?"محل فرود را روی نقشه لمس کن. با حرکت جوی‌استیک، کنترل چتر را به دست می‌گیری.":"Tap a landing site. Move the stick in the air for manual control."}</p>
 <b>{mark?mark.x+" , "+mark.z:fa?"پرش دستی":"Manual jump"}</b>
 <button onClick={()=>modify({drop:null})}><RotateCcw/>{fa?"حذف نشان":"Clear"}</button></section>
 </div>
}
const prizes=["prism","reef","sabre","seer","drake","falcon","tundra","rukh"] as const;
const fields=["runs","wins","kills","blackout"] as const,goals=[5,3,40,2],reward=[500,1500,2000,950];
const keys=["name","skin","weapon","lang","map","mode","dance","difficulty","secondary"] as const;
function checkImport(raw:string):SaveData{
 const data=JSON.parse(raw,(k,v)=>{
 if(["__proto__","constructor","prototype"].includes(k)||typeof v==="number"&&(!Number.isFinite(v)||Math.abs(v)>1e14))throw Error();
 if(typeof v==="string"&&(v.length>512&&k!=="photo"||/https?:|javascript:|url\s*\(/i.test(v)))throw Error();
 return v;});
 if(!data||data.format!=="RAVEN-3"&&data.format!=="RAVEN-4"&&data.format!=="RAVEN-5"&&data.format!=="RAVEN-XL")throw Error();
 const s=data.progress;
 const isRecord=(o:unknown)=>o&&typeof o==="object"&&!Array.isArray(o);
 if(!s||keys.some(k=>typeof s[k]!=="string")||typeof s.name!=="string"||!/^[\p{L}\p{N}_\- ]{1,24}$/u.test(s.name.trim()))throw Error();
 for(const k of ["coins","xp","botCount","duration","gems"])if(!Number.isFinite(s[k])||s[k]<0)throw Error();
 if(![60,120,240].includes(s.duration)||s.botCount>24||s.botCount<1||!["easy","normal","hard","nightmare"].includes(s.difficulty))throw Error();
 for(const k of ["weapons","unlocked","achieved","dances"])if(!Array.isArray(s[k])||!s[k].every((v:unknown)=>typeof v==="string"))throw Error();
 for(const k of ["settings","stats","storm","custom","records","daily","weaponLevels","attachments","finishes"])if(!isRecord(s[k]))throw Error();
 if(!Array.isArray(s.daily.claimed)||!isRecord(s.daily.progress)||s.night&&!Array.isArray(s.night.tiers)||s.storm.claims&&!Array.isArray(s.storm.claims))throw Error();
 if(s.custom.photo&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s.custom.photo))throw Error();
 if(!["low","medium","high","ultra"].includes(s.settings.quality)||!(s.settings.controlScale>=.3&&s.settings.controlScale<=3))throw Error();
 if(s.storm.size&&![1,2,4].includes(s.storm.size)||s.storm.scale&&![.75,1,1.15].includes(s.storm.scale))throw Error();
 if(s.storm.drop&&(!Number.isFinite(s.storm.drop.x)||!Number.isFinite(s.storm.drop.z)))throw Error();
 if(s.storm.claims&&!s.storm.claims.every(Number.isInteger))throw Error();
 for(const key of ["lobby","frame"])if(s.storm[key]!=null&&![0,1,2].includes(s.storm[key]))throw Error();
 for(const n of Object.values(s.stats))if(!Number.isFinite(n))throw Error();
 delete s.storm.pet;
 if(s.skin==="watch")s.skin="arvand";
 if(!Number.isInteger(s.storm.xlRole)||s.storm.xlRole<0||s.storm.xlRole>3)s.storm.xlRole=0;
 const spot=s.storm.xlDrop;if(spot&&(!Number.isFinite(spot.x)||!Number.isFinite(spot.z)||Math.abs(spot.x)>1200||Math.abs(spot.z)>1200))throw Error();
 s.weapons=[...new Set([...FREE_WEAPONS,...s.weapons.filter((id:string)=>WEAPONS.some(w=>w.id===id))])];
 if(!s.weapons.includes(s.weapon)||isMelee(s.weapon))s.weapon="atlas";
 if(!s.weapons.includes(s.secondary)||!isMelee(s.secondary))s.secondary="knife";
 if(!s.unlocked.includes("arvand"))s.unlocked.push("arvand");
 if(s.storm.drop&&(Math.abs(s.storm.drop.x)>365||Math.abs(s.storm.drop.z)>365))s.storm.drop=null;
 if(s.storm.accessory!=null&&![0,1,2,3].includes(s.storm.accessory))throw Error();
 for(const key of ["mastery","evolution"])if(s.storm[key]&&(!isRecord(s.storm[key])||!Object.values(s.storm[key]).every(Number.isFinite)))throw Error();
 return s;
}
function backup(){
 const json=JSON.stringify({format:"RAVEN-XL",progress:getSave()});
 const native=(window as Window&{RavenLocal?:{exportProgress:(s:string)=>void}}).RavenLocal;
 if(native){native.exportProgress(json);return;}
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([json],{type:"application/json"}));
 a.download="Raven-progress.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
export function StormHQ({close}:{close:()=>void}){
 const fa=useLang()==="fa",t=(a:string,b:string)=>fa?a:b,s=useSave(),st=s.storm,w=week(),skin=getSkin(s.skin);
 const [tab,pick]=useState(0),[spinning,spin]=useState(false),[turn,rotate]=useState(0),[message,say]=useState(""),[pending,verify]=useState<SaveData|null>(null);
 const file=useRef<HTMLInputElement>(null);
 const today=new Date().toDateString(),ready=st.spin!==today&&Date.now()-(st.spinAt||0)>=WHEEL_GAP;
 const choose=(key:"accessory"|"lobby"|"frame",label:string,opts:string[])=><div className="s-hqrow"><b>{label}</b><div>{opts.map((o,i)=><button key={o} aria-pressed={(st[key]||0)===i} onClick={()=>{modify({[key]:i});sfx.click();}}>{o}</button>)}</div></div>;
 const card=posters[s.skin]||(s.skin==="flamewing"?art.ember:art.glacier);
 const names=fa?["کارت بازیکن","هفتگی","گردونهٔ سلاح","قطعات سلاح","ذخیرهٔ بازی"]:["Identity","Weekly","Weapon wheel","Gunsmith","Local saves"];
 return <div className="s-hq" role="dialog" dir={fa?"rtl":"ltr"} aria-modal="true">
 <header><button onClick={close} aria-label="back"><ArrowRight/></button><CloudLightning/><h2>{t("ستاد فرماندهی","Headquarters")}</h2><span>RAVEN  /  05</span></header>
 <nav>{[Shield,Medal,Gift,Settings2,Download].map((G,i)=><button key={i} onClick={()=>{pick(i);say("");}} aria-pressed={i===tab}><G/>{names[i]}</button>)}</nav>
 <section className="s-hqcontent scroll-y">
 {tab===0&&<>
 <div className="s-card" data-frame={st.frame||0}><img src={card} alt=""/><small>RVN &nbsp; / &nbsp; {skin.rarity.toUpperCase()}</small><h1>{s.name}</h1><b>{fa?skin.fa||skin.name:skin.name} &nbsp; • &nbsp; {s.xp} XP</b></div>
 <div>{choose("lobby",t("محیط لابی","Scene"),fa?["تهران","خلیج فارس","قطب"]:["Tehran","Gulf","Arctic"])}
 {choose("frame",t("قاب کارت","Frame"),fa?["فولاد","رعد","آتش"]:["Steel","Bolt","Fire"])}
 {choose("accessory",t("تجهیزات ظاهر","Cosmetic"),fa?["هیچ","بال","کوله","ماسک"]:["None","Wings","Pack","Mask"])}</div></>}
 {tab===1&&<>
 <div className="s-card"><img src={posters.blackout} alt=""/><small>BLACKOUT</small><h1>{t("عملیات شبانه","Night shift")}</h1><b>{t("هر هفته ۴ مأموریت تازه","4 challenges each week")}</b></div>
 <div>{fields.map((k,i)=>{
 const done=w.claims?.includes(i),v=w[k]||0;
 return <div className="s-task" key={k}><Target/><b>{[t("مسابقه","Matches"),t("پیروزی","Wins"),t("حذف","Kills"),"BLACKOUT"][i]}</b><span dir="ltr">{v} / {goals[i]}</span>
 <button disabled={done||v<goals[i]} onClick={()=>{updateSave({coins:s.coins+reward[i],storm:{...w,claims:[...(w.claims||[]),i]}});sfx.coin();}}>{done?<Check/>:"+"+reward[i]}</button></div>})}</div></>}
 {tab===2&&<>
 <div className="s-wheel"><div style={{transform:"rotate("+turn+"deg)"}}>{prizes.map((id,i)=><span key={id} style={{transform:"rotate("+45*i+"deg)"}}><WeaponArt id={id} className="w-full"/></span>)}</div><i/></div>
 <div className="s-file"><h2>{t("گردونهٔ سلاح","Weapon wheel")}</h2><p>{t("روزی یک بار رایگان بچرخون. سلاح تکراری ۱۲۰۰ ری‌کوین می‌ده.","One free spin per day. Duplicates pay 1,200 RayCoins.")}</p>
 <button className="s-gold" disabled={!ready||spinning} onClick={()=>{
 const n=Math.floor(Math.random()*prizes.length),id=prizes[n],dup=s.weapons.includes(id);
 spin(true);rotate(1800-45*n);updateSave({storm:{...st,spin:today,spinAt:Date.now()},weapons:dup?s.weapons:[...s.weapons,id],coins:s.coins+(dup?1200:0)});
 setTimeout(()=>{spin(false);say(dup?" +1200 • "+getWeapon(id).name:fa?getWeapon(id).fa:getWeapon(id).name);sfx.coin();},3000);
 }}>{spinning?"…":ready?t("بچرخان","Spin"):t("فردا دوباره","Back tomorrow")}</button><strong>{message}</strong></div></>}
 {tab===3&&<>
 <div className="s-card"><img src={posters.gungame} alt=""/><small>RAVEN &nbsp; / &nbsp; ARMORY</small><h1>{t("قطعات سلاح","Gunsmith")}</h1><b>{t("روی تمام سلاح‌های گرم اعمال می‌شود","Applied to all firearms")}</b></div>
 <div>{(["grip","barrel","magazine"] as const).map((k,i)=><div className="s-task" key={k}><b>{[t("گریپ • کاهش لگد","Grip • less recoil"),t("لوله • دقت بیشتر","Barrel • tighter spread"),t("خشاب بزرگ • تعویض کندتر","Extended mag • slower reload")][i]}</b>
 <button aria-pressed={!!st[k]} onClick={()=>modify({[k]:!st[k]})}>{st[k]?<Check/>:t("نصب","Fit")}</button></div>)}</div></>}
 {tab===4&&<>
 <div className="s-card"><img src={posters.bomb} alt=""/><small>LOCAL &nbsp; / &nbsp; OFFLINE</small><h1>{s.name}</h1><b>{s.xp} XP • {s.stats.matches} {t("مسابقه","matches")}</b></div>
 <div className="s-file"><h2>{t("ذخیره روی دستگاه","On-device progress")}</h2>
 {pending?<><p>{t("مطمئنی پیشرفت فعلی با این فایل عوض شه؟","Replace your current progress?")} {pending.name} · {pending.xp} XP</p><button className="s-gold" onClick={()=>{
 try{localStorage.setItem("blockstrike.save.v1",JSON.stringify(pending));updateSave(pending);verify(null);say(t("بازیابی شد","Restored"));}catch{say(t("جای کافی نبود","Storage full"));}
 }}>{t("تأیید بازیابی","Restore")}</button><button onClick={()=>verify(null)}>{t("لغو","Cancel")}</button></>:<>
 <button className="s-gold" onClick={backup}><Download/>{t("گرفتن فایل ذخیره","Export save")}</button>
 <button onClick={()=>file.current?.click()}><FolderOpen/>{t("انتخاب فایل برای برگردوندن","Open backup")}</button></>}
 <input hidden ref={file} type="file" accept="application/json,.json" onChange={async ev=>{
 const f=ev.target.files?.[0];ev.target.value="";if(!f)return;
 try{if(f.size>4000000)throw Error();verify(checkImport(await f.text()));say("");}catch{say(t("این فایل به درد نمی‌خوره","Invalid save file"));}}}/>
 <strong>{message}</strong></div></>}
 </section>
 </div>
}
