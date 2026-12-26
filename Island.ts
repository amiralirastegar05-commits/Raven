import type { MapBuilder } from "./mapBuilder";

/** Caspian • 800 metre playfield. World coordinates and the minimap share a seed. */
export function buildIsland(b:MapBuilder) {
  b.size(400,400);
  const rng=b.rng;
  const palette:Record<string,string>={
    grass:"#607d48",field:"#81945f",sea:"#147c97",wake:"#84e9dd",sand:"#dfc48b",
    cliff:"#877769",rock:"#71675e",asphalt:"#505760",paint:"#ede9cc",orange:"#f8a13b",
    dock:"#907058",stone:"#beb49d",wall:"#dbcdaf",red:"#ac4734",blue:"#3c7089",
    iron:"#3a4652",glass:"#294f67",leaf:"#316843",pine:"#1a453b",bark:"#574234"
  };
  for(const [k,color] of Object.entries(palette)){
    b.mat(k,{color,tex:k==="grass"||k==="field"||k==="sand"?"sand":k==="iron"||k==="blue"?"metal":k==="stone"?"tile":k==="sea"?"plain":"none",
      tile:k==="grass"?20:k==="sea"?32:5,rough:k==="sea"?.18:.8,metal:k==="glass"?.38:.04});
  }
  const prop=b.deco.bind(b);
  const solid=b.box.bind(b);
  b.floor("grass",0);
  prop(0,-3.5,0,1150,1.1,1150,"sea");
  // Hills on the distant shore, terraced cliffs, breakers and strips of beach.
  for(let i=0;i<64;i++){
    const a=i*Math.PI/32,rad=747+rng()*80;
    const x=rad*Math.cos(a),z=rad*Math.sin(a),s=12+rng()*35;
    for(let j=0;j<3;j++)prop(x,s*j*.42-4,z,65-j*17,s*.48,64-j*18,j===2&&s>31?"paint":j?"rock":"cliff");
  }
  for(const side of [-1,1])for(const flip of [false,true])for(let k=-392;k<400;k+=16){
    const beach=401+rng()*12;
    const strip=(off:number,y:number,w:number,h:number,mat:string)=>{
      prop(flip?k:off*side,y,flip?off*side: k,flip?16.2:w,h,flip?w:16.2,mat);
    };
    strip(399,-2.7,23,2.4,"cliff");strip(beach,-2.6,21,2.3+rng()*.22,"sand");
    strip(beach+12,-2.41,2+rng()*3,.075,"wake");
  }
  for(let i=0;i<73;i++){
    const x=rng()*368-184,z=rng()*368-184;
    prop(x,.002,z,8+rng()*19,.004,7+rng()*14,"field");
  }
  for(const x of [-82,0,82]) {
    prop(x,.008,0,8,.015,794,"asphalt");prop(0,.025,x,794,.014,8,"asphalt");
    for(let i=-390;i<=390;i+=10){
      prop(x,.026,i,.19,.01,4.4,"paint");prop(i,.043,x,4.4,.01,.19,"paint");
    }
  }
  function house(x:number,z:number,h:number,roof:string,stairs=false) {
    const w=12,d=10;
    solid(x,h-.32,z,w,.35,d,"stone");
    solid(x,0,z-4.82,w,h,.36,"wall");
    for(const i of [-1,1]){
      solid(x+i*5.8,0,z,.4,h,9.5,"stone");
      solid(x+i*3.93,0,z+4.8,4.15,h,.4,"wall");
      prop(x+i*3.95,1.08,z+5.04,2.4,1.55,.1,"glass");
      prop(x+i*3.95,1,z+5.1,2.72,.12,.24,roof);
      prop(x+i*6.04,.9,z-.8,.12,1.7,4.6,"glass");
    }
    // Recessed entrance, window mullions and utility vents.
    prop(x,.07,z+4.8,4.4,.09,1.3,"stone");
    prop(x,2.74,z+5.29,4.65,.16,1.05,roof);
    prop(x,3.08,z+5.06,.9,.18,.16,"paint");
    for(const i of [-1,1]){
      prop(x+i*3.95,1.1,z+5.12,.12,1.6,.08,"iron");
      prop(x+i*6.12,.88,z-.8,.08,1.76,.12,"iron");
      prop(x+i*6.08,2.65,z-.8,.21,.12,4.95,roof);
      prop(x+i*5.62,.05,z+5.04,.22,h-.2,.14,"stone");
      if(h>5)prop(x+i*3.28,3.58,z-5.06,3.3,.75,.14,"glass");
    }
    prop(x,.01,z-5.08,11.7,.62,.16,"stone");
    solid(x,2.8,z+4.8,4,h-2.8,.4,roof);
    prop(x,h-.22,z,12.48,.35,10.36,roof);
    solid(x-3.45,h+.04,z-2.7,2.55,.85,1.63,"iron");
    if(stairs)b.stairs(x+7.35,z+5.5,"nz",2.5,12,h/12,.78,"stone");
  }
  // Residential blocks with accessible rooftops and open garages.
  for(const [cx,cz] of [[-41,41],[41,-41],[-122,-43],[122,41],[-38,-121],[41,124]]){
    for(const vx of [-1,1])for(const vz of [-1,1]){
      house(cx+vx*17,cz+vz*16,vz>0?4.2:5.4,vx===1?"red":"blue",vz>0);
    }
    prop(cx,.03,cz,31,.018,6.7,"stone");
    prop(cx,.04,cz,7,.013,33,"stone");
    solid(cx-2,0,cz+4,14,1.05,.62,"stone");solid(cx+8,0,cz-7,3,2,3,"dock");
  }
  // Central relay plaza and twin observation towers.
  function mast(x:number,z:number,h:number) {
    solid(x,0,z,4,h,4,"stone");prop(x,h-3,z,7,2.5,7,"glass");
    prop(x,h-.5,z,7.8,.57,7.8,"orange");prop(x,h,z,.4,6,.4,"iron");
    b.neon(x,h+6,z,.56,.63,.56,"#ff4116");
  }
  mast(-22,-22,18);mast(24,22,15);
  for(const i of [-1,1])for(const j of [-1,1]){
    solid(10*i,0,10*j,6,1.05,1,"stone");solid(12*i,0,13*j,.9,1.6,5.7,"stone");
    prop(10*i,1.06,10*j,6,.12,1.03,"orange");
  }
  // Cargo terminal, quay cranes and freight stacks.
  prop(132,.05,134,101,.026,100,"stone");
  for(let i=0;i<7;i++)for(let j=0;j<5;j++){
    if((j+i)%5===1)continue;
    const x=94+i*13,z=96+j*14,h=rng()<.3?5:2.5;
    solid(x,0,z,8.8,h,3.6,["blue","red","iron","orange"][(i+j)%4]);
    for(const dx of [-4,4])prop(x+dx,.05,z,.13,h,3.7,"paint");
  }
  for(const x of [106,158]){
    for(const d of [-6,6])solid(x+d,0,174,1.55,19,2.5,"orange");
    prop(x,18,183,18,2,2.5,"orange");prop(x,17.8,187,2,2.3,55,"orange");
    prop(x,10,199,.4,8,.4,"iron");prop(x,8,199,7.8,2.2,3.4,"red");
  }
  // Forklift lanes and gantry braces.
  for(let i=0;i<5;i++)prop(137,.09,100+i*14,83,.025,.22,"paint");
  for(const x of [106,158])for(const side of [-1,1]){
    prop(x+side*6,17,179,1.52,1.5,12,"orange");
    prop(x+side*6,0,174,2.85,.46,4.7,"iron");
  }
  // Northern airfield and hangars.
  prop(113,.053,-116,21,.03,150,"asphalt");
  for(let i=0;i<16;i++){
    prop(113,.09,-186+9*i,.42,.02,5,"paint");
    for(const x of [103,123])prop(x,.092,-186+i*9,.55,.08,2.1,"orange");
  }
  for(const z of [-165,-130,-95,-60]){
    solid(163,0,z,1,7,23,"blue");
    for(const d of [-11,11])solid(149,0,z+d,28,7,.66,"blue");
    solid(149,7,z,29,.6,23,"iron");
    prop(134.3,6.4,z,.6,1,23,"orange");
    for(let i=0;i<4;i++)solid(141+rng()*16,0,z-8+rng()*16,2.5,1+rng()*2,2.6,"dock");
  }
  mast(87,-156,24);
  for(const s of [-1,1])for(let i=0;i<4;i++)prop(113+s*(2+i*2),.09,-177,1,.04,8,"paint");
  // Road shoulders, staggered barriers and wayfinding stripes.
  for(const road of [-82,0,82]){
    for(const sign of [-1,1]){
      prop(road+sign*3.7,.038,0,.15,.012,390,"paint");
      prop(0,.039,road+sign*3.7,390,.012,.15,"paint");
    }
    for(const z of [-154,-54,41,126]){
      const side=z<0?1:-1;
      solid(road+6*side,0,z,1,1.12,5,"stone");
      prop(road+6*side,1.12,z,1.06,.12,5.1,"orange");
      solid(road+5*side,0,z+4,.34,5.7,.34,"iron");
      prop(road+4*side,5.48,z+4,2.7,.28,.4,"iron");
      prop(road+3*side,5.35,z+4,1.1,.16,.46,"paint");
    }
  }
  // Western hills with intermediate ledges, radar and a traversable quarry.
  for(const [x,z] of [[-144,-144],[-138,118],[43,43],[152,-8],[-61,154]]){
    const h=x>0?3:5;
    for(let j=0;j<h;j++){
      const side=36-j*5.6;
      solid(x,j*1.32,z,side,1.32,side,j===h-1?"grass":"cliff");
    }
    if(h===5){solid(x,h*1.32,z,2,9,2,"iron");prop(x,h*1.32+9,z,7,2,4,"paint");}
  }
  // Harbour lake, floating jetty and striped lighthouse
  b.mat("lake",{color:"#1693ae",opacity:.78,rough:.12,metal:.38,tex:"grid",tile:21});
  prop(-129,.02,40,66,1.1,50,"lake");
  for(let i=0;i<78;i++)prop(-160+62*rng(),1.13,17+46*rng(),.5+3*rng(),.018,.08,"wake");
  for(const i of [-1,1]){
    solid(-129+32*i,0,40,15,1.27,4,"dock");
    for(const j of [-2,2])for(const k of [-6,0,6])solid(-129+32*i+k,0,40+j,.37,1.82,.37,"iron");
    for(let j=-1;j<=1;j++)solid(-129+17*j,0,40+i*25,12,.54,1.2,"sand");
  }
  for(let i=0;i<7;i++)solid(-171,3*i,39,7-i*.57,3,7-i*.57,i%2?"red":"paint");
  prop(-171,21,39,6,.5,6,"iron");b.neon(-171,21.5,39,4,2,4,"#ffbb63");prop(-171,23.5,39,5,1.2,5,"red");
  // Financial district with two elevated pedestrian links
  b.mat("offices",{color:"#427b9f",tex:"windows",tile:12,rough:.33,metal:.3});
  prop(-44,.055,-42,64,.02,66,"stone");
  for(const x of [-62,-29])for(const z of [-61,-37]){
    const h=17+rng()*26;
    solid(x,0,z,12,h,12,"offices");prop(x,h,z,12.5,.68,12.5,"paint");
    prop(x,h,z,6,2,6,"iron");prop(x,h+2,z,.24,5,.24,"iron");b.neon(x,h+7,z,.5,.5,.5,"#fc2722");
    for(let y=3;y<h;y+=4)prop(x,y,z,12.2,.28,12.2,"iron");
    for(const dx of [-5,5])prop(x+dx,0,z,.48,h,12.48,"stone");
    prop(x,3,z+6.8,10,.3,2.7,"orange");
  }
  for(const z of [-52,-28]){
    solid(-45,5.5,z,36,.5,5,"iron");
    for(const d of [-1,1]){
      solid(-45,6,z+d*2.4,35,.93,.2,"glass");
      solid(-45+d*16,0,z,1.3,5.5,2,"stone");
      b.stairs(-45+d*28,z,d===1?"nx":"px",5,16,.375,.625,"stone");
    }
  }
  // Training compound, solar farm and agricultural terraces
  for(const a of [-1,1]){
    solid(42+28*a,0,-134,.6,2.3,59,"stone");
    for(const d of [-1,1]){
      solid(42+a*18,0,-134+d*29,20,2.3,.64,"stone");
      mast(42+25*a,-134+26*d,10);
      house(42+13*a,-134+12*d,4.2,"iron",true);
    }
    for(let j=0;j<5;j++){
      solid(-39+15*a,0,97+j*7,17,1.2,3,"glass");
      prop(-39+15*a,1.2,97+j*7,17.4,.15,3.2,"blue");
      for(let k=-2;k<=2;k++)prop(-39+15*a+3*k,1.35,97+j*7,.12,.06,3.25,"paint");
    }
  }
  for(let j=0;j<12;j++){
    const x=-179+6*j;
    prop(x,.06,162,5.4,.06,40,j%2?"field":"sand");
    for(let k=-1;k<=1;k++)solid(x,0,162+k*12,3.5,.8+rng(),5.3,"leaf");
  }
  // Parked utility aircraft off the main runway
  for(const z of [-146,-76]){
    solid(130,1.2,z,3,2,14,"paint");prop(130,2,z-6,3.05,.9,2,"glass");
    solid(130,2.9,z,19,.38,3,"blue");prop(130,3,z+6,.4,3,2,"red");
    prop(130,3.4,z+5,7,.36,1.4,"blue");
    for(const a of [-1,1]){solid(130+1.5*a,0,z,.7,1.4,1.1,"iron");prop(130+5*a,1.74,z,1.5,1.37,4.3,"iron");}
  }

  for(let i=0;i<285;i++){
    const x=rng()*380-190,z=rng()*380-190;
    if((Math.abs(x+129)<34&&Math.abs(z-40)<26)||[-82,0,82].some(a=>Math.abs(x-a)<8||Math.abs(z-a)<8) || (x>85&&Math.abs(z)>40))continue;
    if(b.boxes.some(o=>o.solid&&o.y>=0&&Math.abs(x-o.x)<o.w/2+2&&Math.abs(z-o.z)<o.d/2+2))continue;
    const h=2.5+rng()*4;
    if(i%4===0){solid(x,0,z,3.1,1.3,2.5,"rock");prop(x,1.28,z,2.55,.42,2,"cliff");continue;}
    solid(x,0,z,.82,h,.82,"bark");
    for(let k=0;k<3;k++)prop(x,h*.69+k*h*.26,z,h*(.87-k*.21),h*.34,h*(.87-k*.21),k%2?"leaf":"pine");
  }
  // Outer ring roads and coastal railway. The locomotive follows the northern track.
  for(const a of [-238,238]){
    prop(a,.036,0,10,.02,797,"asphalt");prop(0,.034,a,797,.02,10,"asphalt");
    for(let i=-388;i<397;i+=16){
      prop(a,.06,i,.22,.02,7,"paint");prop(i,.06,a,7,.02,.22,"paint");
      if(i%48===-4)for(const d of [-1,1]){
        prop(a+6*d,0,i,.21,5,.22,"iron");prop(a+5*d,5,i,2.1,.19,.3,"iron");prop(a+4*d,4.92,i,.9,.13,.33,"paint");
      }
    }
  }
  prop(0,.047,-203,802,.03,5.9,"rock");
  for(let i=-399;i<400;i+=4)prop(i,.084,-203,.48,.13,4.7,"dock");
  for(const d of [-1,1])prop(0,.21,-203+d*1.39,800,.15,.18,"iron");
  for(const x of [-307,-144,82,308]){
    solid(x,0,-210,34,.97,7,"stone");prop(x,1,-206.65,33.9,.05,.4,"orange");
    for(const d of [-12,0,12])solid(x+d,1,-210,.35,4,.35,"iron");
    solid(x,5,-210,34,.34,7,"blue");b.stairs(x+17,-210,"px",3,1,.41,1.3,"stone")
  }
  // An inland reservoir and a spillway with service decks.
  prop(0,.105,229,690,.058,42,"sea");
  for(let i=0;i<122;i++)prop(rng()*680-340,.173,209+rng()*39,1+rng()*7,.012,.22,i%3?"blue":"wake");
  for(const x of [-238,-82,0,82,238]){
    prop(x,.17,229,9,.078,44,"asphalt");
    for(const d of [-1,1]){solid(x+d*4.68,.04,229,.36,1.05,43,"stone");prop(x+d*4.68,1.1,229,.42,.12,43,"orange")}
  }
  solid(-340,0,229,7,9,47,"stone");b.stairs(-337,202,"px",3,1,.3,1,"rock");
  b.stairs(-340,182,"pz",4,30,.3,.81,"stone");
  for(let i=0;i<5;i++){
    solid(-336,0,211+i*9,8,7.8,1.36,"stone");prop(-336,0,215+i*9,1.9,6.6,5.8,"blue");
    prop(-334,.15,215+i*9,7,.12,5,"wake");
  }
  // Multiple floors with a stairwell, interior cover, open doors and breakable glazing.
  function block(x:number,z:number,n:number,tint:string,clinic=false){
    for(let j=0;j<n;j++){
      const y=j*3.65;
      solid(x,y,z-6.89,16,3.65,.32,"wall");
      for(const d of [-1,1]){
        solid(x+d*7.89,y,z,.28,3.65,14,"stone");
        solid(x+6.65*d,y,z+6.92,2.7,3.65,.31,"wall");
        solid(x+3.1*d,y,z+6.92,4.5,.92,.3,"wall");
        solid(x+3.1*d,y+2.8,z+6.92,4.5,.86,.3,"wall");
        if(j>0)prop(x+3.1*d,y+.93,z+6.92,4.5,1.8,.14,"glass");
        prop(x+d*7.95,y+1,z-1,.23,1.61,8.1,"glass");
        prop(x+d*7.95,y+1,z-1,.34,1.61,.12,tint);
      }
      solid(x,y+2.78,z+6.92,2,.87,.3,tint);
      solid(x+1.5,y+3.35,z,13,.3,14,"stone");
      solid(x-6.5,y+3.35,z+5.25,3,.3,3.5,"stone");
      solid(x-6.5,y+3.35,z-5.22,3,.3,3.56,"stone");
      b.stairs(x-6.4,z+3.41,"nz",2.5,12,3.65/12,.57,"stone",y);
      prop(x,y+3.33,z+7.13,16.3,.28,.46,tint);
      solid(x+4,y,z-3,1.5,.75,3.7,clinic?"paint":"dock");
      prop(x+4,y+.75,z-4.1,1.36,.19,.81,clinic?"blue":"iron");
      solid(x+1.35,y,z-4,.27,2.85,4,"stone");
      prop(x+3,y+3.28,z,3.42,.065,.59,"paint");
      prop(x+7.87,y+.13,z+7.12,.35,3.36,.37,tint);
    }
    const y=n*3.65;
    solid(x+3,y,z-2,3.1,1.36,2.6,"iron");prop(x+3,y+1.36,z-2,3.3,.14,2.8,"paint");
    if(clinic){prop(x+5,y+1,z+6,.76,4,.3,"red");prop(x+5,y+2.65,z+6,3.5,.79,.37,"red")}
  }
  block(-278,-289,3,"red",true);block(-265,2,2,"orange");block(286,298,2,"iron");block(-277,276,3,"blue");
  block(271,-278,3,"blue");block(5,276,2,"red");block(260,4,3,"orange");block(283,275,2,"blue");
  for(let d=-1;d<=1;d++)house(-316,-290+28*d,4.5,"red",true);
  // Penitentiary and watch towers
  for(const d of [-1,1]){
    solid(287+44*d,0,304,.95,6.2,102,"rock");for(const side of [-1,1])solid(287+side*24,0,304+51*d,40,5.5,.96,"rock");
    solid(287,4,304+51*d,8,1.5,.96,"iron");
    if(d===1)b.stairs(287,369,"nz",4,18,.31,.8,"iron");
    for(const j of [-1,1])mast(287+44*d,304+51*j,12);
    house(287+24*d,320,4.3,"iron",true);house(287+24*d,280,4.3,"iron",false);
  }
  b.stairs(288,341,"pz",3.9,18,.31,.79,"iron");
  // Coastal village, solar plant, satellite communications and logistics park.
  for(const [x,z] of [[-291,92],[-120,308],[151,304],[297,-110],[-145,-290],[137,-316],[-324,-111],[310,112],[21,-316]]){
    prop(x,.027,z,72,.009,71,"field");
    for(let j=0;j<5;j++){
      const dx=x+(j%3-1)*23,dz=z+(j<3?18:-16);
      house(dx,dz,3.86+rng()*1.27,j%2?"red":"iron",j%3===0);
    }
    prop(x,.045,z,76,.035,6,"dock");solid(x+6,0,z-5,6.7,1.14,1,"rock");
    mast(x+26,z-16,9);
  }
  for(const x of [269,335])for(let i=0;i<6;i++)solid(x,0,-352+i*9,18,1.53,4,"glass");
  prop(175,.075,-250,18,.015,230,"asphalt");
  for(let i=0;i<22;i++)prop(175,.105,-350+i*9,.42,.02,4,"paint");
  mast(208,-330,24);
  for(const x of [202,229]){solid(x,0,-288,18,8,.38,"iron");for(const a of [-1,1])solid(x+a*9,0,-273,.52,8,30,"blue");solid(x,8,-273,19,.49,31,"iron")}
  /* ---------------------------------------------------------------- */
  /* R16 · biome terrain                                               */
  /* ---------------------------------------------------------------- */
  /* The playfield used to be one flat green plate with the same pine on  */
  /* every square metre. Four biomes now carry the map the way the       */
  /* reference art does: a snow massif in the north-west, an ash volcano */
  /* in the north-east, a jungle in the south-east and mossy farmland in */
  /* the south-west, with shallow turquoise water ringing the coast.     */
  b.mat("snow", { color: "#e6eff8", tex: "sand", tile: 13, rough: 0.72, relief: 0.4 });
  b.mat("snowrock", { color: "#8d97a6", tex: "rock", tile: 8, rough: 0.9 });
  b.mat("ash", { color: "#7a6552", tex: "sand", tile: 14, rough: 0.95 });
  b.mat("ashdark", { color: "#4c3d34", tex: "rock", tile: 10, rough: 1 });
  b.mat("lava", { color: "#2a1512", emissive: "#ff5a12", emissiveIntensity: 0.85, rough: 0.55 });
  b.mat("jungle", { color: "#2c6a3d", tex: "sand", tile: 16, rough: 0.88 });
  b.mat("canopy", { color: "#3f8a48", tex: "none", tile: 8, rough: 0.92 });
  b.mat("moss", { color: "#5a7440", tex: "sand", tile: 20, rough: 0.9 });
  b.mat("shallow", { color: "#2ec2cf", tex: "plain", tile: 26, rough: 0.08, metal: 0.45, opacity: 0.66 });
  b.mat("foam", { color: "#d7fbff", tex: "plain", tile: 12, rough: 0.2, opacity: 0.34, additive: true });

  /** a flat carpet that also shows up on the tactical map */
  const carpet = (x: number, z: number, w: number, d: number, m: string) =>
    b.box(x, 0.004, z, w, 0.008, d, m, { preview: true });
  /** stacked terraces: reads as a mountain from the air and as cover on foot */
  const mount = (x: number, z: number, h: number, base: number, rock: string, cap: string, steps = 7) => {
    for (let i = 0; i < steps; i++) {
      const s = base * (1 - i / (steps + 0.6));
      solid(x + (rng() - 0.5) * 2, i * (h / steps), z + (rng() - 0.5) * 2, s, h / steps + 0.02, s * 0.94, i >= steps - 2 ? cap : rock);
    }
    solid(x, h + 0.01, z, base * 0.2, 1.1, base * 0.19, cap);
  };

  // carpets first so every later prop sits on top of them
  carpet(-262, -262, 300, 300, "snow");
  carpet(268, -258, 286, 300, "ash");
  carpet(262, 258, 300, 300, "jungle");
  carpet(-262, 262, 300, 300, "moss");
  carpet(-96, 152, 210, 150, "moss");
  carpet(96, -166, 190, 150, "ash");

  // north-west massif: three summits, snow line, glacier tongues
  mount(-352, -236, 96, 128, "snowrock", "snow", 8);
  mount(-236, -352, 82, 116, "snowrock", "snow", 8);
  mount(-330, -348, 120, 150, "snowrock", "snow", 9);
  mount(-196, -262, 48, 78, "snowrock", "snow", 6);
  mount(-286, -196, 41, 70, "snowrock", "snow", 6);
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2, rad = 96 + rng() * 96;
    prop(-292 + Math.cos(a) * rad, 0.02, -292 + Math.sin(a) * rad, 6 + rng() * 16, 0.9 + rng() * 1.4, 5 + rng() * 14, i % 3 ? "snow" : "snowrock");
  }
  for (let i = 0; i < 34; i++) {
    const x = -330 + rng() * 210, z = -150 + rng() * 96;
    if (Math.abs(x) < 205 && Math.abs(z) < 205) continue;
    const h = 5.5 + rng() * 5;
    solid(x, 0, z, 0.8, h, 0.8, "bark");
    for (let k = 0; k < 3; k++) prop(x, h * (0.52 + k * 0.26), z, h * (0.82 - k * 0.22), h * 0.3, h * (0.82 - k * 0.22), "pine");
    prop(x, h, z, 1.5, 1.5, 1.5, "snow");
  }

  // north-east caldera: stepped ash cone, glowing throat, lava channels
  mount(318, -300, 104, 148, "ashdark", "ash", 10);
  prop(318, 103.4, -300, 34, 1.4, 34, "ashdark");
  b.neon(318, 104.2, -300, 22, 1.1, 22, "#ff5a12");
  prop(318, 104.9, -300, 9, 0.8, 9, "lava");
  for (const [dx, dz, rot] of [[-58, 26, 0.4], [46, 58, -0.6], [12, -46, 1.7]]) {
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      const x = 318 + dx * t + Math.cos(rot) * i * 2.4, z = -300 + dz * t + Math.sin(rot) * i * 2.4;
      prop(x, 0.06 + 48 * (1 - t) * 0.02, z, 5.2 - t * 2, 0.3, 4.4 - t * 1.6, "lava");
      if (i % 3 === 0) b.neon(x, 0.4, z, 3.4, 0.4, 3, "#ff7a2a");
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = 210 + rng() * 170, z = -350 + rng() * 190;
    if (b.boxes.some((o) => o.solid && o.y >= 0 && Math.abs(x - o.x) < o.w / 2 + 5 && Math.abs(z - o.z) < o.d / 2 + 5)) continue;
    if (rng() < 0.5) solid(x, 0, z, 3.4, 1.7, 3.1, "ashdark");
    else { solid(x, 0, z, 0.72, 6 + rng() * 4, 0.72, "bark"); for (let k = 0; k < 2; k++) prop(x, 4.2 + k * 1.7, z, 4.4 - k, 1.5, 4.2 - k, "ashdark"); }
  }

  // south-east jungle: layered canopy domes with a cleared clearing
  for (let i = 0; i < 150; i++) {
    const x = 196 + rng() * 196, z = 190 + rng() * 200;
    if (b.boxes.some((o) => o.solid && o.y >= 0 && Math.abs(x - o.x) < o.w / 2 + 4 && Math.abs(z - o.z) < o.d / 2 + 4)) continue;
    const h = 6 + rng() * 6;
    solid(x, 0, z, 0.9, h, 0.9, "bark");
    prop(x, h * 0.62, z, h * 1.5, h * 0.5, h * 1.4, "jungle");
    prop(x, h * 0.98, z, h * 1.05, h * 0.34, h * 0.98, "canopy");
    if (i % 6 === 0) prop(x, h * 1.2, z, h * 0.55, h * 0.22, h * 0.5, "leaf");
  }
  for (let i = 0; i < 40; i++) {
    const x = 196 + rng() * 190, z = 200 + rng() * 180;
    prop(x, 0.03, z, 5 + rng() * 9, 0.7 + rng() * 0.9, 4 + rng() * 8, "moss");
  }

  // south-west farmland: striped fields and hedgerows
  for (let i = 0; i < 44; i++) {
    const x = -350 + rng() * 200, z = 200 + rng() * 180;
    if (b.boxes.some((o) => o.solid && o.y >= 0 && Math.abs(x - o.x) < o.w / 2 + 3 && Math.abs(z - o.z) < o.d / 2 + 3)) continue;
    const w = 16 + rng() * 26, d = 10 + rng() * 20;
    prop(x, 0.02, z, w, 0.08, d, i % 3 === 0 ? "field" : "moss");
    for (let k = -1; k <= 1; k += 2) prop(x, 0.1, z + k * d * 0.46, w, 0.5, 0.7, "leaf");
  }

  // coast: turquoise shallows and two lines of breakers all the way round
  for (const side of [-1, 1]) {
    for (let k = -400; k < 400; k += 20) {
      prop(k, -2.88, side * 412, 20.4, 0.05, 24, "shallow");
      prop(side * 412, -2.88, k, 24, 0.05, 20.4, "shallow");
      prop(k, -2.84, side * 404, 20.4, 0.05, 6, "foam");
      prop(side * 404, -2.84, k, 6, 0.05, 20.4, "foam");
    }
  }
  for (let i = 0; i < 60; i++) {
    const a = rng() * Math.PI * 2, rad = 402 + rng() * 22;
    prop(Math.cos(a) * rad, -2.82, Math.sin(a) * rad, 10 + rng() * 22, 0.05, 6 + rng() * 14, "foam");
  }

  for(let i=0;i<740;i++){
   const x=rng()*786-393,z=rng()*786-393;
   if(Math.max(Math.abs(x),Math.abs(z))<204||Math.abs(z+203)<11||Math.abs(z-229)<24||[-238,0,238,82,-82].some(a=>Math.abs(x-a)<8||Math.abs(z-a)<8)||x>160&&z<-170)continue;
   if(b.boxes.some(o=>o.solid&&o.y>=0&&Math.abs(x-o.x)<o.w/2+4&&Math.abs(z-o.z)<o.d/2+4))continue;
   if(i%5===0){solid(x,0,z,4,2.17,4.7,"rock");prop(x,2.15,z,3.1,.6,3.7,"cliff");continue}
   const h=3.4+rng()*5;solid(x,0,z,.77,h,.77,"bark");
   for(let j=0;j<3;j++)prop(x,h*(.5+j*.29),z,h*(.95-j*.22),h*.43,h*(.86-j*.22),j%2?"leaf":"pine");
  }
  // The beacon inside the central emergency lab.
  for(const d of [-1,1]){solid(6*d,0,-36,.6,4.35,10,"iron");prop(5.62*d,1.6,-36,.36,.33,9.5,"blue");solid(4.4*d,0,-31,3.4,4,.31,"wall")}
  solid(0,0,-41,12,4,.41,"wall");solid(0,4,-36,12.6,.41,10.6,"stone");b.neon(0,3.68,-30.7,2.9,.17,.22,"#ff4a42");
}

