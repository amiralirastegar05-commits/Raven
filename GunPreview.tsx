import {evolveRifle} from "./Forge";

import {useEffect,useRef,useState} from "react";
import * as T from "three";
import {RoomEnvironment} from "three/examples/jsm/environments/RoomEnvironment.js";
import {Rotate3D} from "lucide-react";
import {buildGun} from "./character";
import {applyFinish} from "./finishes";
import {getCharm,getSticker,type AttachmentSet} from "./attachments";
import WeaponArt from "./WeaponArt";
import type {WeaponId} from "./weapons";
import {useLang} from "./i18n";

type Ctx = {
  r: T.WebGLRenderer;
  scene: T.Scene;
  cam: T.PerspectiveCamera;
  root: T.Group;
  draw: () => void;
  resize: () => void;
};

/**
 * The renderer is created once and the rifle is rebuilt inside it whenever the
 * paint, the attachments or the level change. Wiping a WebGL context on every
 * tap used to run out of contexts on phones, the preview then dropped to the
 * flat artwork and the paint looked like it did nothing.
 */
export default function GunPreview({id,level,at,finish}:{id:WeaponId;level:number;at:AttachmentSet;finish?:string}){
 const el=useRef<HTMLDivElement>(null),ctx=useRef<Ctx|null>(null),[failed,fail]=useState(false),fa=useLang()==="fa";

 /* ---- renderer, camera, lights: mounted once ---- */
 useEffect(()=>{
  const host=el.current;if(!host)return;
  let r:T.WebGLRenderer;
  try{r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})}catch{fail(true);return}
  const cv=r.domElement;
  cv.style.cssText="width:100%;height:100%;display:block;cursor:grab;touch-action:none";
  host.prepend(cv);r.setPixelRatio(Math.min(2,window.devicePixelRatio));
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.025,20),root=new T.Group();
  const env=new RoomEnvironment(),pm=new T.PMREMGenerator(r),target=pm.fromScene(env,.05);
  scene.environment=target.texture;scene.environmentIntensity=.72;
  for(const [x,y,z,c,v] of [[1,3,3,0xfff0de,2.45],[-2,1,-2,0x6bd2ff,3.45],[3,0,-1,0xffb05a,1.6]]){const l=new T.DirectionalLight(c,v);l.position.set(x,y,z);scene.add(l)}
  scene.add(root);
  let yaw=-.34,pitch=.19,px=0,py=0,dragging=false,size=1;
  const draw=()=>{root.rotation.set(0,yaw,.075,"ZYX");root.rotateX(pitch);r.render(scene,cam)};
  const resize=()=>{
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    r.setSize(w,h,false);cam.aspect=w/h;cam.position.z=Math.max(size/cam.aspect*2.24,size*.62,.94);cam.updateProjectionMatrix();draw();
  };
  ctx.current={r,scene,cam,root,draw,resize};
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);dragging=true;px=e.clientX;py=e.clientY;cv.style.cursor="grabbing"};
  cv.onpointermove=e=>{if(!dragging)return;yaw+=(e.clientX-px)*.015;pitch+=(e.clientY-py)*.018;px=e.clientX;py=e.clientY;draw()};
  cv.onlostpointercapture=()=>{dragging=false;cv.style.cursor="grab"};
  cv.ondblclick=()=>{yaw=-.34;pitch=.19;draw()};
  const obs=new ResizeObserver(()=>{ const b=new T.Box3().setFromObject(root); const s=b.getSize(new T.Vector3()); size=Math.max(s.x*1.1,s.y*2.2); resize(); });
  obs.observe(host);resize();
  return ()=>{
    obs.disconnect();cv.remove();
    root.traverse(o=>{const m=o as T.Mesh;if(m.isMesh){m.geometry?.dispose();const mm=m.material as T.Material|T.Material[];if(Array.isArray(mm))mm.forEach(v=>v.dispose());else mm?.dispose()}});
    target.dispose();env.dispose();pm.dispose();r.dispose();r.forceContextLoss();ctx.current=null;
  };
 },[]);

 /* ---- the rifle itself: rebuilt on every change, same context ---- */
 useEffect(()=>{
  const c=ctx.current;if(!c)return;
  while(c.root.children.length){const o=c.root.children[0];c.root.remove(o);const m=o as T.Mesh;m.traverse?.(n=>{const k=n as T.Mesh;if(k.isMesh){k.geometry?.dispose();const mm=k.material as T.Material|T.Material[];if(Array.isArray(mm))mm.forEach(v=>v.dispose());else mm?.dispose()}});}
  const gun=buildGun(id).group;
  applyFinish(gun,finish);
  evolveRifle(gun,id,level);
  const accessory=(color:string,x:number,y:number,z:number,w:number,h:number,d:number)=>{
   const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color,roughness:.3,metalness:.25}));
   m.position.set(x,y,z);gun.add(m);return m;
  };
  if(at.charm!=="none"){const ch=getCharm(at.charm);accessory(ch.color2,.05,-.073,.165,.008,.085,.008);accessory(ch.color,.05,-.14,.165,.019,.055,.055).rotation.x=.785}
  if(at.sticker!=="none"){const st=getSticker(at.sticker);for(const side of [-1,1])for(let i=0;i<3;i++)accessory(i===1?st.color:st.color2,.044*side,.003,.05+.025*i,.006,.052,.013).rotation.x=.5}
  gun.rotation.y=Math.PI/2;
  const box=new T.Box3().setFromObject(gun);
  gun.position.sub(box.getCenter(new T.Vector3()));
  c.root.add(gun);
  c.resize();
 },[id,level,finish,at.scope,at.charm,at.sticker]);

 if(failed)return <WeaponArt id={id} level={level} attachments={at} className="relative w-[94%]"/>;
 return <div ref={el} className="nf-inspect"><span><Rotate3D/>{fa?"برای چرخش بکش":"Drag to rotate"}</span></div>;
}
