import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Character } from "./character";
import type { SkinDef } from "./skins";
import type { Cosmetics } from "./cosmetics";
import { LOW_END } from "./perf";

/** Interactive rotating 3D preview of a block character. */
export default function CharacterPreview({ skin, cos, className = "", accent = "#38bdf8", walk = false, platform = true, dance = null, paused = false, drop = 0 }: { skin: SkinDef; cos?: Cosmetics; className?: string; accent?: string; walk?: boolean; platform?: boolean; dance?: string | null; paused?: boolean; drop?: number }) {
  const host = useRef<HTMLDivElement>(null);
  /** stops the draw loop while something covers the preview (no stale frame lost) */
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const api = useRef<{ setSkin: (s: SkinDef) => void } | null>(null);
  const skinRef = useRef(skin);
  skinRef.current = skin;
  const cosRef = useRef(cos);
  cosRef.current = cos;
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
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW_END ? 1 : 1.75));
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
    camera.position.set(0, 1.2, 5.0);
    camera.lookAt(0, 0.82, 0);

    let char: Character | null = null;
    const holder = new THREE.Group();
    scene.add(holder);
    const setSkin = (s: SkinDef) => {
      if (char) char.dispose();
      char = new Character(s, "", false, cosRef.current);
      char.tag.visible = false;
      holder.add(char.root);
    };
    setSkin(skinRef.current);
    api.current = { setSkin };

    const resize = () => {
      const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole character visible on narrow containers
      camera.position.z = camera.aspect < 0.7 ? 7.2 : camera.aspect < 1 ? 6.4 : 5.9;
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
    let angle = 0.5;
    let dragging = false;
    let lastX = 0;
    let vel = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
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
    const minStep = LOW_END ? 33 : 16;
    const io = typeof IntersectionObserver !== "undefined" ? new IntersectionObserver((es) => { visible = es[0]?.isIntersecting ?? true; }, { threshold: 0.01 }) : null;
    io?.observe(el);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      if (document.hidden || !visible || pausedRef.current) { last = now; return; }
      if (now - lastDraw < minStep) return;
      lastDraw = now;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;
      if (!dragging) {
        vel *= 0.94;
        angle += dt * 0.5 + vel;
      }
      holder.rotation.y = angle;
      if (char) {
        const dm = danceRef.current;
        if (dm && dm.start < 0) dm.start = t;
        char.update(dt, {
          speed: walk ? 4 : 0, onGround: true, pitch: 0, dir: 1, dead: false, time: t,
          dance: dm ? t - dm.start : -1,
          danceKind: dm?.kind,
        });
        if (t > nextShot) {
          char.fire();
          nextShot = t + 3.2;
        }
      }
      ring.material.color.set(accent);
      renderer.render(scene, camera);
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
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
  }, [accent, walk, drop, platform]);

  useEffect(() => {
    api.current?.setSkin(skin);
  }, [skin, cos]);

  const pos = /\babsolute\b/.test(className) ? "" : "relative";
  return <div ref={host} className={`${pos} ${className}`} style={{ touchAction: "none" }} />;
}
