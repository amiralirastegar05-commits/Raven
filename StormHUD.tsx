import {XLHUD} from "./CaspianUI";
import {Overlay} from "./AfterHUD";
import {isRoyale} from "./modes";
import {useState,type ReactNode} from "react";
import {Aperture,Flashlight,Backpack,Box,ChevronLeft,ChevronRight,Eye,ScanEye,Car,UsersRound,TriangleAlert,Crosshair,RotateCcw,Plus,CloudRain,Helicopter,Ship,Bike} from "lucide-react";
import type {Engine} from "./engine";
import {getWeapon,LADDER} from "./weapons";
import {useLang} from "./i18n";
import {getSave} from "./storage";
export function FieldHUD({e}:{e:Engine}){
 const [open,panel]=useState(""),fa=useLang()==="fa",t=(a:string,b:string)=>fa?a:b;
 const f=e.field,p=e.player,m=e.mode,br=isRoyale(m),night=m==="blackout",boss=e.fighters.find(x=>x.boss&&x.alive);
 const btn=(id:string,label:string,icon:ReactNode,on=false)=> <button key={id} title={label} aria-label={label} aria-pressed={on} data-action={id} onClick={()=>{
 if(id==="bag"||id==="more")panel(open===id?"":id);else{f.action(id);if(id.startsWith("bag-"))panel("");}}}>{icon}<span>{label}</span></button>;
 const vehicle=f.ride||f.near;
 const tip=e.after.guide()?"":night?(f.cut?t("قطع برق","POWER OUT"):t("برق فعال","GRID ON"))+"  ·  "+Math.ceil((f.time%32<9?9:f.time%32<26?26:41)-f.time%32)
 :m==="range"?t("اصابت","HITS")+"  "+f.scores+" / "+f.shots
 :m==="prop"?(f.hidden()?t("مخفی","HIDDEN"):t("در دید دشمن","EXPOSED"))
 :m==="survival"?t("موج ","WAVE ")+e.wave+"/5"+(boss?"   •   BOSS   "+Math.ceil(boss.health):"")
 :m==="gungame"?Math.min(10,p.kills+1)+"/10  •  "+(p.kills<9?" → "+getWeapon(LADDER[p.kills+1]).name:t("حذف نهایی","FINAL KILL"))
 :e.xl&&e.dropBusy?"":br?(f.ride?Math.round(Math.abs(f.ride.speed)*3.6)+" km/h":f.swim?t("شنا","SWIMMING"):f.crate?t("تدارکات","AIRDROP")+" "+Math.round(p.pos.distanceTo(f.crate.position))+" m":f.storm?t("باران","RAIN"):e.xl?.location||""):"";
 const grenades=fa?["انفجاری","دودزا","نورزا"]:["Frag","Smoke","Flash"];
 return <>
 {e.xl&&e.phase==="playing"&&p.alive&&!f.replay&&<XLHUD e={e}/>}
 <Overlay e={e}/>
 {!f.replay&&night&&f.nv&&<div className="s-nvg"/>}
 {!f.replay&&p.blind>0&&<div className="s-flash" style={{opacity:Math.min(.97,p.blind)}}/>}
 {f.replay>0?<div className="s-replay" dir="ltr"><i/> KILLCAM &nbsp; / &nbsp; {e.fighters[f.killer]?.name}<span style={{width:(1-f.replay/1.85)*100+"%"}}/></div>:
 p.down>0?<div className="s-replay">{p.revive>0? t("در حال احیا","REVIVING")+" "+Math.ceil(100*p.revive/2.25)+"%":t("منتظر احیا","AWAITING REVIVE")+" "+Math.ceil(p.down)}</div>:
 e.phase==="playing"&&p.alive&&<>
 {tip&&<div className="s-tip" data-alert={f.cut||!!boss} dir="ltr">{f.storm&&<CloudRain/>}{tip}</div>}
 {br&&f.squad.length>0&&<div className="s-team">{f.squad.map((a,i)=><div key={i} style={{color:["#49e9ff","#d5fd43","#d987ff"][i]}}>{a.alive?(a.down?"✚ "+Math.round(a.down):"◆"):"×"} {a.name}<i style={{width:Math.max(1,a.health)+"%"}}/></div>)}</div>}
 {!e.dropBusy&&<div className="s-tools" dir="ltr">
 {/* the gear sheet is gone: lean, inspect, grenade and the heal kit are on the
    strip itself so a switch never costs two taps in the middle of a fight */}
 {!f.ride&&btn("left",t("خم چپ","Lean L"),<ChevronLeft/>,f.lean===-1)}
 {!f.ride&&btn("right",t("خم راست","Lean R"),<ChevronRight/>,f.lean===1)}
 {!f.ride&&btn("inspect",t("بررسی","Inspect"),<Eye/>,f.inspect>0)}
 {!f.ride&&btn("nade",grenades[f.grenade],f.grenade===0?<Aperture/>:f.grenade===1?<CloudRain/>:<TriangleAlert/>,!!f.grenade)}
 {m==="range"&&btn("reload",t("بازنشانی","Reset"),<RotateCcw/>)}
 {!f.ride&&btn("heal","× "+f.kits,<Plus/>)}
 {night&&btn("nv",t("دید در شب","Night vision"),<ScanEye/>,f.nv)}
 {night&&btn("thermal",t("حرارتی","Thermal"),<Eye/>,e.after.thermal)}
 {night&&btn("torch",t("چراغ‌قوه","Light"),<Flashlight/>,f.torch)}
 {m==="prop"&&btn("prop",(fa?["استتار","جعبه","بشکه","کمد","صندلی","میز","لاستیک","سطل","کپسول"]:["Hide","Crate","Barrel","Locker","Chair","Table","Tyres","Bin","Tank"])[f.prop],<Box/>,!!f.prop)}
 {br&&btn("bag",t("کوله","Pack"),<Backpack/>,open==="bag")}
 {br&&f.squad.length>0&&btn("order",(fa?["همراهم","ایست","حمله"]:["Follow","Hold","Push"])[f.order],<UsersRound/>,f.order!==0)}
 {vehicle&&btn("ride",f.ride?t("پیاده شو","Exit"):({tank:t("تانک","Tank"),armored:t("زرهی","Armored"),boat:t("قایق","Boat"),car:t("خودرو","Car"),bike:t("موتور","Bike"),heli:t("بالگرد","Heli")})[vehicle.kind],vehicle.kind==="boat"?<Ship/>:["armored","tank","car"].includes(vehicle.kind)?<Car/>:vehicle.kind==="bike"?<Bike/>:<Helicopter/>,true)}
 </div>}
 {open==="bag"&&!e.dropBusy&&<div className="s-pop" dir="ltr">
 {f.bag.map(id=>btn("bag-"+id,fa?getWeapon(id).fa:getWeapon(id).name,<Crosshair/>,e.weapon.id===id))}
 </div>}
 </>}
 </>
}
export function RadarDetail({e}:{e?:Engine}){
 const mark=e?e.field.pin:getSave().storm.drop;
 return <>{mark&&<path transform={"translate("+mark.x+" "+mark.z+")"} d="M0 0l-13 -23a14 14 0 1 1 26 0Z" fill="#ff3c42" stroke="white" strokeWidth="3"/>}
 {e?.after.sites.map((v,i)=>v.mesh.visible&&<circle key={"site"+i} cx={v.mesh.position.x} cy={v.mesh.position.z} r="18" stroke="#000" strokeWidth="3" fill={v.owner?"#52ffd9":"#ffa737"}/>)}
 {e?.after.train&&<rect x={e.after.train.position.x-41} y="-212" width="47" height="18" fill="#ff9763"/>}
 {e?.field.squad.map((a,i)=>a.alive&&<circle key={i} cx={a.pos.x} cy={a.pos.z} r="14" stroke="black" strokeWidth="2" fill={["#49e9ff","#d5fd43","#d987ff"][i]}/>)}
 {e?.field.crate&&<rect x={e.field.crate.position.x-10} y={e.field.crate.position.z-10} width="20" height="20" fill="#f54" stroke="#fff" strokeWidth="2"/>}</>
}
