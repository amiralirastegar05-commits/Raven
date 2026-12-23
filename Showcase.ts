import * as THREE from "three";
import type { Character } from "./character";

/** Extra close-up detail for the starting outfit, only on the lobby mannequin.
 * One vertex-colored mesh per moving limb. No equipment or gameplay state. */
export function dressMannequin(char:Character) {
  const meshes: THREE.Mesh[] = [];
  const mat = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.62,metalness:.18});
  const unit = new THREE.BoxGeometry().toNonIndexed();
  const attr=unit.getAttribute("position");
  const ice=char.skin.id==="glacier",fire=char.skin.id==="flamewing";
  const custom=!ice&&!fire&&char.skin.id!=="rookie";
  const ink=ice?"#112743":"#111725",carbon=custom?char.skin.shirt:ice?"#7196b6":fire?"#4c2c27":"#223042",edge=custom?char.skin.gearColor:ice?"#caddef":fire?"#b54d1a":"#395266",light=fire?"#fffaa9":"#80edff",stripe=custom?char.skin.accent:ice?"#22cdff":"#ff8c23";
  function kit(parent:THREE.Object3D, defs:[number,number,number,number,number,number,string][]) {
    const p:number[]=[],c:number[]=[];
    for(const [w,h,d,x,y,z,color] of defs) {
      const tint=new THREE.Color(color);
      for(let i=0;i<attr.count;i++) {
        p.push(x+attr.getX(i)*w,y+attr.getY(i)*h,z+attr.getZ(i)*d);
        c.push(tint.r,tint.g,tint.b);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute("position",new THREE.Float32BufferAttribute(p,3));
    g.setAttribute("color",new THREE.Float32BufferAttribute(c,3));g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,mat);
    parent.add(mesh);meshes.push(mesh);
  }
  kit(char.head,[
    [.58,.15,.59,0,.5,0,carbon],[.5,.063,.48,0,.59,0,edge],
    [.61,.044,.65,0,.431,-.02,ink],[.18,.102,.052,0,.51,-.308,ink],
    [.11,.028,.018,0,.515,-.34,stripe],
    [.54,.195,.13,0,.09,-.212,ink],[.36,.135,.058,0,.097,-.295,carbon],
    [.1,.076,.032,0,.105,-.331,ink],[.055,.015,.01,0,.105,-.349,stripe],
    [.565,.163,.082,0,.29,-.237,carbon],[.5,.115,.025,0,.29,-.283,fire?"#cb481b":"#055174"],
    [.465,.056,.018,0,.31,-.301,fire?"#ffaf1b":"#089ab6"],[.165,.018,.01,-.105,.329,-.31,light],
    [.038,.018,.01,.023,.329,-.31,light],[.06,.055,.042,0,.24,-.301,ink]
  ]);
  kit(char.upper,[
    [.54,.5,.335,0,.382,.012,ink],[.475,.31,.087,0,.42,-.155,carbon],
    [.28,.15,.2,0,.55,-.105,edge],[.15,.035,.02,0,.565,-.21,stripe],
    [.52,.09,.35,0,.096,0,ink],[.134,.072,.025,0,.096,-.184,edge],
    [.45,.5,.22,0,.406,.248,carbon],[.35,.22,.08,0,.462,.356,ink],
    [.027,.33,.03,-.18,.692,.29,ink],
  ]);
  for(const i of [-1,1]){
    const arm=i<0?char.armL:char.armR,leg=i<0?char.legL:char.legR;
    kit(char.head,[
      [.08,.22,.225,i*.283,.266,.01,ink],[.04,.155,.155,i*.335,.271,.01,edge],
      [.03,.085,.085,i*.355,.271,.01,carbon],[.023,.027,.075,i*.373,.27,.01,stripe]
    ]);
    kit(char.upper,[
      [.088,.32,.37,i*.17,.56,0,edge],[.076,.074,.032,i*.17,.585,-.186,ink],
      [.17,.22,.092,i*.104,.278,-.21,edge],[.175,.067,.028,i*.104,.345,-.265,carbon],
      [.09,.14,.164,i*.27,.172,.012,carbon],
    ]);
    kit(arm,[
      [.267,.167,.276,0,-.064,0,carbon],[.28,.055,.285,0,-.12,0,edge],
      [.248,.04,.25,0,-.242,0,stripe],[.248,.072,.248,0,-.427,0,carbon],
      [.243,.11,.24,0,-.505,0,edge],[.235,.16,.235,0,-.633,0,ink]
    ]);
    kit(leg,[
      [.26,.074,.263,0,-.144,0,ink],[.082,.176,.196,i*.143,-.147,.013,carbon],
      [.205,.181,.058,0,-.364,-.146,carbon],[.146,.094,.06,0,-.356,-.169,edge],
      [.27,.065,.32,0,-.65,-.026,ink],[.258,.066,.29,0,-.521,-.019,edge],
    ]);
  }
  if(custom)for(const i of [-1,1])kit(char.head,[[.05,.064,.45,i*.215,.588,0,stripe],[.055,.12,.1,i*.24,.36,-.268,edge],[.08,.035,.21,i*.255,.37,-.14,stripe]]);
  if(fire)for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      kit(char.head,[[.117,.061,.33,side*.318,.524-i*.068,.15+i*.083,i===1?"#ffc441":"#dc7020"]]);
      kit(char.upper,[[.116,.062,.33,side*.29,.68-i*.076,.196+i*.068,i===1?"#ffbd51":"#bc4715"]]);
    }
  }
  if(ice){
    kit(char.head,[[.28,.074,.18,0,.66,-.06,edge],[.14,.045,.25,0,.696,-.06,carbon],[.115,.064,.047,0,.525,-.348,"#2ac6fd"]]);
    kit(char.upper,[[.18,.1,.04,.04,.534,-.23,ink],[.12,.033,.023,.04,.532,-.259,stripe]]);
  }
  unit.dispose();
  return ()=>{for(const m of meshes) m.geometry.dispose();mat.dispose();};
}

