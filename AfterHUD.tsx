import {useEffect,useState} from "react";
import type {Engine} from "./engine";
import type {Replay} from "./AfterField";
import {mapPreviewURL} from "./maps";
import {useLang} from "./i18n";
import {ShieldPlus,Hand,ChevronUp,X} from "lucide-react";
export function Overlay({e}:{e:Engine}){
 const a=e.after,f=e.field,p=e.player,b=e.world.bounds,fa=f.fa;
 const caption=a.prompt(),guidance=a.guide(),site=a.waypoint(),at=site?.mesh.position;
 const theta=at?Math.atan2(p.pos.x-at.x,p.pos.z-at.z):0;
 const pos=(x:number,z:number)=>({left:3+94*(x-b.x0)/(b.x1-b.x0)+"%",top:3+94*(z-b.z0)/(b.z1-b.z0)+"%"});
 if(e.phase!=="playing"||e.dropBusy)return null;
 return <>
 {a.thermal&&e.fighters.slice(1).map(x=>{
   if(!x.alive||x.pos.distanceTo(p.pos)>55||!e.world.hasLOS(p.pos.x,p.pos.y+1.54,p.pos.z,x.pos.x,x.pos.y+1.25,x.pos.z))return null;
   const q=x.pos.clone();q.y+=1;q.project(e.camera);if(Math.abs(q.z)>1)return null;
   return <i className="as-hot" key={x.id} style={{left:(q.x+1)*50+"%",top:(1-q.y)*50+"%",height:Math.min(70,165/(1+p.pos.distanceTo(x.pos)))+"cqh"}}/>
 })}
 {!e.crowd&&<div className="as-radar">
 <img alt="" src={mapPreviewURL(e.cfg.map)}/>
 {e.mode!=="prop"&&e.fighters.slice(1).map(x=>x.alive&&(f.ally(x,p)||x.pos.distanceTo(p.pos)<19&&(!f.cut||a.thermal)&&e.world.hasLOS(p.pos.x,p.pos.y+1,p.pos.z,x.pos.x,x.pos.y+1,x.pos.z))?<i key={x.id} style={{...pos(x.pos.x,x.pos.z),background:f.ally(x,p)?"#67faff":"#ff5452"}}/>:null)}
 {a.sites.map((v,i)=>v.mesh.visible&&!v.live?<i key={i} style={{...pos(v.mesh.position.x,v.mesh.position.z),background:"#ffe47a",borderRadius:1}}/>:null)}
 {e.mode==="rescue"&&<i style={{...pos(e.rescueSpot.x,e.rescueSpot.z),background:"#72ff97"}}/>}
 <ChevronUp style={{...pos(p.pos.x,p.pos.z),transform:"translate(-50%,-50%) rotate("+(-p.yaw)+"rad)"}}/></div>}
 {guidance&&<div className="s-tip as-objective">{at&&<ChevronUp style={{transform:"rotate("+(p.yaw-theta)+"rad)"}}/>}{guidance}</div>}
 {!p.alive&&e.crowd&&a.sites.some(x=>x.owner===p)&&<div className="as-help">{fa?"در انتظار بازیابی پلاک توسط تیم":"Awaiting tag recovery"} · {Math.ceil((a.sites.find(x=>x.owner===p)?.expiry||0)-e.time)}</div>}
 {caption&&p.alive&&!p.down&&<button data-action="interact" className="as-interact" dir={fa?"rtl":"ltr"} onPointerDown={ev=>ev.stopPropagation()} onClick={()=>a.action()}>
 {a.canAid?<ShieldPlus/>:<Hand/>}<span>{caption}</span>{a.locked&&!a.riding&&<i style={{width:100*a.progress+"%"}}/>}</button>}
 {e.slideT>0&&<div className="as-skid"/>}
 </>
}
export function BestPlay({r,close}:{r:Replay;close:()=>void}){
 const [step,frame]=useState(0),fa=useLang()==="fa";
 useEffect(()=>{const timer=window.setInterval(()=>frame(n=>(n+1)%(r.poses.length+13)),108);return ()=>clearInterval(timer)},[r]);
 const all=r.poses,idx=Math.min(step,all.length-1),[x,z,h,k]=all[idx],end=idx===all.length-1;
 const dist=Math.max(9,...all.flatMap(a=>[Math.abs(a[0]-x),Math.abs(a[1]-z),Math.abs(a[2]-x),Math.abs(a[3]-z)]))*2.5;
 const points=(n:number)=>all.slice(0,idx+1).map(v=>v[n]+","+v[n+1]).join(" ");
 return <div className="as-replay" onClick={close}><header><button><X/></button><b>{fa?"بهترین حذف":"Best play"} • {r.name} · {Math.round(r.distance)}m {r.head?" · HEADSHOT":""}</b></header>
 <svg viewBox={[x-dist/2,z-dist/2,dist,dist].join(" ")}>
 <polyline points={points(0)} fill="none" stroke="#36ffe0" strokeWidth={dist*.008}/>
 <polyline points={points(2)} fill="none" stroke="#fa6445" strokeWidth={dist*.008}/>
 <circle cx={x} cy={z} r={dist*.024} fill="#42e8ff"/><circle cx={h} cy={k} r={dist*.023} fill="#ff5443"/>
 {end&&<><line x1={x} y1={z} x2={h} y2={k} stroke="#ffd657" strokeWidth={dist*.008}/><circle cx={h} cy={k} r={dist*.057} fill="none" stroke="#fff" strokeWidth={dist*.004}/></>}
 </svg><div className="nf-meter"><i style={{width:100*(idx+1)/all.length+"%"}}/></div></div>
}
