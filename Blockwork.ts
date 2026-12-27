import * as T from "three"

/** Hard-edged, vertex-coloured plates. A part is a box, with an optional tiny
 * chamfer. The entire moving piece (for example a helmet) is a single draw. */
export const FABRIC=0, METAL=1, LIGHT=2, WOOD=3, RUBBER=4, GLASS=5
export type Block=[number,number,number,number,number,number,string,number?,number?,number?,number?]
type V=[number,number,number]
type Facet={pts:V[],normal:V,flat:boolean}
function template(bevel:boolean){
 const list:Facet[]=[]
 // Each corner of a chamfered cube has three vertices. A coordinate of
 // magnitude one in this template is inset by the bevel distance.
 for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
   const n=[x,y,z],count=Math.abs(x)+Math.abs(y)+Math.abs(z)
   if(!count||!bevel&&count>1)continue
   const pts:V[]=[]
   for(const a of [-1,1])for(const b of [-1,1])for(const c of [-1,1]){
     if((x&&x!==a)||(y&&y!==b)||(z&&z!==c))continue
     for(let k=0;k<3;k++)if(n[k])pts.push([a*(k===0?2:1),b*(k===1?2:1),c*(k===2?2:1)])
   }
   const normal=new T.Vector3(x,y,z).normalize()
   const ax=new T.Vector3().crossVectors(normal,Math.abs(normal.y)>.96?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
   const ay=new T.Vector3().crossVectors(normal,ax)
   const angle=(v:V)=>Math.atan2(ay.x*v[0]+ay.y*v[1]+ay.z*v[2],ax.x*v[0]+ax.y*v[1]+ax.z*v[2])
   pts.sort((a,b)=>angle(a)-angle(b))
   list.push({pts,normal:normal.toArray() as V,flat:count===1})
 }
 return list
}
const square=template(false),chamfer=template(true)
export function blockMaterial(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.16})
 m.onBeforeCompile=shader=>{
   const varying="varying vec3 vFinish;\n"
   shader.vertexShader="attribute vec3 surface;\n"+varying+shader.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\n vFinish=surface;")
   shader.fragmentShader=varying+shader.fragmentShader
    .replace("#include <color_fragment>",`#include <color_fragment>
     vec2 st=vFinish.xy;
     float kind=floor(vFinish.z+0.5);
     float closeUp=1.0-smoothstep(0.8,2.1,fwidth(st.x*80.0)+fwidth(st.y*80.0));
     if(kind==0.0){
       vec2 weave=mod(floor(st*93.0),2.0);
       diffuseColor.rgb*=1.0+(.075-abs(weave.x-weave.y)*.15)*closeUp;
     }
     if(kind==3.0){
       float grain=sin(st.x*634.0+sin(st.y*36.0)*2.0+sin(st.x*147.0)*3.0);
       diffuseColor.rgb*=.94+.16*grain*closeUp;
     }`)
    .replace("#include <metalnessmap_fragment>",`#include <metalnessmap_fragment>
     metalnessFactor=kind==1.0?clamp(metalness*2.35,.2,.77):kind>4.5?.24:.045;
     roughnessFactor=kind==1.0?roughness*.74:kind>4.5?.16:kind==3.0?.58:.79;`)
    .replace("#include <emissivemap_fragment>",`#include <emissivemap_fragment>
     if(kind==2.0)totalEmissiveRadiance+=diffuseColor.rgb*1.35;
     if(kind==5.0)totalEmissiveRadiance+=diffuseColor.rgb*.24;`)
    .replace("#include <opaque_fragment>",`float rim=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
     outgoingLight+=rim*vec3(.13,.21,.26)*(kind==1.0||kind==5.0?.76:.21);
     #include <opaque_fragment>`)
 }
 m.userData.prism=true
 return m
}
export class Blocks{
 parts:Block[]=[]
 add=(...box:Block)=>{this.parts.push(box)}
 mesh(name:string,shadows=true,compact=false){
  const pos:number[]=[],norm:number[]=[],rgb:number[]=[],fx:number[]=[],ix:number[]=[]
  const q=new T.Quaternion(),v=new T.Vector3(),n=new T.Vector3(),color=new T.Color(),ang=new T.Euler()
  for(const [x,y,z,w,h,d,c,mat=0,rx=0,rz=0,ry=0] of this.parts){
   const min=Math.min(w,h,d)
   if(min<=0)continue
   const b=compact||min<.022||mat===LIGHT?0:Math.min(.0095,min*.103)
   color.set(c)
   q.setFromEuler(ang.set(rx,ry,rz,"ZXY"))
   for(const f of b?chamfer:square){
    const j=pos.length/3,normal=f.normal
    n.set(...normal).applyQuaternion(q)
    const light=(f.flat?1:1.13)*(n.y>.95?1.06:n.y<-.65?.63:1)
    for(const a of f.pts){
     const u=Math.sign(a[0])*(w*.5-(Math.abs(a[0])===1?b:0)),t=Math.sign(a[1])*(h*.5-(Math.abs(a[1])===1?b:0)),l=Math.sign(a[2])*(d*.5-(Math.abs(a[2])===1?b:0))
     v.set(u,t,l).applyQuaternion(q)
     pos.push(x+v.x,y+v.y,z+v.z);norm.push(n.x,n.y,n.z)
     const k=light*(v.y<0&&mat!==LIGHT?(mat===GLASS?.43:.79):1)
     rgb.push(color.r*k,color.g*k,color.b*k)
     fx.push(normal[1]?u:t,normal[2]?u:l,mat)
    }
    ix.push(j,j+1,j+2);if(f.pts.length===4)ix.push(j,j+2,j+3)
   }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute("position",new T.Float32BufferAttribute(pos,3))
  geo.setAttribute("normal",new T.Float32BufferAttribute(norm,3))
  geo.setAttribute("color",new T.Float32BufferAttribute(rgb,3))
  geo.setAttribute("surface",new T.Float32BufferAttribute(fx,3))
  geo.setIndex(ix)
  const m=new T.Mesh(geo,blockMaterial())
  m.castShadow=shadows;m.receiveShadow=shadows;m.name=name
  return m
 }
}
export function disposeBlocks(root:T.Object3D){
 root.traverse(obj=>{
  const m=obj as T.Mesh<T.BufferGeometry,T.Material>
  if(m.isMesh&&m.material?.userData?.prism){m.material.dispose();m.geometry.dispose()}
 })
}

