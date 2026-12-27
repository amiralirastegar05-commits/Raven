import {evolve,evolveRifle,uniform} from "./Forge";
import {disposeModel} from "./StormModels";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { toStage } from "./stage";
import { bodyURL } from "./skins";
import { getSave } from "./storage";
import {applyFinish} from "./finishes";
import { Character } from "./character";
import type { Cosmetics } from "./cosmetics";
import type { SkinDef } from "./skins";
import { LOW_END } from "./perf";

/** Interactive rotating 3D preview of a block character. */
export default function CharacterPreview({ skin, className = "", accent = "#38bdf8", walk = false, platform = true, dance = null, paused = false, drop = 0, hero=false, weapon, cos }: { skin: SkinDef; className?: string; accent?: string; walk?: boolean; platform?: boolean; dance?: string | null; paused?: boolean; drop?: number; hero?:boolean; weapon?:string; cos?: Cosmetics }) {
  const host = useRef<HTMLDivElement>(null);
  /** stops the draw loop while something covers the preview (no stale frame lost) */
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const api = useRef<{ setSkin: (s: SkinDef) => void } | null>(null);
  const skinRef = useRef(skin);
  skinRef.current = skin;
  /** when set, the rig plays this emote from the moment the value arrives */
  const danceRef = useRef<{ kind: string; start: number } | null>(null);
  useEffect(() => {
    danceRef.current = dance ? { kind: dance, start: -1 } : null;
  }, [dance]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !LOW_END, alpha: true, powerPreference: "high-performance" });
    } catch {
      const fallback = document.createElement("img");
      fallback.src = bodyURL(skinRef.current);
      fallback.className = "absolute inset-0 h-full w-full object-contain pixel";
      el.append(fallback);
      api.current={setSkin:(s)=>{fallback.src=bodyURL(s);}};
      return ()=>{fallback.remove();api.current=null;};
    }
    /* a phone screen is already dense; rendering the mannequin at 1.75x costs
       ~3x the fill rate of 1x for a difference nobody sees at this size */
    const maxRatio = Math.min(window.devicePixelRatio || 1, LOW_END ? 1 : 1.5);
    renderer.setPixelRatio(maxRatio);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;touch-action:none;";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(renderer);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.7;
    scene.add(new THREE.HemisphereLight("#cfe4ff", "#223", 0.9));
    const key = new THREE.DirectionalLight("#fff3dc", 2.4);
    key.position.set(2.5, 4, 3.5);
    scene.add(key);
    const rim = new THREE.DirectionalLight(accent, 2.2);
    rim.position.set(-3, 2, -3);
    scene.add(rim);
    if(hero){
      rim.intensity = 4.4;renderer.toneMappingExposure=.94;key.intensity=2.05;
      scene.environmentIntensity = .48;
      const cool=new THREE.DirectionalLight("#5cdfff",3.3);
      cool.position.set(3,1,-2);
      scene.add(cool);
    }

    // platform
    const plat = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.14, 40), new THREE.MeshStandardMaterial({ color: "#1b2447", roughness: 0.4, metalness: 0.5 }));
    disc.position.y = -0.07;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.025, 8, 60), new THREE.MeshBasicMaterial({ color: accent }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.003;
    plat.add(disc, ring);
    if (platform) scene.add(plat);

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, hero?.99:1.2, 5.0);
    camera.lookAt(0, hero?.99:0.82, 0);

    let char: Character | null = null;
    const holder = new THREE.Group();
    scene.add(holder);
    const pref=getSave().storm;
    const drift=new THREE.Group();scene.add(drift);
    if(hero&&pref.lobby){
      const polar=pref.lobby===2,geo=new THREE.BufferGeometry(),pts=Float32Array.from({length:polar?720:135},(_,i)=>i%3===0?Math.random()*6-3:i%3===1?Math.random()*3.8-.5:Math.random()*2.9-1.6);
      geo.setAttribute("position",new THREE.BufferAttribute(pts,3));
      const m=new THREE.Points(geo,new THREE.PointsMaterial({color:polar?0xcdeaff:0xffb255,size:polar?.023:.012,transparent:true,opacity:.81,depthWrite:false}));
      drift.add(m);const rim=new THREE.DirectionalLight(polar?0x51dfee:0xff9239,3.8);rim.position.set(-2,3,-2);scene.add(rim);
    }

    const setSkin = (s: SkinDef) => {

      if (char) char.dispose();
      char = new Character(s, "", false,weapon,cos);
      if(hero)uniform(char,pref.accessory,true);
      evolve(char,getSave().storm.evolution?.[s.id]||1);if(weapon)evolveRifle(char.gunPivot,weapon,getSave().weaponLevels[weapon]||1);
      char.tag.visible = false;

      if(weapon)applyFinish(char.gunPivot.children[0],getSave().finishes[weapon]);
      holder.add(char.root);
    };
    api.current = { setSkin };

    const resize = () => {
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole character visible on narrow containers
      camera.position.z = hero ? Math.max(5.29, 4.15/camera.aspect) : camera.aspect < .55 ? 6.5 : 5.18;
      camera.updateProjectionMatrix();
      // "drop" pushes the rig down by a fraction of the visible canvas height,
      // so the feet can be parked on a pedestal drawn in the page behind it
      const canvasH = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
      holder.position.y = -drop * canvasH;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // drag to rotate
    let angle = Math.PI + .43;
    let dragging = false;
    let lastX = 0;
    let vel = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = toStage(e.clientX,e.clientY).x;
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = toStage(e.clientX,e.clientY).x - lastX;
      lastX = toStage(e.clientX,e.clientY).x;
      angle += dx * 0.012;
      vel = dx * 0.012;
    };
    const up = () => {
      dragging = false;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);

    let raf = 0;
    let last = performance.now();
    let t = 0;
    let nextShot = 2.5;
    // the mannequin never needs more than 30 fps on a weak phone, and it must
    // stop drawing while it is scrolled away or the tab is in the background
    let visible = true;
    let lastDraw = 0;
    let drawn = 0, spent = 0, degraded = maxRatio <= 1;
    const root = document.documentElement;
    const minStep = LOW_END ? 41 : 30;
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((es) => { visible = es[0]?.isIntersecting ?? true; }, { threshold: 0.01 }) : null;
    io?.observe(el);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      if (document.hidden || !visible || pausedRef.current) { last = now; return; }
      /* while the menu is being dragged we are not the interesting layer */
      if (!dragging && root.classList.contains("rv-scroll")) { last = now; return; }
      if (now - lastDraw < minStep) return;
      if (lastDraw) {
        spent += now - lastDraw; drawn++;
        /* a frame that keeps arriving later than the cap means the GPU is the
           bottleneck: drop to 1x once instead of stuttering for the session */
        if (!degraded && drawn > 30 && spent / drawn > 42) {
          degraded = true;
          renderer.setPixelRatio(1); resize();
        }
      }
      lastDraw = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (!dragging) {
        vel *= Math.pow(.84,dt*60);
        angle += vel;
      }
      holder.rotation.y = angle + (dragging ? 0 : Math.sin(t*.73)*.072);
      if(drift.children.length){
        const a=(drift.children[0] as THREE.Points).geometry.attributes.position;
        for(let i=0;i<a.count;i++){a.setY(i,((a.getY(i)+4.3+dt*(pref.lobby===2?-.32:.18)*(1+i%4*.25))%3.8)-.5)}
        a.needsUpdate=true;drift.position.x=.2*Math.sin(t*.72);
      }
      if(hero&&["Legendary","Mythic"].includes(skin.rarity))holder.rotation.y+=Math.pow(Math.max(0,1-t/1.26),3)*3.65;
      if (char) {
        const dm = danceRef.current;
        if (dm && dm.start < 0) dm.start = t;
        char.update(dt, {
          speed: walk ? 4 : 0, onGround: true, pitch: 0, dir: 1, dead: false, time: t,
          dance: dm ? t - dm.start : -1,
          danceKind: dm?.kind,
        });
        char.gunPivot.visible=!dm;
        if(hero && !dm) {
          char.body.rotation.set(0,0,0);char.body.position.set(0,0,0);
          char.upper.rotation.set(0,0,0);
          char.head.rotation.y=-.35 + Math.sin(t*.88)*.076;
          char.armL.rotation.set(.90,-.24,0,"YXZ");
          char.armR.rotation.set(1.21,.77,0,"YXZ");
          char.legL.rotation.set(-.09,0,-.135);
          char.legR.rotation.set(.112,0,.135);
          char.gunPivot.position.set(-.044,.459,-.55);
          char.gunPivot.rotation.set(-.377,.56,0,"YXZ");
          char.gunPivot.scale.setScalar(.97);
          const inspect=Math.pow(Math.max(0,Math.sin(t*.8)),5);
          char.head.rotation.x=-.16*inspect;char.gunPivot.position.y+=.145*inspect;
          char.gunPivot.rotation.z=.43*inspect;char.armR.rotation.x+=.31*inspect;char.armL.rotation.x+=.27*inspect;
        }
        if (!hero && !dm && t > nextShot) {
          char.fire();
          nextShot = t + 3.2;
        }
      }
      ring.material.color.set(accent);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);disposeModel(drift);
      io?.disconnect();
      ro.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);

      char?.dispose();
      disc.geometry.dispose();
      (disc.material as THREE.Material).dispose();
      ring.geometry.dispose();
      ring.material.dispose();
      env.dispose();
      pm.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accent, walk, drop, platform, hero, weapon, cos]);

  useEffect(() => {
    api.current?.setSkin(skin);
  }, [skin, accent, walk, drop, platform, hero, weapon, cos]);

  const pos = /\babsolute\b/.test(className) ? "" : "relative";
  return <div ref={host} className={`${pos} ${className}`} style={{ touchAction: "none" }} />;
}
