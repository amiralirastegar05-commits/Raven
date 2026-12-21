import { useEffect, useRef } from "react";
import * as THREE from "three";
import { Character } from "./character";
import { MapBuilder } from "./mapBuilder";
import { getMap } from "./maps";
import { getSkin } from "./skins";
import { LOW_END } from "./perf";

/* ------------------------------------------------------------------ */
/* one static gameplay frame: the real map geometry, a real character    */
/* standing behind the shoulder, and a few distant teammates.            */
/* Nothing here can be shot, touched or played.                          */
/* ------------------------------------------------------------------ */

export default function SceneBackdrop({
  mapId,
  skinId,
  className = "",
  drift = true,
}: {
  mapId: string;
  skinId: string;
  className?: string;
  drift?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: !LOW_END, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW_END ? 1 : 1.6));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%;";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const def = getMap(mapId);
    scene.fog = new THREE.Fog(def.fog, def.fogNear * 0.6, def.fogFar * 0.6);
    renderer.toneMappingExposure = def.exposure;

    const hemi = new THREE.HemisphereLight(def.hemi.sky, def.hemi.ground, def.hemi.intensity);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(def.sun.color, def.sun.intensity);
    sun.position.set(def.sun.dir[0] * 60, def.sun.dir[1] * 60, def.sun.dir[2] * 60);
    sun.castShadow = !LOW_END;
    if (sun.castShadow) {
      sun.shadow.mapSize.set(1024, 1024);
      const c = sun.shadow.camera as THREE.OrthographicCamera;
      c.left = -22; c.right = 22; c.top = 22; c.bottom = -22; c.near = 1; c.far = 160;
    }
    scene.add(sun);

    const b = new MapBuilder(def.seed);
    def.build(b);
    const built = b.build();
    scene.add(built.group);

    // the player, framed from behind the right shoulder
    const me = new Character(getSkin(skinId), "", !LOW_END);
    me.tag.visible = false;
    me.root.position.set(0, 0, 0);
    scene.add(me.root);

    // a squad up ahead so the frame reads as a live match
    const mates: Character[] = [];
    [[3.2, -9, 0.4], [-2.6, -14, -0.5], [7.5, -18, 0.1]].forEach(([x, z, yaw], i) => {
      const c = new Character(getSkin(i % 2 === 0 ? "soldier" : "ninja"), "", false);
      c.tag.visible = false;
      c.root.position.set(x, 0, z);
      c.root.rotation.y = Math.PI + yaw;
      scene.add(c.root);
      mates.push(c);
    });

    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
    const aim = new THREE.Vector3(0.6, 1.35, -6);

    const resize = () => {
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    let alive = true;
    let t = 0;
    let last = performance.now();
    const loop = () => {
      if (!alive) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      const sway = drift ? Math.sin(t * 0.32) * 0.05 : 0;
      camera.position.set(0.62 + sway * 0.9, 1.92 + Math.sin(t * 0.5) * 0.02, 3.32);
      camera.lookAt(aim.x + sway * 3.2, aim.y, aim.z);
      me.update(dt, { speed: 0, onGround: true, pitch: 0, dir: 1, dead: false, time: t });
      mates.forEach((c, i) => c.update(dt, { speed: 0, onGround: true, pitch: 0, dir: 1, dead: false, time: t + i }));
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    let raf = requestAnimationFrame(loop);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      me.dispose();
      mates.forEach((c) => c.dispose());
      built.dispose?.();
      scene.clear();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [mapId, skinId, drift]);

  return <div ref={host} className={`relative ${className}`} style={{ touchAction: "none" }} />;
}
