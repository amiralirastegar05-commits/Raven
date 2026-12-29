import {useState,useRef} from "react";
import {createPortal} from "react-dom";
import {Crosshair,Scan,ChevronsUp,RotateCcw,Save,X,Music2,Bomb,ChevronsDown,Move,Minimize2,Maximize2,ChevronLeft,ChevronRight,Eye,Plus,EyeOff,ArrowUp,ArrowDown,SteeringWheel} from "lucide-react";
import {CONTROL_BASE,CONTROL_LABEL,controlHidden,controlLayout,setControlHidden,setLayout,useSave,type ControlId} from "./storage";
/** on foot keys and the driving pad are edited as two separate groups */
const MAIN_IDS:ControlId[]=["fire","aim","jump","nade","slide","dance","leanL","leanR","inspect","nadeType","heal"];
const DRIVE_IDS:ControlId[]=["steerL","steerR","gas","brake"];
import {stageRect,toStage} from "./stage";
import {useLang} from "./i18n";
import {locationArt} from "./Skyline";
const glyph:Record<ControlId,typeof Crosshair>={fire:Crosshair,aim:Scan,jump:ChevronsUp,nade:Bomb,slide:ChevronsDown,dance:Music2,prone:Move,leanL:ChevronLeft,leanR:ChevronRight,inspect:Eye,nadeType:Bomb,heal:Plus,gas:ArrowUp,brake:ArrowDown,steerL:SteeringWheel,steerR:SteeringWheel};
const clamp=(x:number,l:number,h:number)=>Math.min(h,Math.max(l,x));
export default function LayoutEditor({onClose}:{onClose:()=>void}){
 const s=useSave(),fa=useLang()==="fa",cfg=s.settings;
 const root=useRef<HTMLDivElement>(null),drag=useRef<{id:ControlId;pointer:number;x:number;y:number;resize:boolean;base:number;dist:number}|null>(null);
 const [draft,change]=useState(()=>controlLayout(cfg)),[sel,select]=useState<ControlId>("fire"),[hide,toggle]=useState(false);
 const [view,pick]=useState<"main"|"drive">("main");
 const ids=view==="main"?MAIN_IDS:DRIVE_IDS;
 const active:ControlId=ids.includes(sel)?sel:ids[0];
 const edit=(id:ControlId,x:number,y:number,size:number)=>{
 const r=stageRect(root.current!),v=clamp(size,.55,1.9),half=CONTROL_BASE[id]*cfg.controlScale*v/2+3;
 const dx=Math.max(.06,half/r.width),dy=Math.max(.08,half/r.height);
 change(d=>({...d,[id]:{x:clamp(x,dx,1-dx),y:clamp(y,dy,1-dy),size:v}}));};
 const b=draft[active];
 const resetGroup=()=>{const def=controlLayout({...cfg,layout:{}});change(d=>{const n={...d};for(const id of ids)n[id]=def[id];return n;});};
 return createPortal(<div ref={root} dir="ltr" className="s-layout" role="dialog" aria-modal="true" style={{backgroundImage:'linear-gradient(#0411218c,#06132199),url('+locationArt(s.map==="random"?"neocity":s.map)+')'}}
 onPointerMove={ev=>{
 const a=drag.current;if(!a||a.pointer!==ev.pointerId)return;const pt=toStage(ev.clientX,ev.clientY),r=stageRect(root.current!),v=draft[a.id];
 if(a.resize)edit(a.id,v.x,v.y,a.base*Math.hypot(pt.x-r.left-r.width*v.x,pt.y-r.top-r.height*v.y)/a.dist);
 else edit(a.id,(pt.x-r.left-a.x)/r.width,(pt.y-r.top-a.y)/r.height,v.size);
 }}
 onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>
 <div className="s-grid"/><Crosshair className="s-cross"/><div className="s-joy"><Move/></div>
 <header dir={fa?"rtl":"ltr"} className={hide?"small":""}>
 <button aria-label="toolbar" onClick={()=>toggle(!hide)}>{hide?<Maximize2/>:<Minimize2/>}</button>
 {!hide&&<>
 <button aria-label="cancel" onClick={onClose}><X/></button>
 <div className="s-groups" role="tablist">
  <button role="tab" aria-selected={view==="main"} aria-pressed={view==="main"} onClick={()=>pick("main")}>{fa?"دکمه‌های اصلی":"On foot"}</button>
  <button role="tab" aria-selected={view==="drive"} aria-pressed={view==="drive"} onClick={()=>pick("drive")}><SteeringWheel/>{fa?"ماشین و موتور":"Vehicle"}</button>
 </div>
 <label>{CONTROL_LABEL[active][fa?"fa":"en"]} &nbsp; {Math.round(b.size*100)}%<input type="range" min={55} max={190} value={Math.round(b.size*100)} onChange={ev=>edit(active,b.x,b.y,+ev.target.value/100)}/></label>
 <button onClick={resetGroup}><RotateCcw/>{fa?"پیش‌فرض":"Reset"}</button>
 <button aria-pressed={controlHidden(cfg,active)} onClick={()=>{setControlHidden(active,!controlHidden(cfg,active));}}>{controlHidden(cfg,active)?<Eye/>:<EyeOff/>}{controlHidden(cfg,active)?(fa?"نمایش":"Show"):(fa?"حذف":"Hide")}</button>
 <button className="s-gold" onClick={()=>{setLayout(draft);onClose();}}><Save/>{fa?"ذخیره":"Save"}</button>
 </>}
 </header>
 {ids.map(id=>{
 const v=draft[id],size=CONTROL_BASE[id]*cfg.controlScale*v.size,G=glyph[id];
 return <button key={id} aria-label={CONTROL_LABEL[id][fa?"fa":"en"]} className="s-key" data-off={controlHidden(cfg,id)||undefined} aria-pressed={id===active} style={{left:v.x*100+"%",top:v.y*100+"%",width:size,height:size}}
 onPointerDown={ev=>{
 select(id);ev.currentTarget.setPointerCapture(ev.pointerId);
 const r=stageRect(root.current!),a=toStage(ev.clientX,ev.clientY),x=a.x-r.left-v.x*r.width,y=a.y-r.top-v.y*r.height;
 drag.current={id,pointer:ev.pointerId,x,y,resize:(ev.target as HTMLElement).tagName==="I",dist:Math.max(1,Math.hypot(x,y)),base:v.size};
 }}><G/>{id===active&&<i/>}</button>})}
 {!hide&&<small>{view==="main"
  ?(fa?"دکمه را بکش تا جابه‌جا شود. دستگیرهٔ زرد اندازه را تغییر می‌دهد.":"Drag to move • drag the yellow handle to resize")
  :(fa?"این‌ها فقط وقتی روی ماشین یا موتور نشسته‌ای دیده می‌شوند.":"These only show while you are on a bike or a car.")}</small>}
 </div>,document.querySelector(".stage-root")||document.body);
}
