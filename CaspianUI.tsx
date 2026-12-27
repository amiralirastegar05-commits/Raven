import {useEffect,useState,useRef,type MouseEvent} from "react"
import {ChevronLeft,ChevronRight,MapPin,RotateCcw,Plane,Shuffle,MoveUp,Plus,Minus,X,HeartPulse,ScanLine,Shield,ChevronsRight,PackageOpen} from "lucide-react"
import type {Engine} from "./engine"
import {useLang} from "./i18n"
import {useSave,getSave,updateSave} from "./storage"
import {toStage} from "./stage"
import {sfx} from "./audio"
import {type Point,sites,nearest,routes,projection,plan,shuffle,clamp,dist,classes,bridge,FLIGHT} from "./Caspian"
import chart from "./assets/caspianTopo.webp"
import "./Caspian.css"

const color=["#ffd272","#69efff","#8fffbe","#eeabff"]
const roles=[HeartPulse,ScanLine,ChevronsRight,Shield]
type Options={xlDrop?:Point|null;xlRole?:number}
function change(v:Options){updateSave({storm:{...getSave().storm,...v}});sfx.click()}
const locate=(a:Point)=>({left:(50+a.x/24)+"%",top:(50+a.z/24)+"%"})
const roi=(ev:MouseEvent<HTMLElement>)=>{
 const box=ev.currentTarget.getBoundingClientRect(),p=toStage(ev.clientX,ev.clientY),a=toStage(box.left,box.top),b=toStage(box.right,box.bottom)
 const r={left:Math.min(a.x,b.x),top:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)}
 return {x:Math.round(clamp(((p.x-r.left)/r.width-.5)*2400,-1160,1160)),z:Math.round(clamp(((p.y-r.top)/r.height-.5)*2400,-1160,1160))}
}
const format=(v:number)=>Math.floor(v/60)+":"+String(Math.floor(v%60)).padStart(2,"0")
const coords=(a:Point)=>String.fromCharCode(65+Math.floor((a.x+1200)/400))+(Math.floor((a.z+1200)/400)+1)
function Flight({r,to}:{r:typeof routes[0];to?:Point|null}){
 const g=to&&projection(to,r)
 return <>
 <line x1={r.x} y1={r.z} x2={r.a} y2={r.b} stroke="#122036" strokeWidth="17" opacity=".8"/>
 <line x1={r.x} y1={r.z} x2={r.a} y2={r.b} stroke="#ffda74" strokeWidth="10" strokeDasharray="30 18"/>
 {g&&to&&<><line x1={g.x} y1={g.z} x2={to.x} y2={to.z} stroke="#fff" strokeWidth="8" strokeDasharray="15 18"/><circle cx={g.x} cy={g.z} r="23" stroke="#052328" strokeWidth="7" fill="#ffb434"/></>}
 </>
}
function Marks({fa,on,choose}:{fa:boolean,on?:Point|null,choose:(a:Point)=>void}){
 return <>{sites.map((a,i)=><button key={i} style={locate(a)} className="xl-marker" data-site={i} aria-label={fa?a.fa:a.en} onClick={(ev)=>{ev.stopPropagation();choose({x:a.x,z:a.z})}} aria-pressed={!!on&&dist(on,a)<4}><span data-hot={a.risk===5}>{fa?a.short:a.en.split(" ")[0]}</span></button>)}</>
}
export function XLBrief(){
 const fa=useLang()==="fa",t=(a:string,b:string)=>fa?a:b,s=useSave(),pin=s.storm.xlDrop,role=s.storm.xlRole||0
 const [path,setPath]=useState(plan),r=routes[path],a=pin?nearest(pin):sites[13]
 const jump=(p:Point)=>change({xlDrop:{x:p.x,z:p.z}})
 function step(i:number){jump(sites[(sites.indexOf(a)+i+sites.length)%sites.length])}
 return <div className="xl-brief" dir="ltr">
 <div className="xl-paper" data-map="island" onClick={ev=>jump(roi(ev))}>
 <img src={chart} alt="Caspian XL"/><div className="xl-grid"/>
 <svg viewBox="-1200 -1200 2400 2400"><Flight r={r} to={pin}/></svg>
 <Marks fa={fa} on={pin} choose={jump}/>
 <Plane className="xl-plane" style={{...locate(r),transform:"translate(-50%,-50%) rotate("+(Math.atan2(r.b-r.z,r.a-r.x)*180/Math.PI+45)+"deg)"}}/>
 {pin&&<MapPin className="xl-pin" style={locate(pin)}/>}
 <small>2.4 KM</small></div>
 <div dir={fa?"rtl":"ltr"} className="xl-guide scroll-y">
 <div className="xl-title"><b>CASPIAN <em>XL</em></b><small>100 &nbsp; / &nbsp; 08:00</small></div>
 <div className="xl-line" dir="ltr"><button aria-label="Previous" onClick={()=>step(-1)}><ChevronLeft/></button>
 <strong dir={fa?"rtl":"ltr"}>{pin?(fa?a.fa:a.en):t("نقطهٔ فرود را بزن","Tap to mark")}</strong><button aria-label="Next" onClick={()=>step(1)}><ChevronRight/></button></div>
 {pin?<><div className="xl-risk"><span>{t("خطر","Risk")} <b dir="ltr">{a.risk}/5</b></span><i>{coords(pin)}</i><span>{t("لوت","Loot")} <b dir="ltr">{a.loot}/5</b></span></div>
 <p>{fa?a.tip:a.info}</p></>:<p>{t("۱۴ مقصد روی نقشه داری. یک نقطه بزن تا با تیمت بپری، یا پرش دستی را انتخاب کن.","Tap any of 14 sites to guide the squad, or jump manually.")}</p>}
 <div className="xl-buttons"><button data-newflight onClick={()=>{setPath(shuffle());sfx.click()}}><Shuffle/>{t("مسیر تازه","Reroute")}</button><button onClick={()=>change({xlDrop:null})}><RotateCcw/>{t("دستی","Manual")}</button></div>
 <div className="xl-classes">
 {roles.map((Icon,i)=><button key={i} data-role={i} aria-pressed={role===i} onClick={()=>change({xlRole:i})}><Icon/>{classes[i][fa?0:1]}</button>)}
 </div><p className="xl-power">{classes[role]?.[fa?2:3]}</p>
 </div>
 </div>
}
const span=420
function Terrain({e,wide=false}:{e:Engine,wide?:boolean}){
 const ref=useRef<HTMLCanvasElement>(null)
 const center=e.player.pos,px=wide?0:center.x,pz=wide?0:center.z
 useEffect(()=>{
  const cv=ref.current,src=e.built.group.userData.radar as HTMLCanvasElement
  if(!cv||!src?.width)return
  const c=cv.getContext("2d")!,s=wide?2400:span,r=src.width/2400
  c.fillStyle="#094b66";c.fillRect(0,0,cv.width,cv.height)
  c.drawImage(src,(1200+px-s/2)*r,(1200+pz-s/2)*r,r*s,r*s,0,0,cv.width,cv.height)
 },[px,pz,wide,e])
 return <canvas ref={ref} width={wide?1440:256} height={wide?1440:256}/>
}
function Overlay({e,wide=false}:{e:Engine,wide?:boolean}){
 const x=e.xl!,p=e.player,f=e.field,t=x.next,air=e.dropBusy
 const mark=air?f.pin:x.waypoint,close=!air&&!wide,n=close?.43:wide?1:1.75
 return <svg viewBox={close?[p.pos.x-span/2,p.pos.z-span/2,span,span].join(" "):"-1200 -1200 2400 2400"}>
 {close&&<><circle cx={p.pos.x} cy={p.pos.z} r="100" fill="none" stroke="#e0f9ff55" strokeWidth="2" strokeDasharray="9 7"/>
 <path transform={"translate("+p.pos.x+" "+p.pos.z+") rotate("+(-p.yaw*180/Math.PI)+")"} d="M0 0L-85 -135L85 -135Z" fill="#ffffdd37"/></>}
 {x.scan>x.time&&<circle cx={p.pos.x} cy={p.pos.z} r={180*(1-(x.scan-x.time)%2/2)} fill="#0beaff1c" stroke="#63fef8" strokeWidth={4*n}/>}
 {air&&<Flight r={x.route} to={mark}/>}
 <circle cx={x.center.x} cy={x.center.z} r={Math.max(e.zoneR,2)} stroke="#59ffeb" fill="#5efff510" strokeWidth={8*n}/>
 <circle cx={t.x} cy={t.z} r={Math.max(3,t.r)} fill="none" stroke="#fff9ce" strokeWidth={7*n} strokeDasharray={wide?"22 10":"46 20"}/>
 <path d={"M"+bridge.join(" ")} stroke={x.high?"#ff4133":"#fdcc6c"} strokeWidth={12*n}/>
 {(wide||close)&&f.rides.map((v,i)=>!v.driver&&(!close||dist(v.g.position,p.pos)<280)&&<rect key={i} x={v.g.position.x-11*n} y={v.g.position.z-11*n} width={22*n} height={22*n} fill={v.kind==="boat"?"#a8e7ff":"#fff7dd"} stroke="#182338" strokeWidth="4"/>)}
 {x.spots.map((c,i)=>!air&&(wide?c.gold:dist(c.p,p.pos)<214)&&<circle key={i} cx={c.p.x} cy={c.p.z} r={16*n} fill={c.gold?"#ffcb41":"#b9edff"} stroke="#111927" strokeWidth={4*n}/>)}
 {e.after.sites.map((v,i)=>v.owner&&<circle key={i} cx={v.mesh.position.x} cy={v.mesh.position.z} r={24*n} fill="#25ffac" stroke="#061929" strokeWidth="5"/>)}
 {f.squad.map((a,i)=>a.alive&&<circle key={i} cx={a.pos.x} cy={a.pos.z} r={18*n} fill={color[i+1]} stroke="#000" strokeWidth="5"/>)}
 {x.scan>x.time&&e.fighters.map((a,i)=>a.alive&&a.squad>0&&!a.landing&&dist(p.pos,a.pos)<180&&<circle key={i} cx={a.pos.x} cy={a.pos.z} r={21*n} fill="#ff3139" stroke="#fff" strokeWidth="6"/>)}
 {e.after.train&&<rect x={e.after.train.position.x-43} y={-115} width="76" height="34" fill="#ff964a" stroke="#2f2013" strokeWidth="5"/>}
 {f.crate&&<rect x={f.crate.position.x-26} y={f.crate.position.z-26} width="52" height="52" fill="#ff535c" stroke="white" strokeWidth="8"/>}
 {mark&&<><line x1={p.pos.x} y1={p.pos.z} x2={mark.x} y2={mark.z} stroke="#fdd374" strokeWidth="8" strokeDasharray="25 11"/><circle cx={mark.x} cy={mark.z} r={32*n} strokeWidth="9" stroke="white" fill="#fd5331"/></>}
 <path d="M0 -55L40 40L0 21L-40 40Z" transform={"translate("+p.pos.x+" "+p.pos.z+") rotate("+(-p.yaw*180/Math.PI)+") scale("+n+")"} fill="#ffba38" stroke="#041729" strokeWidth="9"/>
 </svg>
}
export function XLHUD({e}:{e:Engine}){
 const [open,show]=useState(false),[zoom,setZoom]=useState(1),[focus,centre]=useState<Point>({x:0,z:0}),[,bump]=useState(0)
 const [terrain,setTerrain]=useState(false)
 const x=e.xl!,p=e.player,f=e.field,fa=f.fa,t=(a:string,b:string)=>fa?a:b
 const air=e.dropBusy,q=x.next,mark=air?f.pin:x.waypoint,point=mark||p.pos
 const set=(v:Point|null)=>{
    if(air){const g=v?e.snap(v.x,v.z):null;f.pin=g?{x:g.x,z:g.z}:null}
    else x.waypoint=v
    sfx.click();bump(j=>j+1)
 }
 const toggle=(on:boolean)=>{show(on);e.setPaused(on);setZoom(1);centre({x:p.pos.x,z:p.pos.z})}
 useEffect(()=>{
   const key=(ev:KeyboardEvent)=>{if(ev.code==="KeyM"&&!ev.repeat)toggle(!open)}
   window.addEventListener("keydown",key);return ()=>window.removeEventListener("keydown",key)
 },[open])
 const dx=clamp(-focus.x/24*zoom,50-50*zoom,50*zoom-50),dz=clamp(-focus.z/24*zoom,50-50*zoom,50*zoom-50)
 const target=x.destination,turn=target?Math.atan2(target.x-p.pos.x,p.pos.z-target.z)+p.yaw:0
 const Skill=roles[x.role],hot=dist(p.pos,x.center)>e.zoneR,ready=Math.max(0,Math.ceil(x.nextSkill-x.time))
 return <>
 <button data-action="mapXL" className={"xl-mini"+(hot?" danger":"")} onClick={()=>toggle(true)} aria-label={t("نقشهٔ کامل","Full map")}>
 <span>{air?<img src={chart} alt=""/>:<Terrain e={e}/>}<Overlay e={e}/><small>N</small></span><b dir="ltr">{x.phase+1}/7　{format(Math.ceil(x.remaining))}</b></button>
 {air&&<div className="xl-caption">{f.pin?(fa?nearest(f.pin).fa:nearest(f.pin).en)+" · "+(x.touchdown?Math.round(dist(f.pin,p.pos))+"m":format(Math.max(0,Math.ceil(projection(f.pin,x.route).u*FLIGHT-x.routeClock)))):t("روی نقشه نقطه بزن","Tap the map to mark")}</div>}
 {!air&&p.alive&&!p.down&&!e.after.duel&&<>
 {!f.ride&&<button className="xl-ability" disabled={!!ready||!e.canAct} data-action="xlPower" onClick={()=>x.power()}><Skill/>{ready?ready+"s":classes[x.role][fa?0:1]}</button>}
 {x.near&&e.canAct&&!e.after.prompt()&&<button className="xl-open" data-action="xlLoot" onClick={()=>x.open()}><PackageOpen/>{x.near.loot?t("بردار","Loot"):t("باز کردن","Open")}</button>}
 {target&&<div className="xl-compass" data-hot={hot} dir="ltr"><MoveUp style={{transform:"rotate("+turn+"rad)"}}/>{Math.round(dist(p.pos,target))}m <b>{x.waypoint?t("نشان","PIN"):t("زون","ZONE")}</b></div>}
 </>}
 {open&&<div className="xl-dialog" role="dialog" aria-modal="true" dir="ltr" onPointerDown={ev=>ev.stopPropagation()}>
 <div className="xl-frame">
 <div className={"xl-paper zoom"+zoom} onClick={ev=>set(roi(ev))} style={{transform:"translate("+dx+"%,"+dz+"%) scale("+zoom+")"}}>
 {terrain?<Terrain e={e} wide/>:<img src={chart} alt=""/>}<div className="xl-grid"/><Overlay e={e} wide/>
 {(!terrain||air)&&<Marks on={mark} fa={fa} choose={set}/>}
 {mark&&<MapPin className="xl-pin" style={locate(mark)}/>}
 </div></div>
 <section dir={fa?"rtl":"ltr"}>
 <div className="xl-title"><b>CASPIAN <em>XL</em></b><button aria-label="close" onClick={()=>toggle(false)}><X/></button></div>
 <strong>{fa?nearest(point).fa:nearest(point).en} · {coords(point)}</strong>
 <p>{mark?<bdi dir="ltr">{Math.round(dist(mark,p.pos))+" m"}</bdi>:t("روی نقشه مقصدت را مشخص کن","Tap to mark your destination")}</p>
 <div className="xl-buttons"><button onClick={()=>{centre({...point});setZoom(Math.min(3,zoom+1))}}><Plus/></button><button onClick={()=>setZoom(Math.max(1,zoom-1))}><Minus/></button><button onClick={()=>set(null)}><RotateCcw/></button></div>
 <button className="xl-switchlayer" onClick={()=>setTerrain(!terrain)}>{terrain?t("نمای تصویری","Illustration"):t("نمای دقیق زمین","Terrain plan")}</button>
 <p>{t("خط‌چین • زون بعدی","Dashed • next zone")} · {Math.round(q.r)}m<br/>{t("مربع سفید • وسیله   |   طلایی • صندوق","White • ride  /  Gold • cache")}</p>
 <strong>{x.high?t("پل دژ بسته","Bridge flooded"):t("پل دژ باز","Bridge open")} · {format(Math.max(0,x.nextTide-x.time))}</strong>
 <button className="xl-confirm" onClick={()=>toggle(false)}>{t("بازگشت به نبرد","Resume")}</button>
 </section></div>}
 </>
}

