import * as T from "three"
import {frames,sculptRifle} from "../RifleStudio"
import {Character} from "../character"
import {getSkin,SKINS} from "../skins"
import {disposeBlocks} from "../Blockwork"
// Optional local studio. Renders only the project's own models for the inventory.
const r=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
const s=new T.Scene()
s.add(new T.HemisphereLight("#f4fcff","#dfc89f",1.24))
for(const [x,y,z,c,v] of [[3,5,4,0xffedde,2.4],[-3,1,-1,0x71d2ff,3.8],[3,3,-4,0xffad59,3.5],[1,-.8,4,0xdee5ff,.77]]){
 const l=new T.DirectionalLight(c,v);l.position.set(x,y,z);s.add(l)
}
r.toneMapping=T.NeutralToneMapping
export const rifles=Object.keys(frames),outfits=SKINS.map(i=>i.id)
export function pose(id:string,skin=false){
 const char=skin?new Character(getSkin(id),"",false):null
 const g=char?char.root:sculptRifle(id).group
 if(char){
   char.tag.visible=false;char.gunPivot.visible=false
   char.armL.rotation.set(.16,.22,-.13);char.armR.rotation.set(.06,-.22,.13)
   char.head.rotation.y=-.12;char.legL.rotation.z=-.09;char.legR.rotation.z=.09
   g.rotation.y=Math.PI+.48
 }else g.rotation.set(.23,-Math.PI/2+.24,.105,"ZXY")
 s.add(g)
 const size=new T.Vector3(),center=new T.Vector3()
 if(!skin){
  const bb=new T.Box3().setFromObject(g)
  bb.getSize(size);bb.getCenter(center)
 }else{size.set(1.75,2.46,2);center.set(0,1.14,0)}
 const width=skin?360:768,height=skin?482:236
 const aspect=width/height,v=Math.max(size.y,size.x/aspect)*(skin?.51:.538)
 const cam=new T.OrthographicCamera(-v*aspect,v*aspect,v,-v,.1,18)
 cam.position.copy(center);cam.position.z+=6
 r.setSize(width,height);r.render(s,cam)
 const data=r.domElement.toDataURL("image/webp",.96)
 if(char)char.dispose();else disposeBlocks(g)
 s.remove(g)
 return data
}
